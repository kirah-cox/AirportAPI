using AirportApi.Data;
using AirportApi.Dtos;
using AirportApi.Models;
using Microsoft.EntityFrameworkCore;

namespace AirportApi.Services;

public class AdminService(AirportContext db, EmployeeService employees, QualificationService qualifications)
{
    private static DateOnly Today => DateOnly.FromDateTime(DateTime.Today);
    public async Task<List<TemplateSlotResponse>> GetTemplateAsync() =>
        await db.Templates
            .AsNoTracking()
            .OrderBy(t => t.DayOfWeekId)
            .ThenBy(t => t.LocationId)
            .ThenBy(t => t.PositionId)
            .ThenBy(t => t.SeatNumber)
            .Select(t => new TemplateSlotResponse(
                t.Id, t.DayOfWeekId, t.DayOfWeek.Name,
                t.LocationId, t.Location.Code, t.PositionId, t.Position.Title,
                t.SeatNumber, t.RegularEmployeeId,
                t.RegularEmployee != null ? t.RegularEmployee.Name : null))
            .ToListAsync();
    public async Task<TemplateSlotResponse> SetRegularAsync(int templateId, int? employeeId)
    {
        var slot = await db.Templates.FirstOrDefaultAsync(t => t.Id == templateId)
            ?? throw new KeyNotFoundException($"No template slot with id {templateId}.");

        if (employeeId is int id)
        {
            if (!await db.Employees.AnyAsync(e => e.Id == id))
                throw new KeyNotFoundException($"No employee with id {id}.");

            if (await db.Templates.AnyAsync(t => t.Id != slot.Id && t.DayOfWeekId == slot.DayOfWeekId && t.RegularEmployeeId == id))
                throw new InvalidOperationException("The employee is already the regular for another slot on this day.");

            await qualifications.EnsureQualifiedAsync("C4", id, slot.PositionId, Today);
        }

        slot.RegularEmployeeId = employeeId;
        await db.SaveChangesAsync();

        return (await GetTemplateAsync()).First(t => t.TemplateId == templateId);
    }

    public async Task<List<WeekSummaryResponse>> GetWeeksAsync()
    {
        var weeks = await db.Weeks
            .AsNoTracking()
            .OrderBy(w => w.MondayDate)
            .Select(w => new
            {
                w.Id,
                w.MondayDate,
                LastPublishedAt = w.Publisheds.Max(p => (DateTime?)p.PublishedAt)
            })
            .ToListAsync();

        var drafts = await db.Assignments
            .AsNoTracking()
            .Where(a => a.PublishedId == null)
            .Select(a => new { a.DatedSlot.WeekId, a.DatedSlotId })
            .Distinct()
            .ToListAsync();

        return weeks.Select(w => new WeekSummaryResponse(
            w.Id, w.MondayDate,
            w.LastPublishedAt is null ? WeekStatus.Unpublished : WeekStatus.Published,
            w.LastPublishedAt,
            drafts.Count(d => d.WeekId == w.Id))).ToList();
    }

