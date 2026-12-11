using AirportApi.Data;
using AirportApi.Models;
using Microsoft.EntityFrameworkCore;

namespace AirportApi.Services;

public class EmployeeService(AirportContext db)
{
    public Task<List<Employee>> GetAllAsync() =>
        db.Employees.AsNoTracking().OrderBy(e => e.Name).ToListAsync();

    public Task<Employee?> GetByIdAsync(int id) =>
        db.Employees.AsNoTracking().FirstOrDefaultAsync(e => e.Id == id);

    public Task<List<int>> GetAbsentEmployeeIdsAsync(DateOnly date) =>
        db.Absences
            .Where(a => a.StartDate <= date && a.EndDate >= date)
            .Select(a => a.EmployeeId)
            .Distinct()
            .ToListAsync();

    public async Task<List<int>> GetWorkingEmployeeIdsAsync(DateOnly date, int? exceptDatedSlotId = null)
    {
        var rows = await db.Assignments
            .AsNoTracking()
            .Where(a => a.DatedSlot.WorkDate == date && a.DatedSlotId != exceptDatedSlotId)
            .Select(a => new { a.DatedSlotId, a.EmployeeId, a.AssignmentDate, a.Id })
            .ToListAsync();

        return rows
            .GroupBy(r => r.DatedSlotId)
            .Select(g => g.OrderBy(r => r.AssignmentDate).ThenBy(r => r.Id).Last().EmployeeId)
            .Where(id => id != null)
            .Select(id => id!.Value)
            .Distinct()
            .ToList();
    }
}