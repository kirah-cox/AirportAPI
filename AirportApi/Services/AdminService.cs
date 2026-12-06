using AirportApi.Data;
using AirportApi.Dtos;
using AirportApi.Models;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace AirportApi.Services;

public class AdminService(AirportContext db, EmployeeService employees)
{
    public async Task<List<Template>> GetTemplateAsync()
    {
        return await db.Templates
            .Include(t => t.Location)
            .Include(t => t.Position)
            .Include(t => t.DayOfWeek)
            .Include(t => t.RegularEmployee)
            .OrderBy(t => t.DayOfWeekId)
            .ThenBy(t => t.LocationId)
            .ThenBy(t => t.PositionId)
            .ThenBy(t => t.SeatNumber)
            .ToListAsync();
    }

    public async Task<Template?> UpdateTemplateAsync(int locationId, int positionId, int dayOfWeekId, int seatNumber, int? regularEmployeeId)
    {
        var template = await db.Templates.FirstOrDefaultAsync(t =>
            t.LocationId == locationId &&
            t.PositionId == positionId &&
            t.DayOfWeekId == dayOfWeekId &&
            t.SeatNumber == seatNumber);

        if (template is null)
            return null;

        if (regularEmployeeId is not null &&
            !await db.Employees.AnyAsync(e => e.Id == regularEmployeeId))
        {
            throw new ArgumentException($"Employee {regularEmployeeId} does not exist.");
        }

        template.RegularEmployeeId = regularEmployeeId;

        await db.SaveChangesAsync();
        return template;
    }

    public async Task<Week> CreateWeekFromTemplateAsync(DateOnly mondayDate)
    {
        if (mondayDate.DayOfWeek != System.DayOfWeek.Monday)
            throw new ArgumentException($"{mondayDate} is not a Monday.");

        await using var transaction = await db.Database.BeginTransactionAsync();

        var week = await db.Weeks.FirstOrDefaultAsync(w => w.MondayDate == mondayDate);
        if (week is null)
        {
            week = new Week { MondayDate = mondayDate };
            db.Weeks.Add(week);
            await db.SaveChangesAsync();
        }

        await CallProcedureAsync(db, $"CALL airport.gen_schedule_from_template({mondayDate})");

        await transaction.CommitAsync();
        return week;
    }

    public async Task<List<ScheduleSlotResponse>> GetScheduleForWeekAsync(DateOnly mondayDate)
    {
        var week = await db.Weeks.FirstOrDefaultAsync(w => w.MondayDate == mondayDate);
        if (week is null)
            throw new ArgumentException($"No week found for {mondayDate}.");

        var sunday = mondayDate.AddDays(6);

        var slots = await db.DatedSlots
            .Include(ds => ds.Location)
            .Include(ds => ds.Position)
            .Include(ds => ds.DayOfWeek)
            .Where(ds => ds.WeekId == week.Id)
            .OrderBy(ds => ds.WorkDate)
            .ThenBy(ds => ds.LocationId)
            .ThenBy(ds => ds.PositionId)
            .ThenBy(ds => ds.SeatNumber)
            .ToListAsync();

        var regulars = await db.Templates
            .Include(t => t.RegularEmployee)
            .Where(t => t.RegularEmployeeId != null)
            .ToDictionaryAsync(t => (t.LocationId, t.PositionId, t.DayOfWeekId, t.SeatNumber));

        var absences = await db.Absences
            .Where(a => a.StartDate <= sunday && a.EndDate >= mondayDate)
            .ToListAsync();

        return slots.Select(ds =>
        {
            regulars.TryGetValue((ds.LocationId, ds.PositionId, ds.DayOfWeekId, ds.SeatNumber), out var template);
            var employee = template?.RegularEmployee;

            var isAbsent = employee is not null && absences.Any(a =>
                a.EmployeeId == employee.Id &&
                a.StartDate <= ds.WorkDate &&
                a.EndDate >= ds.WorkDate);

            return new ScheduleSlotResponse(
                ds.Id,
                ds.WorkDate,
                ds.DayOfWeekId,
                ds.DayOfWeek.Name,
                ds.LocationId,
                ds.Location.Code,
                ds.PositionId,
                ds.Position.Title,
                ds.SeatNumber,
                employee?.Id,
                employee?.Name,
                isAbsent);
        }).ToList();
    }

