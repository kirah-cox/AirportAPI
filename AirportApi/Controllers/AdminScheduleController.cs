using AirportApi.Dtos;
using AirportApi.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.EntityFrameworkCore;

namespace AirportApi.Controllers;

[ApiController]
[Route("api/admin")]
public class AdminScheduleController(AdminService admin, SessionService sessions) : ControllerBase
{

    [HttpGet("template")]
    public Task<IActionResult> GetTemplate([FromQuery] int? adminId) =>
        Run(adminId, async _ => Ok(await admin.GetTemplateAsync()));

    [HttpPut("template/{templateId:int}/regular")]
    public Task<IActionResult> SetRegular(int templateId, [FromQuery] int? adminId, SetRegularRequest request) =>
        Run(adminId, async _ => Ok(await admin.SetRegularAsync(templateId, request.EmployeeId)));

    [HttpGet("weeks")]
    public Task<IActionResult> GetWeeks([FromQuery] int? adminId) =>
        Run(adminId, async _ => Ok(await admin.GetWeeksAsync()));

    [HttpPost("weeks")]
    public Task<IActionResult> CreateWeek([FromQuery] int? adminId, CreateWeekRequest request) =>
        Run(adminId, async id => Ok(await admin.CreateWeekFromTemplateAsync(request.MondayDate, id)));

    [HttpGet("weeks/{mondayDate}/schedule")]
    public Task<IActionResult> GetSchedule(DateOnly mondayDate, [FromQuery] int? adminId, [FromQuery] int? publishedId) =>
        Run(adminId, async _ => Ok(await admin.GetScheduleForWeekAsync(mondayDate, publishedId)));

    [HttpGet("weeks/{mondayDate}/publications")]
    public Task<IActionResult> GetPublications(DateOnly mondayDate, [FromQuery] int? adminId) =>
        Run(adminId, async _ => Ok(await admin.GetPublicationsAsync(mondayDate)));

    [HttpGet("slots/{datedSlotId:int}/replacements")]
    public Task<IActionResult> GetReplacements(int datedSlotId, [FromQuery] int? adminId) =>
        Run(adminId, async _ => Ok(await admin.GetReplacementOptionsAsync(datedSlotId)));

    [HttpPut("slots/{datedSlotId:int}/assignment")]
    public Task<IActionResult> Override(int datedSlotId, [FromQuery] int? adminId, OverrideRequest request) =>
        Run(adminId, async id => Ok(await admin.OverrideAsync(datedSlotId, id, request.EmployeeId)));

    [HttpPost("weeks/{mondayDate}/publish")]
    public Task<IActionResult> Publish(
        DateOnly mondayDate,
        [FromQuery] int? adminId,
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] List<AbsenceFill>? fills) =>
        Run(adminId, async id => Ok(await admin.PublishWeekAsync(mondayDate, id, fills)));

    private async Task<IActionResult> Run(int? adminId, Func<int, Task<IActionResult>> action)
    {
        var resolved = await sessions.ResolveAdminIdAsync(Request, adminId);
        if (resolved is null)
            return StatusCode(StatusCodes.Status403Forbidden,
                $"Only an admin can use this endpoint. Send {SessionService.RoleHeader}: admin and {SessionService.EmployeeIdHeader} (or ?adminId=).");

        try
        {
            return await action(resolved.Value);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(ex.Message);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(ex.Message);
        }
        catch (DbUpdateException ex)
        {
            return Conflict(ex.GetBaseException().Message);
        }
    }
}