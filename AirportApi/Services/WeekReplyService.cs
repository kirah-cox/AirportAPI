using AirportApi.Data;
using AirportApi.Dtos;
using AirportApi.Models;
using Microsoft.EntityFrameworkCore;

namespace AirportApi.Services;

public class WeekReplyService(AirportContext db, EmployeeScheduleService schedules)
{
    public async Task<WeekReplyResponse?> SubmitAsync(int employeeId, DateOnly mondayDate, WeekReplyRequest request)
    {
        var published = await schedules.GetLatestPublishedAsync(mondayDate);
        if (published is null)
            return null;

        var reply = await db.WeekResponses
            .FirstOrDefaultAsync(r => r.EmployeeId == employeeId && r.PublishedId == published.Id);
        if (reply is null)
        {
            reply = new WeekResponse { EmployeeId = employeeId, PublishedId = published.Id };
            db.WeekResponses.Add(reply);
        }

        reply.Response = request.Response;
        reply.Comments = request.Comments;
        reply.ResponseDate = DateOnly.FromDateTime(DateTime.Today);
        await db.SaveChangesAsync();

        return new WeekReplyResponse(
            reply.Id, reply.PublishedId, reply.Response, reply.Comments, reply.ResponseDate);
    }
}
