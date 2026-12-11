namespace AirportApi;

public static class CertificationStatus
{
    public const string Pending = "pending";
    public const string Approved = "approved";
    public const string Rejected = "rejected";
}

public static class PublishedKind
{
    public const string Initial = "initial";
    public const string Update = "update";
}

public static class WeekRequestStatus
{
    public const string Pending = "pending";
    public const string Matched = "matched";
}

public static class WeekResponseStatus
{
    public const string Accepted = "accepted";
    public const string Rejected = "declined";
}

public static class ScheduleChangeType
{
    public const string Added = "added";
    public const string Removed = "removed";
}
public static class AssignmentSource
{
    public const string Template = "template";
    public const string Override = "override";
}

public static class WeekStatus
{
    public const string Unpublished = "unpublished";
    public const string Published = "published";
}