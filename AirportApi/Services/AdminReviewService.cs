using AirportApi.Data;
using AirportApi.Dtos;
using Microsoft.EntityFrameworkCore;

namespace AirportApi.Services;

public class AdminReviewService(AirportContext db)
{
    public async Task<List<PendingCertificationResponse>> GetPendingCertificationsAsync()
    {
        var pending = await db.EmployeeCertifications
            .AsNoTracking()
            .Include(ec => ec.Employee)
            .Include(ec => ec.Certification)
            .Where(ec => ec.Status == CertificationStatus.Pending)
            .OrderBy(ec => ec.Id)
            .ToListAsync();

        return pending.Select(ec => new PendingCertificationResponse(
            ec.Id, ec.EmployeeId, ec.Employee.Name, ec.Certification.Name,
            ec.IssueDate, ec.DocumentReference,
            ec.Certification.ValidForMonths is int months ? ec.IssueDate.AddMonths(months) : null)).ToList();
    }

    public async Task<EmployeeCertificationResponse> ReviewCertificationAsync(int id, int adminId, bool approve)
    {
        var record = await db.EmployeeCertifications
            .Include(ec => ec.Certification)
            .FirstOrDefaultAsync(ec => ec.Id == id)
            ?? throw new KeyNotFoundException($"No certification with id {id}.");

        if (record.Status != CertificationStatus.Pending)
            throw new InvalidOperationException($"Certification {id} is already {record.Status}.");

        record.Status = approve ? CertificationStatus.Approved : CertificationStatus.Rejected;
        record.AdminId = adminId;
        record.ReviewDate = DateOnly.FromDateTime(DateTime.Today);
        await db.SaveChangesAsync();

        await db.Entry(record).ReloadAsync();

        return new EmployeeCertificationResponse(
            record.Id, record.CertificationId, record.Certification.Name,
            record.IssueDate, record.Status, record.ExpirationDate);
    }

    public async Task<List<WeekRequestSummaryResponse>> GetPendingWeekRequestsAsync() =>
        await db.WeekRequests
            .AsNoTracking()
            .Where(r => r.Status == WeekRequestStatus.Pending)
            .OrderBy(r => r.RequestDate)
            .Select(r => new WeekRequestSummaryResponse(
                r.Id, r.EmployeeId, r.Employee.Name, r.RequestDate,
                r.Choices.Select(c => c.DayOfWeekId).Distinct().Count()))
            .ToListAsync();

    public async Task<List<ChoiceReview>> GetChoicesAsync(int requestId)
    {
        var request = await db.WeekRequests
            .AsNoTracking()
            .Include(r => r.Choices).ThenInclude(c => c.DayOfWeek)
            .Include(r => r.Choices).ThenInclude(c => c.Location)
            .Include(r => r.Choices).ThenInclude(c => c.Position)
            .FirstOrDefaultAsync(r => r.Id == requestId)
            ?? throw new KeyNotFoundException($"No week request with id {requestId}.");

        var slots = await db.Templates
            .AsNoTracking()
            .Include(t => t.RegularEmployee)
            .ToListAsync();

        var result = new List<ChoiceReview>();
        foreach (var c in request.Choices.OrderBy(c => c.DayOfWeekId).ThenBy(c => c.Rank))
        {
            var options = slots
                .Where(t => t.DayOfWeekId == c.DayOfWeekId && t.LocationId == c.LocationId && t.PositionId == c.PositionId)
                .OrderBy(t => t.SeatNumber)
                .Select(t => new SlotOption(t.Id, t.SeatNumber, t.RegularEmployee?.Name))
                .ToList();

            result.Add(new ChoiceReview(
                c.Id, c.DayOfWeek.Name, c.Rank, c.Location.Code, c.Position.Title,
                await IsQualifiedAsync(request.EmployeeId, c.PositionId),
                c.TemplateSlotId, options));
        }
        return result;
    }

