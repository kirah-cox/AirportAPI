namespace AirportApi.Dtos;

public record ShiftResponse(
    int DatedSlotId, DateOnly WorkDate, string DayOfWeek,
    string LocationCode, string LocationType,
    string PositionTitle, int SeatNumber, bool Changed 
);

public record WeekScheduleResponse(
    int EmployeeId, DateOnly MondayDate, int PublishedId, DateTime PublishedAt,
    string? Response, string? Comments, List<ShiftResponse> Shifts
);

public record ScheduleChangeResponse(
    string ChangeType, DateTime PublishedAt, int PublishedId, ShiftResponse Shift
);
public record PublishedWeekSummary(DateOnly MondayDate, DateTime LastPublishedAt, bool Upcoming, string? Response);

public record WeekReplyRequest(string Response, string? Comments);

public record WeekReplyResponse(
    int Id, int PublishedId, string Response, string? Comments, DateOnly ResponseDate
);