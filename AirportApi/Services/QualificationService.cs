using AirportApi.Data;
using Microsoft.EntityFrameworkCore;

namespace AirportApi.Services;
public class QualificationService(AirportContext db)
{
    public Task<bool> IsQualifiedAsync(int employeeId, int positionId, DateOnly date) =>
        db.Database
            .SqlQuery<bool>($"""
                SELECT airport.is_qualified({employeeId}, {positionId}, {date}) AS "Value"
                """)
            .SingleAsync();

    public Task<List<string>> GetMissingCertificationsAsync(int employeeId, int positionId, DateOnly date) =>
        db.Database
            .SqlQuery<string>($"""
                SELECT c.name AS "Value"
                FROM airport.position_certification pc
                JOIN airport.certification c ON c.id = pc.certification_id
                WHERE pc.position_id = {positionId}
                  AND NOT EXISTS (
                      SELECT 1
                      FROM airport.employee_certification ec
                      WHERE ec.employee_id = {employeeId}
                        AND ec.certification_id = pc.certification_id
                        AND ec.status = 'approved'
                        AND ec.issue_date <= {date}
                        AND ec.expiration_date >= {date})
                """)
            .ToListAsync();
    public async Task EnsureQualifiedAsync(string rule, int employeeId, int positionId, DateOnly date)
    {
        if (await IsQualifiedAsync(employeeId, positionId, date))
            return;

        var name = await db.Employees.Where(e => e.Id == employeeId).Select(e => e.Name).FirstOrDefaultAsync();
        var position = await db.Positions.Where(p => p.Id == positionId).Select(p => p.Title).FirstOrDefaultAsync();
        var missing = await GetMissingCertificationsAsync(employeeId, positionId, date);

        var who = name ?? "employee " + employeeId;
        var certifications = string.Join(", ", missing);
        throw new InvalidOperationException(
            $"{rule}: {who} is not qualified for {position} on {date:yyyy-MM-dd}. Missing or expired: {certifications}.");
    }
}