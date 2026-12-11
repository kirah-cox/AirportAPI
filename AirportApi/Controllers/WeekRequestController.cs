using AirportApi.Dtos;
using AirportApi.Services;
using AirportAPi.Services;
using Microsoft.AspNetCore.Mvc;

namespace AirportApi.Controllers;

[ApiController]
[Route("api/employees/{employeeId:int}/week-request")]
public class WeekRequestController(WeekRequestService weekRequest, EmployeeService employees) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<WeekRequestResponse>> Get(int employeeId)
    {
        var request = await weekRequest.GetForEmployeeAsync(employeeId);
        if (request is null)
            return NotFound();
        return Ok(request);
    }

    [HttpPut]
    public async Task<ActionResult<WeekRequestResponse>> Put(int employeeId, WeekRequestInput input)
    {
        if (await employees.GetByIdAsync(employeeId) is null)
            return NotFound($"No employee with id {employeeId}.");

        try
        {
            var error = await weekRequest.SaveAsync(employeeId, input);
            if (error is not null)
                return BadRequest(error);
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(ex.Message);
        }

        return Ok(await weekRequest.GetForEmployeeAsync(employeeId));
    }
}