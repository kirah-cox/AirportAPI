namespace AirportApi.Dtos;

public record CertificationTypeResponse(int Id, string Name);

public record EmployeeCertificationResponse(
    int Id, int CertificationId, string CertificationName, DateOnly IssueDate, string Status, DateOnly? ExpirationDate);

public class CertificationSubmission
{
    public int CertificationId {get;set;}
    public DateOnly IssueDate {get; set;}
    public IFormFile? File {get; set;}
    public string? DocumentPath {get; set;}
};
