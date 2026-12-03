using AirportApi.Data;
using AirportApi.Dtos;
using Microsoft.EntityFrameworkCore;

namespace AirportAPi.Services;

public class WeekRequestService(AirportContext db)
{
    public async Task<WeekRequestResponse?> GetForEmployeeAsync(int employeeId) =>
        await db.WeekRequests
            .AsNoTracking()
            .Where(r => r.EmployeeId == employeeId)
            .Select(r => new WeekRequestResponse(
                r.Id,
                r.Status,
                r.RequestDate,
                r.Choices
                    .OrderBy(c => c.DayOfWeekId)
                    .ThenBy(c => c.Rank)
                    .Select(c => new ChoiceResponse(
                        c.Id, c.DayOfWeekId, c.DayOfWeek.Name,
                        c.LocationId, c.Location.Code, 
                        c.PositionId, c.Position.Title, c.Rank))
                    .ToList()))
            .FirstOrDefaultAsync();
}