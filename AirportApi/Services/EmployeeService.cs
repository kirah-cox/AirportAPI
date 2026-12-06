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

    // IDs of employees with an absence covering this date.
    public Task<List<int>> GetAbsentEmployeeIdsAsync(DateOnly date) =>
        db.Absences
            .Where(a => a.StartDate <= date && a.EndDate >= date)
            .Select(a => a.EmployeeId)
            .Distinct()
            .ToListAsync();

    // IDs of regular employees from the template who hold a scheduled slot on this date.
    public Task<List<int>> GetWorkingEmployeeIdsAsync(DateOnly date) =>
        (
            from ds in db.DatedSlots
            join t in db.Templates
                on new { ds.LocationId, ds.PositionId, ds.DayOfWeekId, ds.SeatNumber }
                equals new { t.LocationId, t.PositionId, t.DayOfWeekId, t.SeatNumber }
            where ds.WorkDate == date && t.RegularEmployeeId != null
            select t.RegularEmployeeId!.Value
        ).Distinct().ToListAsync();
}