    public async Task<List<ChoiceReview>> MatchChoiceAsync(int requestId, int adminId, MatchChoiceRequest input)
    {
        var choice = await db.Choices
            .Include(c => c.Request)
            .Include(c => c.Position)
            .FirstOrDefaultAsync(c => c.Id == input.ChoiceId && c.RequestId == requestId)
            ?? throw new KeyNotFoundException($"Choice {input.ChoiceId} is not part of week request {requestId}.");

        var slot = await db.Templates.FindAsync(input.TemplateId)
            ?? throw new KeyNotFoundException($"No template slot with id {input.TemplateId}.");

        if (slot.DayOfWeekId != choice.DayOfWeekId || slot.LocationId != choice.LocationId || slot.PositionId != choice.PositionId)
            throw new ArgumentException("The template slot does not match the day, location and position of the choice.");

        var employeeId = choice.Request.EmployeeId;
        if (slot.RegularEmployeeId is not null && slot.RegularEmployeeId != employeeId)
            throw new InvalidOperationException("This template slot already has a regular employee.");

        if (!await IsQualifiedAsync(employeeId, choice.PositionId))
        {
            var missing = await GetMissingCertificationsAsync(employeeId, choice.PositionId);
            throw new InvalidOperationException(
                $"C4: not qualified for {choice.Position.Title}. Missing or expired: {string.Join(", ", missing)}.");
        }

        slot.RegularEmployeeId = employeeId;
        choice.TemplateSlotId = slot.Id;
        choice.AdminId = adminId;
        choice.MatchedDate = DateOnly.FromDateTime(DateTime.Today);
        choice.Request.LastMatchedDate = DateTime.Now;
        await db.SaveChangesAsync();

        return await GetChoicesAsync(requestId);
    }

    public async Task<List<WeekRequestSummaryResponse>> FinishReviewAsync(int requestId)
    {
        var request = await db.WeekRequests
            .Include(r => r.Choices)
            .FirstOrDefaultAsync(r => r.Id == requestId)
            ?? throw new KeyNotFoundException($"No week request with id {requestId}.");

        request.Status = request.Choices.Any(c => c.TemplateSlotId != null) ? WeekRequestStatus.Matched : "reviewed";
        await db.SaveChangesAsync();

        return await GetPendingWeekRequestsAsync();
    }

    public async Task<List<AdminCommentResponse>> GetCommentsAsync()
    {
        var messages = await db.Messages
            .AsNoTracking()
            .Where(m => !m.IsSeen)
            .Select(m => new AdminCommentResponse("message", m.Id, m.Employee.Name, m.Body, m.SentAt))
            .ToListAsync();

        var rejections = await db.WeekResponses
            .AsNoTracking()
            .Include(r => r.Employee)
            .Where(r => r.Response == "declined" && !r.IsSeen)
            .ToListAsync();

        return messages
            .Concat(rejections.Select(r => new AdminCommentResponse(
                "week_rejection", r.Id, r.Employee.Name, r.Comments ?? "", r.ResponseDate.ToDateTime(TimeOnly.MinValue))))
            .OrderBy(c => c.SentAt)
            .ToList();
    }

    public async Task<List<AdminCommentResponse>> MarkCommentReviewedAsync(string kind, int id, int adminId)
    {
        if (kind == "message")
        {
            var message = await db.Messages.FindAsync(id)
                ?? throw new KeyNotFoundException($"No message with id {id}.");
            message.IsSeen = true;
            message.SeenByAdminId = adminId;
            message.SeenAt = DateTime.Now;
        }
        else if (kind == "week_rejection")
        {
            var response = await db.WeekResponses.FindAsync(id)
                ?? throw new KeyNotFoundException($"No week rejection with id {id}.");
            response.IsSeen = true;
        }
        else
        {
            throw new ArgumentException("Kind must be message or week_rejection.");
        }

        await db.SaveChangesAsync();
        return await GetCommentsAsync();
    }

    private Task<bool> IsQualifiedAsync(int employeeId, int positionId) =>
        db.Database
            .SqlQuery<bool>($"""
                SELECT airport.is_qualified({employeeId}, {positionId}, current_date) AS "Value"
                """)
            .SingleAsync();

    private Task<List<string>> GetMissingCertificationsAsync(int employeeId, int positionId) =>
        db.Database
            .SqlQuery<string>($"""
                SELECT c.name AS "Value"
                FROM airport.position_certification pc
                JOIN airport.certification c ON c.id = pc.certification_id
                WHERE pc.position_id = {positionId}
                  AND NOT EXISTS (
                      SELECT 1
                      FROM airport.employee_certification ec
                      WHERE ec.employee_id = {employeeId}
                        AND ec.certification_id = pc.certification_id
                        AND ec.status = 'approved'
                        AND ec.issue_date <= current_date
                        AND ec.expiration_date >= current_date)
                """)
            .ToListAsync();
}
