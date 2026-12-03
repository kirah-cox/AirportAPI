using AirportApi.Dtos;
using AirportApi.Models;
using AirportApi.Services;
using Microsoft.AspNetCore.Mvc;

namespace AirportApi.Controllers;

[ApiController]
[Route("api/employees/{employeeId:int}/absences")]

public class AbsenceController(AbsenceService absences): ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<AbsenceResponse>>> GetAbsences(int employeeId) =>
           await absences.GetForEmployeesAsync(employeeId);
    

    [HttpPost]
    public async Task<ActionResult<AbsenceResponse>> Submit(int employeeId, AbsenceRequest request)
    {
        if (request.EndDate < request.StartDate)
            return BadRequest("End date can't be before start date.");
        var created = await absences.SubmitAsync(employeeId, request);
        if (created is null)
            return NotFound($"No employe with id {employeeId}.");

        return CreatedAtAction(nameof(GetAbsences), new {employeeId}, created);
    }
}