using System.Security.Cryptography;
using AirportApi.Data;
using AirportApi.Dtos;
using Microsoft.EntityFrameworkCore;

namespace AirportApi.Services;

public class LookupService(AirportContext db)
{
    public async Task<List<LocationOption>> GetLocationsAsync() =>
        await db.Locations  
            .AsNoTracking()
            .OrderBy(l => l.Code)
            .Select(l => new LocationOption(l.Id, l.Type, l.Code))
            .ToListAsync();

    public async Task<List<PositionOption>> GetPositionsAsync() =>
        await db.Positions
            .AsNoTracking()
            .OrderBy(p => p.Title)
            .Select(p => new PositionOption(p.Id, p.Title))
            .ToListAsync();

    public async Task<List<DayOption>> GetDaysAsync() =>
        await db.DayOfWeeks
            .AsNoTracking()
            .OrderBy(d => d.Id)
            .Select(d => new DayOption(d.Id, d.Name))
            .ToListAsync();


    public async Task<List<PositionOption>> GetEligiblePositionsAsync(int employeeId)
    {
        var today = DateOnly.FromDateTime(DateTime.Today);

        var heldCertIds = await db.EmployeeCertifications
            .AsNoTracking()
            .Where(ec => ec.EmployeeId == employeeId
                && ec.Status == CertificationStatus.Approved
                && (ec.ExpirationDate == null || ec.ExpirationDate >= today))
            .Select(ec => ec.CertificationId)
            .Distinct()
            .ToListAsync();

        return await db.Positions
            .AsNoTracking()
            .Where(p => p.PositionCertifications.All(pc => heldCertIds.Contains(pc.CertificationId)))
            .OrderBy(p => p.Title)
            .Select(p => new PositionOption(p.Id, p.Title))
            .ToListAsync();

    }

    public async Task<List<SeatAvailability>> GetSeatsAsync() =>
        await db.Templates
            .AsNoTracking()
            .OrderBy(t => t.DayOfWeekId).ThenBy(t => t.LocationId).ThenBy(t => t.PositionId).ThenBy(t => t.SeatNumber)
            .Select(t => new SeatAvailability(t.DayOfWeekId, t.LocationId, t.PositionId, t.SeatNumber, t.RegularEmployeeId))
            .ToListAsync();

    public async Task<List<EmployeeOption>> GetQualifiedEmployeesAsync(int positionId, DateOnly date)
    {
        var ids = await db.Database
            .SqlQuery<int>($"""
                SELECT e.id AS "Value"
                FROM airport.employee e
                WHERE airport.is_qualified(e.id, {positionId}, {date})
                """)
            .ToListAsync();

        return await db.Employees
            .AsNoTracking()
            .Where(e => ids.Contains(e.Id))
            .OrderBy(e => e.Name)
            .Select(e => new EmployeeOption(e.Id, e.Name))
            .ToListAsync();
    }
}