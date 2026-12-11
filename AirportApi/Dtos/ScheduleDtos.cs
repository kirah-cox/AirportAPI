namespace AirportApi.Dtos;
public record AbsenceFill(DateOnly WorkDate, int ReplacedEmployeeId, int NewEmployeeId);

public record EmployeeOption(int Id, string Name);