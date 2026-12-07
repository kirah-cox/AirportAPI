namespace AirportApi.Dtos;

public record TemplateSlotResponse(
    int TemplateId, int DayOfWeekId, string DayName,
    int LocationId, string LocationCode, int PositionId, string PositionTitle,
    int SeatNumber, int? RegularEmployeeId, string? RegularEmployeeName);

public record CreateWeekRequest(DateOnly MondayDate);

public record CreatedWeekResponse(int Id, DateOnly MondayDate, int Slots);

public record PublishedWeekResponse(int Id, int WeekId, DateTime PublishedAt, string Kind);
