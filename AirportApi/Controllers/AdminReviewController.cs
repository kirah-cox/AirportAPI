using AirportApi.Dtos;
using AirportApi.Services;
using Microsoft.AspNetCore.Mvc;

namespace AirportApi.Controllers;

// Every call sends ?adminId=<id of the admin picked in the role selector>
[ApiController]
[Route("api/admin/review")]
public class AdminReviewController(AdminReviewService review, SessionService sessions) : ControllerBase
{
    [HttpGet("certifications")]
    public Task<IActionResult> GetCertifications([FromQuery] int adminId) =>
        Run(adminId, async () => Ok(await review.GetPendingCertificationsAsync()));

    [HttpPost("certifications/{id:int}/approve")]
    public Task<IActionResult> Approve(int id, [FromQuery] int adminId) =>
        Run(adminId, async () => Ok(await review.ReviewCertificationAsync(id, adminId, true)));

    [HttpPost("certifications/{id:int}/reject")]
    public Task<IActionResult> Reject(int id, [FromQuery] int adminId) =>
        Run(adminId, async () => Ok(await review.ReviewCertificationAsync(id, adminId, false)));

    [HttpGet("week-requests")]
    public Task<IActionResult> GetWeekRequests([FromQuery] int adminId) =>
        Run(adminId, async () => Ok(await review.GetPendingWeekRequestsAsync()));

    [HttpGet("week-requests/{id:int}")]
    public Task<IActionResult> GetChoices(int id, [FromQuery] int adminId) =>
        Run(adminId, async () => Ok(await review.GetChoicesAsync(id)));

    [HttpPost("week-requests/{id:int}/match")]
    public Task<IActionResult> Match(int id, [FromQuery] int adminId, MatchChoiceRequest input) =>
        Run(adminId, async () => Ok(await review.MatchChoiceAsync(id, adminId, input)));

    [HttpPost("week-requests/{id:int}/finish")]
    public Task<IActionResult> Finish(int id, [FromQuery] int adminId) =>
        Run(adminId, async () => Ok(await review.FinishReviewAsync(id)));

    [HttpGet("comments")]
    public Task<IActionResult> GetComments([FromQuery] int adminId) =>
        Run(adminId, async () => Ok(await review.GetCommentsAsync()));

    [HttpPost("comments/{kind}/{id:int}/reviewed")]
    public Task<IActionResult> MarkReviewed(string kind, int id, [FromQuery] int adminId) =>
        Run(adminId, async () => Ok(await review.MarkCommentReviewedAsync(kind, id, adminId)));

    // P2: 403 for non-admins; P3: 404 missing, 400 bad input, 409 rule broken
    private async Task<IActionResult> Run(int adminId, Func<Task<IActionResult>> action)
    {
        if (!await sessions.IsAdminAsync(adminId))
            return StatusCode(StatusCodes.Status403Forbidden, $"Employee {adminId} is not an admin.");

        try
        {
            return await action();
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
    }
}