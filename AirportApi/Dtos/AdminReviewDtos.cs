namespace AirportApi.Dtos;

public record PersonOption(int Id, string Name, string Role);

public record PendingCertificationResponse(
    int Id, int EmployeeId, string EmployeeName, string CertificationName,
    DateOnly IssueDate, string DocumentReference, DateOnly? ExpirationIfApproved);

public record WeekRequestSummaryResponse(
    int Id, int EmployeeId, string EmployeeName, DateTime RequestDate, int DaysSubmitted);

public record SlotOption(int TemplateId, int SeatNumber, string? RegularEmployeeName);

public record ChoiceReview(
    int ChoiceId, string DayName, int Rank, string LocationCode, string PositionTitle,
    bool Qualified, int? MatchedTemplateId, List<SlotOption> Slots);

public record MatchChoiceRequest(int ChoiceId, int TemplateId);
public record AdminCommentResponse(string Kind, int Id, string EmployeeName, string Text, DateTime SentAt);
