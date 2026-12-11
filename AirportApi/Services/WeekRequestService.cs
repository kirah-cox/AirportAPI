using AirportApi;
using AirportApi.Data;
using AirportApi.Dtos;
using AirportApi.Models;
using AirportApi.Services;
using Microsoft.EntityFrameworkCore;

namespace AirportAPi.Services;

public class WeekRequestService(AirportContext db, QualificationService qualifications)
{
    public async Task<WeekRequestResponse?> GetForEmployeeAsync(int employeeId) =>
        await db.WeekRequests
            .AsNoTracking()
            .Where(r => r.EmployeeId == employeeId)
            .Select(r => new WeekRequestResponse(
                r.Id,
                r.Status,
                r.RequestDate,
                r.LastMatchedDate,
                r.Choices
                    .OrderBy(c => c.DayOfWeekId)
                    .ThenBy(c => c.Rank)
                    .Select(c => new ChoiceResponse(
                        c.Id, c.DayOfWeekId, c.DayOfWeek.Name,
                        c.LocationId, c.Location.Code,
                        c.PositionId, c.Position.Title, c.Rank,
                        c.TemplateSlotId)) 
                    .ToList()))
            .FirstOrDefaultAsync();
    public async Task<string?> SaveAsync(int employeeId, WeekRequestInput input)
    {
        if (input.Choices.Count == 0)
            return "Add at least one choice.";

        if (input.Choices.Distinct().Count() != input.Choices.Count)
            return "The same day, location and position is listed more than once.";

        var dayIds = input.Choices.Select(c => c.DayOfWeekId).Distinct().ToList();
        if (await db.DayOfWeeks.CountAsync(d => dayIds.Contains(d.Id)) != dayIds.Count)
            return "One of the days doesn't exist.";

        var locationIds = input.Choices.Select(c => c.LocationId).Distinct().ToList();
        if (await db.Locations.CountAsync(l => locationIds.Contains(l.Id)) != locationIds.Count)
            return "One of the locations doesn't exist.";

        var positionIds = input.Choices.Select(c => c.PostitionId).Distinct().ToList();
        if (await db.Positions.CountAsync(p => positionIds.Contains(p.Id)) != positionIds.Count)
            return "One of the positions doesn't exist.";

        var today = DateOnly.FromDateTime(DateTime.Today);
        var refused = new List<string>();
        foreach (var positionId in positionIds)
        {
            if (await qualifications.IsQualifiedAsync(employeeId, positionId, today))
                continue;

            var title = await db.Positions.Where(p => p.Id == positionId).Select(p => p.Title).FirstAsync();
            var missing = await qualifications.GetMissingCertificationsAsync(employeeId, positionId, today);
            refused.Add($"{title} (missing or expired: {string.Join(", ", missing)})");
        }
        if (refused.Count > 0)
            throw new InvalidOperationException($"C3: not qualified today for {string.Join("; ", refused)}.");

        await using var tx = await db.Database.BeginTransactionAsync();

        var request = await db.WeekRequests.FirstOrDefaultAsync(r => r.EmployeeId == employeeId);
        if (request is null)
        {
            request = new WeekRequest { EmployeeId = employeeId };
            db.WeekRequests.Add(request);
        }
        else
        {
            await db.Choices.Where(c => c.RequestId == request.Id).ExecuteDeleteAsync();
        }
        request.Status = WeekRequestStatus.Pending;
        request.RequestDate = DateTime.Now;
        request.LastMatchedDate = null;
        await db.SaveChangesAsync();

        foreach (var day in input.Choices.GroupBy(c => c.DayOfWeekId))
        {
            var rank = 1;
            foreach (var choice in day)
            {
                db.Choices.Add(new Choice
                {
                    RequestId = request.Id,
                    DayOfWeekId = choice.DayOfWeekId,
                    LocationId = choice.LocationId,
                    PositionId = choice.PostitionId,
                    Rank = rank++
                });
            }
        }

        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return null;
    }
}