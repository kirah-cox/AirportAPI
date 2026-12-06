namespace AirportApi.Dtos;

public record ScheduleSlotResponse(
    int DatedSlotId,
    DateOnly WorkDate,
    int DayOfWeekId,
    string DayOfWeek,
    int LocationId,
    string LocationCode,
    int PositionId,
    string PositionTitle,
    int SeatNumber,
    int? RegularEmployeeId,
    string? RegularEmployeeName,
    bool RegularEmployeeAbsent);

// One replacement: on WorkDate, NewEmployeeId covers the slot ReplacedEmployeeId is absent from.
public record AbsenceFill(DateOnly WorkDate, int ReplacedEmployeeId, int NewEmployeeId);

public record PublishWeekRequest(int AdminId, List<AbsenceFill> Fills);

public record EmployeeOption(int Id, string Name);
