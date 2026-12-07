using AirportApi.Dtos;
using AirportApi.Services;
using Microsoft.AspNetCore.Mvc;

namespace AirportApi.Controllers;

[ApiController]
[Route("api/employees/{employeeId:int}/week-replies")]
public class WeekReplyController(WeekReplyService replies, EmployeeService employees) : ControllerBase
{
    private const int MaxCommentLength = 250;

    [HttpPost("{mondayDate}")]
    public async Task<ActionResult<WeekReplyResponse>> Submit(int employeeId, DateOnly mondayDate, WeekReplyRequest request)
    {
        if (mondayDate.DayOfWeek != System.DayOfWeek.Monday)
            return BadRequest($"{mondayDate} is not a Monday.");
        if (request.Response is not (WeekResponseStatus.Accepted or WeekResponseStatus.Rejected))
            return BadRequest($"Response must be \"{WeekResponseStatus.Accepted}\" or \"{WeekResponseStatus.Rejected}\".");
        if (request.Response == WeekResponseStatus.Rejected && string.IsNullOrWhiteSpace(request.Comments))
            return BadRequest("A comment is required when rejecting the week.");
        if (request.Comments?.Length > MaxCommentLength)
            return BadRequest($"Comments must be {MaxCommentLength} characters or fewer.");
        if (await employees.GetByIdAsync(employeeId) is null)
            return NotFound($"No employee with id {employeeId}.");

        var reply = await replies.SubmitAsync(employeeId, mondayDate, request);
        if (reply is null)
            return NotFound($"The week of {mondayDate} has not been published yet.");

        return Ok(reply);
    }
}
