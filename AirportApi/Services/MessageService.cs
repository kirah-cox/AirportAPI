using AirportApi.Data;
using AirportApi.Dtos;
using AirportApi.Models;
using Microsoft.EntityFrameworkCore;

namespace AirportApi.Services;

public class MessageService(AirportContext db)
{
    public async Task<MessageResponse?> SendAsync(int employeeId, string body)
    {
        if (!await db.Employees.AnyAsync(e => e.Id == employeeId))
            return null;

        var message = new Message
        {
            EmployeeId = employeeId,
            Body = body.Trim(),
            SentAt = DateTime.Now
        };

        db.Messages.Add(message);
        await db.SaveChangesAsync();

        return new MessageResponse(message.Id, message.Body, message.SentAt, message.IsSeen);
    }

    public async Task<List<MessageResponse>> GetForEmployeeAsync(int employeeId) =>
        await db.Messages
            .AsNoTracking()
            .Where(m => m.EmployeeId == employeeId)
            .OrderByDescending(m => m.SentAt)
            .Select(m => new MessageResponse(m.Id, m.Body, m.SentAt, m.IsSeen))
            .ToListAsync();
}
