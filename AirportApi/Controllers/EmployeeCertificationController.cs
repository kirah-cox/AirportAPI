using AirportApi.Dtos;
using AirportApi.Models;
using AirportApi.Services;
using Microsoft.AspNetCore.Mvc;

namespace AirportApi.Controllers;

[ApiController]
[Route("api/employees/{employeeId:int}/certifications")]

public class EmployeeCertificationController(CertificationService certification): ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<EmployeeCertificationResponse>>> Get(int employeeId) =>
           await certification.GetForEmployeeAsync(employeeId); 

   private static readonly string[] AllowedExtensions = [".pdf", ".png", ".jpg", ".jpeg"];
    private const long MaxFileBytes = 5 * 1024 * 1024;

    [HttpPost]
    public async Task<ActionResult<EmployeeCertificationResponse>> Submit(
        int employeeId, [FromForm] CertificationSubmission submission)
    {
        var file = submission.File;
        if (file is null || file.Length == 0)
            return BadRequest("A document file is required.");
        if (file.Length > MaxFileBytes)
            return BadRequest("File must be 5 MB or smaller.");

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!AllowedExtensions.Contains(extension))
            return BadRequest("Allowed file types: PDF, PNG, JPG.");

        var today = DateOnly.FromDateTime(DateTime.Today);
        if (submission.IssueDate == default || submission.IssueDate > today)
            return BadRequest("A valid issue date (not in the future) is required.");

        var created = await certification.SubmitAsync(
            employeeId, submission.CertificationId, submission.IssueDate, file);
        if (created is null)
            return NotFound($"Employee {employeeId} or certification {submission.CertificationId} doesn't exist.");

        return CreatedAtAction(nameof(Get), new { employeeId }, created);
    }
}