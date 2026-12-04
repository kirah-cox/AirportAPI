using Microsoft.EntityFrameworkCore.Metadata;

namespace AirportApi;

public static class CertificationStatus
{
    public const string Pending = "pending";
    public const string Approved = "approved";
    public const string Rejected = "rejected";
}

public static class WeekRequestStatus
{
    public const string Pending = "pending"; 
    public const string Matched = "matched";
}