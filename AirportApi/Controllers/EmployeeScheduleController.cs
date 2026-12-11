using AirportApi.Dtos;
using AirportApi.Services;
using Microsoft.AspNetCore.Mvc;

namespace AirportApi.Controllers;

[ApiController]
[Route("api/employees/{employeeId:int}/schedule")]
public class EmployeeScheduleController(EmployeeScheduleService schedules, EmployeeService employees) : ControllerBase
{
    [HttpGet("weeks")]
    public async Task<ActionResult<List<PublishedWeekSummary>>> GetWeeks(int employeeId)
    {
        if (await employees.GetByIdAsync(employeeId) is null)
            return NotFound($"No employee with id {employeeId}.");

        return Ok(await schedules.GetPublishedWeeksAsync(employeeId));
    }

    [HttpGet("{mondayDate}")]
    public async Task<ActionResult<WeekScheduleResponse>> GetWeek(int employeeId, DateOnly mondayDate)
    {
        if (mondayDate.DayOfWeek != System.DayOfWeek.Monday)
            return BadRequest($"{mondayDate} is not a Monday.");
        if (await employees.GetByIdAsync(employeeId) is null)
            return NotFound($"No employee with id {employeeId}.");

        var schedule = await schedules.GetWeekAsync(employeeId, mondayDate);
        if (schedule is null)
            return NotFound($"The week of {mondayDate} has not been published yet.");

        return Ok(schedule);
    }

    [HttpGet("changes")]
    public async Task<ActionResult<List<ScheduleChangeResponse>>> GetChanges(int employeeId, [FromQuery] DateOnly since)
    {
        if (await employees.GetByIdAsync(employeeId) is null)
            return NotFound($"No employee with id {employeeId}.");

        return Ok(await schedules.GetChangesSinceAsync(employeeId, since));
    }
}