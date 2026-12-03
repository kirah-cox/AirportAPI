using AirportApi.Dtos;
using AirportAPi.Services;
using Microsoft.AspNetCore.Mvc;

namespace AirportApi.Controllers;

[ApiController]
[Route("api/employees/{employeeId:int}/week-request")]

public class WeekRequestController(WeekRequestService weekRequest):ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<WeekRequestResponse>> Get(int employeeId)
    {
        var request = await weekRequest.GetForEmployeeAsync(employeeId);
        if (request is null)
            return NotFound();
        return Ok(request);
    }
}