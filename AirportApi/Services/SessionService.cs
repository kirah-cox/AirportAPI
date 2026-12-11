using AirportApi.Data;
using AirportApi.Dtos;
using Microsoft.EntityFrameworkCore;

namespace AirportApi.Services;

public class SessionService(AirportContext db)
{
    public static readonly string[] Roles = ["admin", "employee"];
    public const string RoleHeader = "X-Role"; 
    public const string EmployeeIdHeader = "X-Employee-Id"; 

    public async Task<List<PersonOption>> GetPeopleAsync(string? role) =>
        await db.Employees
            .AsNoTracking()
            .Where(e => role == null || e.Role == role)
            .OrderBy(e => e.Id)
            .Select(e => new PersonOption(e.Id, e.Name, e.Role))
            .ToListAsync();

    public Task<bool> IsAdminAsync(int employeeId) =>
        db.Employees.AnyAsync(e => e.Id == employeeId && e.Role == "admin");

    public async Task<int?> ResolveAdminIdAsync(HttpRequest request, int? adminId)
    {
        var role = request.Headers[RoleHeader].ToString();
        if (role.Length > 0 && !string.Equals(role, "admin", StringComparison.OrdinalIgnoreCase))
            return null;

        var id = adminId;
        if (id is null && int.TryParse(request.Headers[EmployeeIdHeader].ToString(), out var fromHeader))
            id = fromHeader;

        if (id is null || !await IsAdminAsync(id.Value))
            return null;

        return id;
    }
}