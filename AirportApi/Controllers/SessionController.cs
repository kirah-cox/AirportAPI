using AirportApi.Dtos;
using AirportApi.Services;
using Microsoft.AspNetCore.Mvc;

namespace AirportApi.Controllers;

[ApiController]
[Route("api/session")]
public class SessionController(SessionService sessions) : ControllerBase
{
    [HttpGet("roles")]
    public ActionResult<string[]> GetRoles() => SessionService.Roles;

    [HttpGet("people")]
    public async Task<ActionResult<List<PersonOption>>> GetPeople([FromQuery] string? role)
    {
        if (role is not null && !SessionService.Roles.Contains(role))
            return BadRequest("Role must be admin or employee.");

        return await sessions.GetPeopleAsync(role);
    }
}
