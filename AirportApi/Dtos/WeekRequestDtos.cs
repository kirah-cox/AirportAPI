namespace AirportApi.Dtos;

public record LocationOption(int Id, string Type, string Code);
public record PositionOption(int Id, string Title);
public record DayOption(int Id, string Name);

public record ChoiceResponse(
    int Id, int DayOfWeekId, string DayName,
    int LocationId, string LocationCode,
    int PositionId, string PositionTitle, int Rank
);

public record WeekRequestResponse (
    int Id, string Status, DateTime RequestDate, List<ChoiceResponse> Choices
);

public record ChoiceInput(int DayOfWeekId, int LocationId, int PostitionId);
public record WeekRequestInput(List<ChoiceInput> Choices);