using Microsoft.EntityFrameworkCore.Metadata;

namespace AirportApi;

public static class CertificationStatus
{
    public const string Pending = "pending";
    public const string Approved = "approved";
    public const string Rejected = "rejected";
}

public static class PublishedKind
{
    // TODO: confirm this matches what published.kind expects in the database.
    public const string Initial = "initial";
}

public static class WeekRequestStatus
{
    public const string Pending = "pending"; 
    public const string Matched = "matched";
}

public static class WeekResponseStatus
{
    public const string Accepted = "accepted";
    public const string Rejected = "rejected";
}

public static class ScheduleChangeType
{
    public const string Added = "added";
    public const string Removed = "removed";
}