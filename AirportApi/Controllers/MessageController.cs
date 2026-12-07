using AirportApi.Dtos;
using AirportApi.Services;
using Microsoft.AspNetCore.Mvc;

namespace AirportApi.Controllers;

[ApiController]
[Route("api/employees/{employeeId:int}/messages")]
public class MessageController(MessageService messages) : ControllerBase
{
    private const int MaxLength = 1000;

    [HttpGet]
    public async Task<ActionResult<List<MessageResponse>>> Get(int employeeId) =>
        await messages.GetForEmployeeAsync(employeeId);

    [HttpPost]
    public async Task<ActionResult<MessageResponse>> Send(int employeeId, MessageRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Body))
            return BadRequest("The message can't be empty.");
        if (request.Body.Length > MaxLength)
            return BadRequest($"The message must be {MaxLength} characters or fewer.");

        var created = await messages.SendAsync(employeeId, request.Body);
        if (created is null)
            return NotFound($"No employee with id {employeeId}.");

        return CreatedAtAction(nameof(Get), new { employeeId }, created);
    }
}
