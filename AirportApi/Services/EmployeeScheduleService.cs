using AirportApi.Data;
using AirportApi.Dtos;
using AirportApi.Models;
using Microsoft.EntityFrameworkCore;

namespace AirportApi.Services;

public class EmployeeScheduleService(AirportContext db)
{
    public async Task<Published?> GetLatestPublishedAsync(DateOnly mondayDate) =>
        await db.Publisheds
            .AsNoTracking()
            .Where(p => p.Week.MondayDate == mondayDate)
            .OrderByDescending(p => p.PublishedAt)
            .ThenByDescending(p => p.Id)
            .FirstOrDefaultAsync();

    public async Task<WeekScheduleResponse?> GetWeekAsync(int employeeId, DateOnly mondayDate)
    {
        var published = await GetLatestPublishedAsync(mondayDate);
        if (published is null)
            return null;

        var shifts = await db.Assignments
            .AsNoTracking()
            .Where(a => a.EmployeeId == employeeId
                && a.PublishedId != null
                && a.DatedSlot.WeekId == published.WeekId
                && !db.Assignments.Any(newer =>
                    newer.DatedSlotId == a.DatedSlotId
                    && newer.PublishedId != null
                    && (newer.AssignmentDate > a.AssignmentDate
                        || (newer.AssignmentDate == a.AssignmentDate && newer.Id > a.Id))))
            .OrderBy(a => a.DatedSlot.WorkDate)
            .Select(a => new ShiftResponse(
                a.DatedSlot.Id, a.DatedSlot.WorkDate, a.DatedSlot.DayOfWeek.Name,
                a.DatedSlot.Location.Code, a.DatedSlot.Location.Type,
                a.DatedSlot.Position.Title, a.DatedSlot.SeatNumber))
            .ToListAsync();

        var reply = await db.WeekResponses
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.EmployeeId == employeeId && r.PublishedId == published.Id);

        return new WeekScheduleResponse(
            employeeId, mondayDate, published.Id, published.PublishedAt,
            reply?.Response, reply?.Comments, shifts);
    }

    public async Task<List<ScheduleChangeResponse>> GetChangesSinceAsync(int employeeId, DateOnly since)
    {
        var sinceTime = since.ToDateTime(TimeOnly.MinValue);

        return await db.Assignments
            .AsNoTracking()
            .Where(a => a.Published != null
                && a.Published.PublishedAt >= sinceTime
                && (a.EmployeeId == employeeId || a.ReplacedEmployeeId == employeeId))
            .OrderBy(a => a.Published!.PublishedAt)
            .ThenBy(a => a.DatedSlot.WorkDate)
            .Select(a => new ScheduleChangeResponse(
                a.EmployeeId == employeeId ? ScheduleChangeType.Added : ScheduleChangeType.Removed,
                a.Published!.PublishedAt,
                a.Published.Id,
                new ShiftResponse(
                    a.DatedSlot.Id, a.DatedSlot.WorkDate, a.DatedSlot.DayOfWeek.Name,
                    a.DatedSlot.Location.Code, a.DatedSlot.Location.Type,
                    a.DatedSlot.Position.Title, a.DatedSlot.SeatNumber)))
            .ToListAsync();
    }
}
