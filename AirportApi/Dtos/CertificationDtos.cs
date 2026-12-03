namespace AirportApi.Dtos;

public record CertificationTypeResponse(int Id, string Name);

public record EmployeeCertificationResponse(
    int Id, int CertificationId, string CertificationName, DateOnly IssueDate, string Status, DateOnly? ExpirationDate);

