using System.Security.Cryptography;
using AirportApi.Data;
using AirportApi.Dtos;
using AirportApi.Models;
using Microsoft.EntityFrameworkCore;

namespace AirportApi.Services;

public class CertificationService(AirportContext db, IWebHostEnvironment env)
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

    public async Task<EmployeeCertificationResponse?> SubmitAsync(
        int employeeId, int certificationId, DateOnly issueDate, IFormFile? file, string? documentPath = null)
    {
        var certification = await db.Certifications.FindAsync(certificationId);
        if (certification is null || !await db.Employees.AnyAsync(e => e.Id == employeeId))
            return null;

        string reference;
        string? fullPath = null;

        if (file is null)
        {
            reference = documentPath!; 
        }
        else
        {
            var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
            reference = $"certifications/{Guid.NewGuid()}{extension}";
            fullPath = Path.Combine(env.ContentRootPath, "uploads", reference);
            Directory.CreateDirectory(Path.GetDirectoryName(fullPath)!);

            await using (var stream = File.Create(fullPath))
                await file.CopyToAsync(stream);
        }

        var record = new EmployeeCertification
        {
            EmployeeId = employeeId,
            CertificationId = certificationId,
            IssueDate = issueDate,
            Status = CertificationStatus.Pending,
            DocumentReference = reference
        };

        try
        {
            db.EmployeeCertifications.Add(record);
            await db.SaveChangesAsync();
        }
        catch
        {
            if (fullPath is not null)
                File.Delete(fullPath);
            throw;
        }

        return new EmployeeCertificationResponse(
            record.Id, certificationId, certification.Name,
            issueDate, record.Status, record.ExpirationDate);
    }
}
    
