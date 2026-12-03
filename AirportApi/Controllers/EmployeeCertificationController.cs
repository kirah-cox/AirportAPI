using AirportApi.Dtos;
using AirportApi.Models;
using AirportApi.Services;
using Microsoft.AspNetCore.Mvc;

namespace AirportApi.Controllers;

[ApiController]
[Route("api/employees/{employeeId:int}/certifications")]

public class EmployeeCertificationController(CertificationService certification): ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<EmployeeCertificationResponse>>> Get(int employeeId) =>
           await certification.GetForEmployeeAsync(employeeId); 

   
}