    public async Task<CreatedWeekResponse> CreateWeekFromTemplateAsync(DateOnly mondayDate, int adminId)
    {
        if (mondayDate.DayOfWeek != System.DayOfWeek.Monday)
            throw new ArgumentException($"{mondayDate:yyyy-MM-dd} is not a Monday.");

        await using var transaction = db.Database.CurrentTransaction is null
            ? await db.Database.BeginTransactionAsync()
            : null;

        var week = await db.Weeks.FirstOrDefaultAsync(w => w.MondayDate == mondayDate);
        if (week is not null && await db.DatedSlots.AnyAsync(ds => ds.WeekId == week.Id))
            throw new InvalidOperationException($"The week of {mondayDate:yyyy-MM-dd} already exists.");

        var templates = await db.Templates.AsNoTracking().OrderBy(t => t.Id).ToListAsync();
        if (templates.Count == 0)
            throw new InvalidOperationException("The template is empty.");

        if (week is null)
        {
            week = new Week { MondayDate = mondayDate };
            db.Weeks.Add(week);
            await db.SaveChangesAsync();
        }

        var slots = templates.Select(t => new DatedSlot
        {
            WeekId = week.Id,
            LocationId = t.LocationId,
            PositionId = t.PositionId,
            DayOfWeekId = t.DayOfWeekId,
            SeatNumber = t.SeatNumber,
            WorkDate = mondayDate.AddDays(t.DayOfWeekId - 1)
        }).ToList();
        db.DatedSlots.AddRange(slots);
        await db.SaveChangesAsync();

        var now = DateTime.Now;
        var unfilled = 0;
        for (var i = 0; i < slots.Count; i++)
        {
            var regular = templates[i].RegularEmployeeId;
            var qualified = regular is int id && await qualifications.IsQualifiedAsync(id, slots[i].PositionId, slots[i].WorkDate);
            if (!qualified)
                unfilled++;

            db.Assignments.Add(new Assignment
            {
                DatedSlotId = slots[i].Id,
                EmployeeId = qualified ? regular : null,
                AdminId = adminId,
                Source = AssignmentSource.Template,
                AssignmentDate = now
            });
        }
        await db.SaveChangesAsync();

        if (transaction is not null)
            await transaction.CommitAsync();

        return new CreatedWeekResponse(week.Id, mondayDate, slots.Count, unfilled);
    }
    public async Task<AdminWeekScheduleResponse> GetScheduleForWeekAsync(DateOnly mondayDate, int? publishedId = null)
    {
        var week = await db.Weeks.AsNoTracking().FirstOrDefaultAsync(w => w.MondayDate == mondayDate)
            ?? throw new KeyNotFoundException($"No week found for {mondayDate:yyyy-MM-dd}.");

        var publications = await GetPublicationsForWeekAsync(week.Id);
        if (publishedId is not null && publications.All(p => p.Id != publishedId))
            throw new KeyNotFoundException($"Publication {publishedId} does not belong to the week of {mondayDate:yyyy-MM-dd}.");

        var slots = await db.DatedSlots
            .AsNoTracking()
            .Include(ds => ds.Location)
            .Include(ds => ds.Position)
            .Include(ds => ds.DayOfWeek)
            .Where(ds => ds.WeekId == week.Id)
            .OrderBy(ds => ds.WorkDate)
            .ThenBy(ds => ds.LocationId)
            .ThenBy(ds => ds.PositionId)
            .ThenBy(ds => ds.SeatNumber)
            .ToListAsync();

        var assignments = await db.Assignments
            .AsNoTracking()
            .Include(a => a.Employee)
            .Include(a => a.ReplacedEmployee)
            .Where(a => a.DatedSlot.WeekId == week.Id
                && (publishedId == null || (a.PublishedId != null && a.PublishedId <= publishedId)))
            .ToListAsync();

        var regulars = await db.Templates
            .AsNoTracking()
            .Include(t => t.RegularEmployee)
            .ToDictionaryAsync(t => (t.LocationId, t.PositionId, t.DayOfWeekId, t.SeatNumber));

        var sunday = mondayDate.AddDays(6);
        var absences = await db.Absences
            .AsNoTracking()
            .Where(a => a.StartDate <= sunday && a.EndDate >= mondayDate)
            .ToListAsync();

        var rows = slots.Select(ds =>
        {
            var current = Latest(assignments.Where(a => a.DatedSlotId == ds.Id));

            Employee? employee;
            Employee? replaced = null;
            var source = AssignmentSource.Template;
            bool unpublished;

            if (current is not null)
            {
                employee = current.Employee;
                replaced = current.ReplacedEmployee;
                source = current.Source;
                unpublished = current.PublishedId == null;
            }
            else
            {
                regulars.TryGetValue((ds.LocationId, ds.PositionId, ds.DayOfWeekId, ds.SeatNumber), out var template);
                employee = publishedId == null ? template?.RegularEmployee : null;
                unpublished = publishedId == null;
            }

            var absent = employee is not null && absences.Any(a =>
                a.EmployeeId == employee.Id && a.StartDate <= ds.WorkDate && a.EndDate >= ds.WorkDate);

            return new WeekSlotResponse(
                ds.Id, ds.WorkDate, ds.DayOfWeekId, ds.DayOfWeek.Name,
                ds.LocationId, ds.Location.Code, ds.PositionId, ds.Position.Title, ds.SeatNumber,
                employee?.Id, employee?.Name,
                source, replaced?.Id, replaced?.Name,
                employee is null, absent, unpublished);
        }).ToList();

        return new AdminWeekScheduleResponse(
            week.Id, week.MondayDate,
            publications.Count == 0 ? WeekStatus.Unpublished : WeekStatus.Published,
            publications.FirstOrDefault()?.PublishedAt,
            publications.LastOrDefault()?.PublishedAt,
            rows.Count(r => r.Unpublished),
            rows.Count(r => r.Unfilled),
            rows.Count(r => r.EmployeeAbsent),
            publications,
            rows);
    }
    public async Task<List<PublicationResponse>> GetPublicationsAsync(DateOnly mondayDate)
    {
        var week = await db.Weeks.AsNoTracking().FirstOrDefaultAsync(w => w.MondayDate == mondayDate)
            ?? throw new KeyNotFoundException($"No week found for {mondayDate:yyyy-MM-dd}.");

        return await GetPublicationsForWeekAsync(week.Id);
    }