    public async Task<List<EmployeeOption>?> GetReplacementOptionsAsync(int datedSlotId)
    {
        var slot = await db.DatedSlots.FirstOrDefaultAsync(ds => ds.Id == datedSlotId);
        if (slot is null)
            return null;

        var qualifiedIds = await db.Database
            .SqlQuery<int>($"""
                SELECT e.id AS "Value"
                FROM airport.employee e
                WHERE airport.is_qualified(e.id, {slot.PositionId}, {slot.WorkDate})
                """)
            .ToListAsync();

        var absentIds = await employees.GetAbsentEmployeeIdsAsync(slot.WorkDate);
        var workingIds = await employees.GetWorkingEmployeeIdsAsync(slot.WorkDate);

        var availableIds = qualifiedIds
            .Except(absentIds)
            .Except(workingIds)
            .ToList();

        return await db.Employees
            .Where(e => availableIds.Contains(e.Id))
            .OrderBy(e => e.Name)
            .Select(e => new EmployeeOption(e.Id, e.Name))
            .ToListAsync();
    }

    public async Task<Published> PublishWeekAsync(DateOnly mondayDate, int adminId, List<AbsenceFill> fills)
    {
        var schedule = await GetScheduleForWeekAsync(mondayDate);
        if (schedule.Count == 0)
            throw new InvalidOperationException($"No schedule exists for the week of {mondayDate}.");

        var week = await db.Weeks.FirstAsync(w => w.MondayDate == mondayDate);

        if (await db.Publisheds.AnyAsync(p => p.WeekId == week.Id))
            throw new InvalidOperationException($"The week of {mondayDate} has already been published.");

        if (fills.GroupBy(f => (f.WorkDate, f.ReplacedEmployeeId)).Any(g => g.Count() > 1))
            throw new ArgumentException("Each absent employee can only be replaced once per day.");

        var absentSlots = schedule.Where(s => s.RegularEmployeeAbsent).ToList();

        var unfilled = absentSlots
            .Where(s => !fills.Any(f => f.WorkDate == s.WorkDate && f.ReplacedEmployeeId == s.RegularEmployeeId))
            .ToList();
        if (unfilled.Count > 0)
        {
            var list = string.Join(", ", unfilled.Select(s =>
                $"{s.RegularEmployeeName} on {s.WorkDate} ({s.LocationCode} {s.PositionTitle} seat {s.SeatNumber})"));
            throw new InvalidOperationException($"These absences still need a replacement: {list}.");
        }

        var assignedThisPublish = new HashSet<(DateOnly, int)>();
        foreach (var fill in fills)
        {
            var slot = absentSlots.FirstOrDefault(s =>
                s.WorkDate == fill.WorkDate && s.RegularEmployeeId == fill.ReplacedEmployeeId)
                ?? throw new ArgumentException(
                    $"Employee {fill.ReplacedEmployeeId} is not absent from a slot on {fill.WorkDate}.");

            if (!await db.Employees.AnyAsync(e => e.Id == fill.NewEmployeeId))
                throw new ArgumentException($"Employee {fill.NewEmployeeId} does not exist.");

            var isQualified = await db.Database
                .SqlQuery<bool>($"""
                    SELECT airport.is_qualified({fill.NewEmployeeId}, {slot.PositionId}, {fill.WorkDate}) AS "Value"
                    """)
                .SingleAsync();
            if (!isQualified)
                throw new ArgumentException(
                    $"Employee {fill.NewEmployeeId} is not qualified for {slot.PositionTitle} on {fill.WorkDate}.");

            if ((await employees.GetAbsentEmployeeIdsAsync(fill.WorkDate)).Contains(fill.NewEmployeeId))
                throw new ArgumentException($"Employee {fill.NewEmployeeId} is absent on {fill.WorkDate}.");

            if ((await employees.GetWorkingEmployeeIdsAsync(fill.WorkDate)).Contains(fill.NewEmployeeId)
                || !assignedThisPublish.Add((fill.WorkDate, fill.NewEmployeeId)))
                throw new ArgumentException($"Employee {fill.NewEmployeeId} is already working on {fill.WorkDate}.");
        }

        await using var transaction = await db.Database.BeginTransactionAsync();

        var published = new Published
        {
            WeekId = week.Id,
            AdminId = adminId,
            Kind = PublishedKind.Initial,
        };
        db.Publisheds.Add(published);
        await db.SaveChangesAsync();

        await CallProcedureAsync(db,
            $"CALL airport.gen_assignments_from_template({mondayDate}, {adminId})");

        foreach (var fill in fills)
        {
            await CallProcedureAsync(db, $"""
                CALL airport.gen_assignments_from_template(
                    {mondayDate}, {adminId}, {fill.ReplacedEmployeeId}, {fill.NewEmployeeId}, {fill.WorkDate})
                """);
        }

        await transaction.CommitAsync();
        return published;
    }

    private static async Task CallProcedureAsync(AirportContext db, FormattableString sql)
    {
        try
        {
            await db.Database.ExecuteSqlAsync(sql);
        }
        catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.RaiseException)
        {
            throw new InvalidOperationException(ex.MessageText, ex);
        }
    }
}
