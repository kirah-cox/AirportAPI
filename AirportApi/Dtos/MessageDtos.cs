namespace AirportApi.Dtos;

public record MessageRequest(string Body);

public record MessageResponse(int Id, string Body, DateTime SentAt, bool IsSeen);
