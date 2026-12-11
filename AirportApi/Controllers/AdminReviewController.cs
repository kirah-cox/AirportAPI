using AirportApi.Dtos;
using AirportApi.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AirportApi.Controllers;

[ApiController]
[Route("api/admin/review")]
public class AdminReviewController(AdminReviewService review, SessionService sessions) : ControllerBase
{

    [HttpGet("certifications")]
    public Task<IActionResult> GetCertifications([FromQuery] int? adminId) =>
        Run(adminId, async _ => Ok(await review.GetPendingCertificationsAsync()));

    [HttpPost("certifications/{id:int}/approve")]
    public Task<IActionResult> Approve(int id, [FromQuery] int? adminId) =>
        Run(adminId, async admin => Ok(await review.ReviewCertificationAsync(id, admin, true)));

    [HttpPost("certifications/{id:int}/reject")]
    public Task<IActionResult> Reject(int id, [FromQuery] int? adminId) =>
        Run(adminId, async admin => Ok(await review.ReviewCertificationAsync(id, admin, false)));

    [HttpGet("week-requests")]
    public Task<IActionResult> GetWeekRequests([FromQuery] int? adminId) =>
        Run(adminId, async _ => Ok(await review.GetPendingWeekRequestsAsync()));

    [HttpGet("week-requests/{id:int}")]
    public Task<IActionResult> GetChoices(int id, [FromQuery] int? adminId) =>
        Run(adminId, async _ => Ok(await review.GetChoicesAsync(id)));

    [HttpPost("week-requests/{id:int}/match")]
    public Task<IActionResult> Match(int id, [FromQuery] int? adminId, MatchChoiceRequest input) =>
        Run(adminId, async admin => Ok(await review.MatchChoiceAsync(id, admin, input)));

    [HttpPost("week-requests/{id:int}/finish")]
    public Task<IActionResult> Finish(int id, [FromQuery] int? adminId) =>
        Run(adminId, async _ => Ok(await review.FinishReviewAsync(id)));

    [HttpGet("comments")]
    public Task<IActionResult> GetComments([FromQuery] int? adminId) =>
        Run(adminId, async _ => Ok(await review.GetCommentsAsync()));

    [HttpPost("comments/{kind}/{id:int}/reviewed")]
    public Task<IActionResult> MarkReviewed(string kind, int id, [FromQuery] int? adminId) =>
        Run(adminId, async admin => Ok(await review.MarkCommentReviewedAsync(kind, id, admin)));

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