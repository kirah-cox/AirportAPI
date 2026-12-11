using AirportApi.Dtos;
using AirportApi.Services;
using Microsoft.AspNetCore.Mvc;

namespace AirportApi.Controllers;

[ApiController]
[Route("api/lookups")]
public class LookoupsController(LookupService lookups) : ControllerBase
{
    [HttpGet("locations")]
    public async Task<ActionResult<List<LocationOption>>> GetLocations() =>
        await lookups.GetLocationsAsync();

    [HttpGet("positions")]
    public async Task<ActionResult<List<PositionOption>>> GetPositions() =>
        await lookups.GetPositionsAsync();
        
    [HttpGet("days")]
    public async Task<ActionResult<List<DayOption>>> GetDays() =>
        await lookups.GetDaysAsync();

    [HttpGet("eligible-positions/{employeeId:int}")]
    public async Task<ActionResult<List<PositionOption>>> GetEligiblePositions(int employeeId) =>
        await lookups.GetEligiblePositionsAsync(employeeId);
    
    [HttpGet("seats")]
    public async Task<ActionResult<List<SeatAvailability>>> GetSeats() =>
        await lookups.GetSeatsAsync();

    [HttpGet("qualified-employees")]
    public async Task<ActionResult<List<EmployeeOption>>> GetQualifiedEmployees(
        [FromQuery] int positionId, [FromQuery] DateOnly? date) =>
        await lookups.GetQualifiedEmployeesAsync(positionId, date ?? DateOnly.FromDateTime(DateTime.Today));
        
    
}