    public async Task<List<EmployeeOption>> GetReplacementOptionsAsync(int datedSlotId)
    {
        var slot = await db.DatedSlots.AsNoTracking().FirstOrDefaultAsync(ds => ds.Id == datedSlotId)
            ?? throw new KeyNotFoundException($"No dated slot with id {datedSlotId}.");

        var qualifiedIds = await db.Database
            .SqlQuery<int>($"""
                SELECT e.id AS "Value"
                FROM airport.employee e
                WHERE airport.is_qualified(e.id, {slot.PositionId}, {slot.WorkDate})
                """)
            .ToListAsync();

        var absentIds = await employees.GetAbsentEmployeeIdsAsync(slot.WorkDate);
        var workingIds = await employees.GetWorkingEmployeeIdsAsync(slot.WorkDate);

        var availableIds = qualifiedIds.Except(absentIds).Except(workingIds).ToList();

        return await db.Employees
            .AsNoTracking()
            .Where(e => availableIds.Contains(e.Id))
            .OrderBy(e => e.Name)
            .Select(e => new EmployeeOption(e.Id, e.Name))
            .ToListAsync();
    }

    public async Task<AdminWeekScheduleResponse> OverrideAsync(int datedSlotId, int adminId, int? employeeId)
    {
        var slot = await db.DatedSlots
            .Include(ds => ds.Week)
            .FirstOrDefaultAsync(ds => ds.Id == datedSlotId)
            ?? throw new KeyNotFoundException($"No dated slot with id {datedSlotId}.");

        await AddOverrideAsync(slot, adminId, employeeId);

        return await GetScheduleForWeekAsync(slot.Week.MondayDate);
    }
    public async Task<PublishResultResponse> PublishWeekAsync(DateOnly mondayDate, int adminId, List<AbsenceFill>? fills = null)
    {
        await using var transaction = db.Database.CurrentTransaction is null
            ? await db.Database.BeginTransactionAsync()
            : null;

        var week = await db.Weeks.FirstOrDefaultAsync(w => w.MondayDate == mondayDate)
            ?? throw new KeyNotFoundException($"No week found for {mondayDate:yyyy-MM-dd}.");

        if (!await db.DatedSlots.AnyAsync(ds => ds.WeekId == week.Id))
            throw new InvalidOperationException($"No schedule exists for the week of {mondayDate:yyyy-MM-dd}.");

        await EnsureAssignmentsAsync(week.Id, adminId);

        foreach (var fill in fills ?? new List<AbsenceFill>())
        {
            var daySlots = await db.DatedSlots
                .Where(ds => ds.WeekId == week.Id && ds.WorkDate == fill.WorkDate)
                .ToListAsync();

            DatedSlot? target = null;
            foreach (var ds in daySlots)
            {
                var holder = Latest(await db.Assignments.Where(a => a.DatedSlotId == ds.Id).ToListAsync());
                if (holder?.EmployeeId == fill.ReplacedEmployeeId)
                {
                    target = ds;
                    break;
                }
            }

            if (target is null)
                throw new ArgumentException($"Employee {fill.ReplacedEmployeeId} holds no slot on {fill.WorkDate:yyyy-MM-dd}.");

            await AddOverrideAsync(target, adminId, fill.NewEmployeeId);
        }

        var drafts = await db.Assignments
            .Where(a => a.DatedSlot.WeekId == week.Id && a.PublishedId == null)
            .ToListAsync();

        var firstPublish = !await db.Publisheds.AnyAsync(p => p.WeekId == week.Id);
        if (!firstPublish && drafts.Count == 0)
            throw new InvalidOperationException($"The week of {mondayDate:yyyy-MM-dd} has no unpublished changes.");

        var published = new Published
        {
            WeekId = week.Id,
            AdminId = adminId,
            Kind = firstPublish ? PublishedKind.Initial : PublishedKind.Update,
            PublishedAt = DateTime.Now
        };
        db.Publisheds.Add(published);
        await db.SaveChangesAsync();

        foreach (var draft in drafts)
            draft.PublishedId = published.Id;
        await db.SaveChangesAsync();

        if (transaction is not null)
            await transaction.CommitAsync();

        return new PublishResultResponse(published.Id, week.Id, published.Kind, published.PublishedAt, drafts.Count);
    }

