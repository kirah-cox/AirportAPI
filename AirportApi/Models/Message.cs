using System;
using System.Collections.Generic;

namespace AirportApi.Models;

public partial class Message
{
    public int Id { get; set; }

    public int EmployeeId { get; set; }

    public string Body { get; set; } = null!;

    public DateTime SentAt { get; set; }

    public bool IsSeen { get; set; }

    public int? SeenByAdminId { get; set; }

    public DateTime? SeenAt { get; set; }

    public virtual Employee Employee { get; set; } = null!;
}
