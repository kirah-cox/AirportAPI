using AirportApi.Data;
using AirportApi.Dtos;
using AirportApi.Models;
using Microsoft.EntityFrameworkCore;

namespace AirportApi.Services;

public class AbsenceService(AirportContext db)
{
    public async Task<AbsenceResponse?> SubmitAsync(int employeeId, AbsenceRequest request)
    {
        if (!await db.Employees.AnyAsync(e => e.Id == employeeId))
            return null;
        
        var absence = new Absence
        {
            EmployeeId = employeeId,
            StartDate = request.StartDate,
            EndDate = request.EndDate
            // reason will go here when we update the entity
        };

        db.Absences.Add(absence);
        await db.SaveChangesAsync();

        return new AbsenceResponse(absence.Id, absence.StartDate, absence.EndDate);
    }

    public async Task<List<AbsenceResponse>> GetForEmployeesAsync(int employeeId) => 
        await db.Absences
            .AsNoTracking()
            .Where(a => a.EmployeeId == employeeId)
            .OrderBy(a => a.StartDate)
            .Select(a => new AbsenceResponse(a.Id, a.StartDate, a.EndDate))
            .ToListAsync();
}
