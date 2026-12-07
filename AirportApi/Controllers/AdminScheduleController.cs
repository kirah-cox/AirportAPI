using AirportApi.Dtos;
using AirportApi.Services;
using Microsoft.AspNetCore.Mvc;

namespace AirportApi.Controllers;

[ApiController]
[Route("api/admin")]
public class AdminScheduleController(AdminService admin, SessionService sessions) : ControllerBase
{
    [HttpGet("template")]
    public Task<IActionResult> GetTemplate([FromQuery] int adminId) =>
        Run(adminId, async () =>
        {
            var template = await admin.GetTemplateAsync();
            return Ok(template.Select(t => new TemplateSlotResponse(
                t.Id, t.DayOfWeekId, t.DayOfWeek.Name,
                t.LocationId, t.Location.Code, t.PositionId, t.Position.Title,
                t.SeatNumber, t.RegularEmployeeId, t.RegularEmployee?.Name)));
        });

    [HttpPost("weeks")]
    public Task<IActionResult> CreateWeek([FromQuery] int adminId, CreateWeekRequest request) =>
        Run(adminId, async () =>
        {
            var week = await admin.CreateWeekFromTemplateAsync(request.MondayDate);
            var slots = (await admin.GetScheduleForWeekAsync(week.MondayDate)).Count;
            return Ok(new CreatedWeekResponse(week.Id, week.MondayDate, slots));
        });

    [HttpGet("weeks/{mondayDate}/schedule")]
    public Task<IActionResult> GetSchedule(DateOnly mondayDate, [FromQuery] int adminId) =>
        Run(adminId, async () => Ok(await admin.GetScheduleForWeekAsync(mondayDate)));

    [HttpGet("slots/{datedSlotId:int}/replacements")]
    public Task<IActionResult> GetReplacements(int datedSlotId, [FromQuery] int adminId) =>
        Run(adminId, async () =>
        {
            var options = await admin.GetReplacementOptionsAsync(datedSlotId);
            if (options is null)
                return NotFound($"No dated slot with id {datedSlotId}.");
            return Ok(options);
        });

    [HttpPost("weeks/{mondayDate}/publish")]
    public Task<IActionResult> Publish(DateOnly mondayDate, [FromQuery] int adminId, List<AbsenceFill> fills) =>
        Run(adminId, async () =>
        {
            var published = await admin.PublishWeekAsync(mondayDate, adminId, fills);
            return Ok(new PublishedWeekResponse(published.Id, published.WeekId, published.PublishedAt, published.Kind));
        });
    private async Task<IActionResult> Run(int adminId, Func<Task<IActionResult>> action)
    {
        if (!await sessions.IsAdminAsync(adminId))
            return StatusCode(StatusCodes.Status403Forbidden, $"Employee {adminId} is not an admin.");

        try
        {
            return await action();
        }
        catch (ArgumentException ex)
        {
            return BadRequest(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(ex.Message);
        }
    }
}
