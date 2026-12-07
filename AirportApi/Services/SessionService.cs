using AirportApi.Data;
using AirportApi.Dtos;
using Microsoft.EntityFrameworkCore;

namespace AirportApi.Services;

public class SessionService(AirportContext db)
{
    public static readonly string[] Roles = ["admin", "employee"];

    public async Task<List<PersonOption>> GetPeopleAsync(string? role) =>
        await db.Employees
            .AsNoTracking()
            .Where(e => role == null || e.Role == role)
            .OrderBy(e => e.Id)
            .Select(e => new PersonOption(e.Id, e.Name, e.Role))
            .ToListAsync();

    public Task<bool> IsAdminAsync(int employeeId) =>
        db.Employees.AnyAsync(e => e.Id == employeeId && e.Role == "admin");
}