    // ---- Helpers ----

    private async Task AddOverrideAsync(DatedSlot slot, int adminId, int? employeeId)
    {
        await EnsureAssignmentsAsync(slot.WeekId, adminId);

        var current = Latest(await db.Assignments.Where(a => a.DatedSlotId == slot.Id).ToListAsync());
        if (current?.EmployeeId == employeeId)
            throw new InvalidOperationException(employeeId is null
                ? "The slot is already unfilled."
                : $"Employee {employeeId} already holds this slot.");

        if (employeeId is int id)
        {
            if (!await db.Employees.AnyAsync(e => e.Id == id))
                throw new KeyNotFoundException($"No employee with id {id}.");

            await qualifications.EnsureQualifiedAsync("C5", id, slot.PositionId, slot.WorkDate);

            if ((await employees.GetAbsentEmployeeIdsAsync(slot.WorkDate)).Contains(id))
                throw new InvalidOperationException($"Employee {id} has an absence on {slot.WorkDate:yyyy-MM-dd}.");

            if ((await employees.GetWorkingEmployeeIdsAsync(slot.WorkDate, slot.Id)).Contains(id))
                throw new InvalidOperationException($"Employee {id} already works another slot on {slot.WorkDate:yyyy-MM-dd}.");
        }
        db.Assignments.Add(new Assignment
        {
            DatedSlotId = slot.Id,
            EmployeeId = employeeId,
            ReplacedEmployeeId = current?.EmployeeId,
            AdminId = adminId,
            Source = AssignmentSource.Override,
            AssignmentDate = DateTime.Now
        });
        await db.SaveChangesAsync();
    }
    private async Task EnsureAssignmentsAsync(int weekId, int adminId)
    {
        var missing = await db.DatedSlots
            .Where(ds => ds.WeekId == weekId && !ds.Assignments.Any())
            .ToListAsync();
        if (missing.Count == 0)
            return;

        var regulars = await db.Templates
            .AsNoTracking()
            .ToDictionaryAsync(t => (t.LocationId, t.PositionId, t.DayOfWeekId, t.SeatNumber), t => t.RegularEmployeeId);

        var now = DateTime.Now;
        foreach (var ds in missing)
        {
            regulars.TryGetValue((ds.LocationId, ds.PositionId, ds.DayOfWeekId, ds.SeatNumber), out var regular);
            var qualified = regular is int id && await qualifications.IsQualifiedAsync(id, ds.PositionId, ds.WorkDate);

            db.Assignments.Add(new Assignment
            {
                DatedSlotId = ds.Id,
                EmployeeId = qualified ? regular : null,
                AdminId = adminId,
                Source = AssignmentSource.Template,
                AssignmentDate = now
            });
        }
        await db.SaveChangesAsync();
    }

    private Task<List<PublicationResponse>> GetPublicationsForWeekAsync(int weekId) =>
        db.Publisheds
            .AsNoTracking()
            .Where(p => p.WeekId == weekId)
            .OrderBy(p => p.PublishedAt)
            .ThenBy(p => p.Id)
            .Select(p => new PublicationResponse(p.Id, p.Kind, p.PublishedAt, p.Admin.Name, p.Assignments.Count))
            .ToListAsync();

    private static Assignment? Latest(IEnumerable<Assignment> rows) =>
        rows.OrderBy(a => a.AssignmentDate).ThenBy(a => a.Id).LastOrDefault();
}