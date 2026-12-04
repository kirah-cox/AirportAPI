using AirportApi.Dtos;
using AirportApi.Services;
using Microsoft.AspNetCore.Mvc;

namespace AirportApi.Controllers;

[ApiController]
[Route("api/certifications")]
public class CertificationController(CertificationService certifications) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<CertificationTypeResponse>>> GetTypes()
    {
        var types = await certifications.GetTypesAsync();
        return Ok(types);
    }
}
