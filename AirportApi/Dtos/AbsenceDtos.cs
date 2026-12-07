namespace AirportApi.Dtos;

public record AbsenceRequest(DateOnly StartDate, DateOnly EndDate, string? Reason);

public record AbsenceResponse(int Id, DateOnly StartDate, DateOnly EndDate, string? Reason);
