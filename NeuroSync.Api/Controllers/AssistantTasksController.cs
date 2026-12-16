using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using NeuroSync.Api.Data;
using NeuroSync.Core;

namespace NeuroSync.Api.Controllers;

[ApiController]
[Authorize]
[EnableRateLimiting("companion")]
[Route("api/assistant/tasks")]
public sealed class AssistantTasksController(NeuroSyncDbContext db) : ControllerBase
{
    private string? Owner => User.FindFirstValue(ClaimTypes.NameIdentifier);
    private IQueryable<AssistantTaskRecord> Owned(string owner) => db.AssistantTasks.Where(t => t.UserId == owner);

    [HttpGet]
    public async Task<IActionResult> List(CancellationToken ct)
    {
        if (!UserIdSanitizer.TryNormalize(Owner, out var owner)) return Unauthorized();
        return Ok(await Owned(owner).AsNoTracking().OrderBy(t => t.Completed)
            .ThenByDescending(t => t.CreatedAtUtc).Take(200).ToListAsync(ct));
    }

    [HttpPost]
    [RequestSizeLimit(8192)]
    public async Task<IActionResult> Add([FromBody] NewAssistantTask request, CancellationToken ct)
    {
        if (!UserIdSanitizer.TryNormalize(Owner, out var owner)) return Unauthorized();
        var title = request.Title?.Trim();
        if (string.IsNullOrWhiteSpace(title) || title.Length > 200 || request.Id == Guid.Empty)
            return BadRequest(new { error = "Task needs a title (1–200 characters) and a unique id." });
        var existing = await Owned(owner).FirstOrDefaultAsync(t => t.Id == request.Id, ct);
        if (existing != null) return Ok(existing);
        if (await Owned(owner).CountAsync(ct) >= 200)
            return Conflict(new { error = "Task limit reached. Remove a task first." });
        var now = DateTime.UtcNow;
        var row = new AssistantTaskRecord { Id = request.Id, UserId = owner, Title = title,
            CreatedAtUtc = now, UpdatedAtUtc = now };
        db.AssistantTasks.Add(row);
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateException) { return Conflict(new { error = "Task could not be saved. Refresh the list and try again." }); }
        return Ok(row);
    }

    [HttpPut("{id:guid}")]
    [RequestSizeLimit(8192)]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateAssistantTask request, CancellationToken ct)
    {
        if (!UserIdSanitizer.TryNormalize(Owner, out var owner)) return Unauthorized();
        var row = await Owned(owner).FirstOrDefaultAsync(t => t.Id == id, ct);
        if (row == null) return NotFound();
        row.Completed = request.Completed;
        row.UpdatedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return Ok(row);
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        if (!UserIdSanitizer.TryNormalize(Owner, out var owner)) return Unauthorized();
        var row = await Owned(owner).FirstOrDefaultAsync(t => t.Id == id, ct);
        if (row == null) return NotFound();
        db.AssistantTasks.Remove(row);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }
}

public sealed record NewAssistantTask(Guid Id, string? Title);
public sealed record UpdateAssistantTask(bool Completed);
