using System.Security.Cryptography;
using AirportApi.Data;
using AirportApi.Dtos;
using AirportApi.Models;
using Microsoft.EntityFrameworkCore;

namespace AirportApi.Services;

public class CertificationService(AirportContext db)
{
    public async Task<List<CertificationTypeResponse>> GetTypesAsync() =>
        await db.Certifications 
            .AsNoTracking()
            .OrderBy(c => c.Name)
            .Select(c => new CertificationTypeResponse(c.Id, c.Name))
            .ToListAsync();

     public async Task<List<EmployeeCertificationResponse>> GetForEmployeeAsync(int employeeId) => 
        await db.EmployeeCertifications
            .AsNoTracking()
            .Where(a => a.EmployeeId == employeeId)
            .OrderByDescending(a => a.IssueDate)
            .Select(a => new EmployeeCertificationResponse(a.Id, a.CertificationId, a.Certification.Name, a.IssueDate ,a.Status, a.ExpirationDate))
            .ToListAsync();
}
    
