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
    private const int MaxPathLength = 500; 

    [HttpPost]
    public async Task<ActionResult<EmployeeCertificationResponse>> Submit(
        int employeeId, [FromForm] CertificationSubmission submission)
    {
        var file = submission.File is { Length: > 0 } ? submission.File : null;
        var path = submission.DocumentPath?.Trim();

        if (file is null && string.IsNullOrEmpty(path))
            return BadRequest("Give the document's file path.");
        if (file is not null && file.Length > MaxFileBytes)
            return BadRequest("File must be 5 MB or smaller.");
        if (file is null && path!.Length > MaxPathLength)
            return BadRequest($"The file path must be {MaxPathLength} characters or fewer.");

        var extension = (Path.GetExtension(file?.FileName ?? path) ?? "").ToLowerInvariant(); 
        if (!AllowedExtensions.Contains(extension))
            return BadRequest("Allowed file types: PDF, PNG, JPG.");

        var today = DateOnly.FromDateTime(DateTime.Today);
        if (submission.IssueDate == default || submission.IssueDate > today)
            return BadRequest("A valid issue date (not in the future) is required.");

        var created = await certification.SubmitAsync(
            employeeId, submission.CertificationId, submission.IssueDate, file, path);
        if (created is null)
            return NotFound($"Employee {employeeId} or certification {submission.CertificationId} doesn't exist.");

        return CreatedAtAction(nameof(Get), new { employeeId }, created);
    }
}