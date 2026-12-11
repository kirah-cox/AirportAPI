namespace AirportApi.Dtos;

public record TemplateSlotResponse(
    int TemplateId, int DayOfWeekId, string DayName,
    int LocationId, string LocationCode, int PositionId, string PositionTitle,
    int SeatNumber, int? RegularEmployeeId, string? RegularEmployeeName);

public record SetRegularRequest(int? EmployeeId);
public record CreateWeekRequest(DateOnly MondayDate);

public record CreatedWeekResponse(int Id, DateOnly MondayDate, int Slots, int Unfilled);
public record WeekSummaryResponse(
    int Id, DateOnly MondayDate, string Status, DateTime? LastPublishedAt, int UnpublishedChanges);
public record PublicationResponse(int Id, string Kind, DateTime PublishedAt, string AdminName, int Changes);

public record WeekSlotResponse(
    int DatedSlotId, DateOnly WorkDate, int DayOfWeekId, string DayOfWeek,
    int LocationId, string LocationCode, int PositionId, string PositionTitle, int SeatNumber,
    int? EmployeeId, string? EmployeeName,
    string Source, int? ReplacedEmployeeId, string? ReplacedEmployeeName,
    bool Unfilled, bool EmployeeAbsent, bool Unpublished);

public record AdminWeekScheduleResponse(
    int WeekId, DateOnly MondayDate, string Status,
    DateTime? FirstPublishedAt, DateTime? LastPublishedAt,
    int UnpublishedChanges, int Unfilled, int Absent,
    List<PublicationResponse> Publications, List<WeekSlotResponse> Slots);

public record OverrideRequest(int? EmployeeId);

public record PublishResultResponse(int Id, int WeekId, string Kind, DateTime PublishedAt, int ChangesPublished);