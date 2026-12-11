using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RedditClone.API.Data;
using RedditClone.API.Models;
using System.Security.Claims;

namespace RedditClone.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CommentsController : ControllerBase
{
    private readonly AppDbContext _db;

    public CommentsController(AppDbContext db)
    {
        _db = db;
    }

    private int? GetCurrentUserId()
    {
        var value = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return value is null ? null : int.Parse(value);
    }

    [HttpGet("post/{postId:int}")]
    public IActionResult GetByPost(int postId)
    {
        var comments = _db.Comments
            .Include(c => c.Author)
            .Include(c => c.Replies)
                .ThenInclude(r => r.Author)
            .Where(c => c.PostId == postId && c.ParentCommentId == null)
            .OrderBy(c => c.CreatedAt)
            .ToList();

        return Ok(comments);
    }

    [HttpGet("{id:int}")]
    public IActionResult GetById(int id)
    {
        var comment = _db.Comments
            .Include(c => c.Author)
            .Include(c => c.Replies)
                .ThenInclude(r => r.Author)
            .FirstOrDefault(c => c.Id == id);

        if (comment is null)
            return NotFound();

        return Ok(comment);
    }

    [HttpPost]
    [Authorize]
    public IActionResult Create([FromBody] CreateCommentRequest request)
    {
        var userId = GetCurrentUserId();
        if (userId is null)
            return Unauthorized();

        var post = _db.Posts.FirstOrDefault(p => p.Id == request.PostId);
        if (post is null)
            return BadRequest("Публикация не найдена.");

        if (request.ParentCommentId.HasValue && !_db.Comments.Any(c => c.Id == request.ParentCommentId.Value && c.PostId == request.PostId))
            return BadRequest("Ответ можно добавить только к комментарию этой публикации.");

        var comment = new Comment
        {
            Content = request.Content,
            AuthorId = userId.Value,
            PostId = request.PostId,
            ParentCommentId = request.ParentCommentId,
            Score = 0
        };

        _db.Comments.Add(comment);
        _db.SaveChanges();

        var result = _db.Comments
            .Include(c => c.Author)
            .FirstOrDefault(c => c.Id == comment.Id);

        return Ok(result);
    }

    [HttpPut("{id:int}")]
    [Authorize]
    public IActionResult Update(int id, [FromBody] CreateCommentRequest request)
    {
        var userId = GetCurrentUserId();
        if (userId is null)
            return Unauthorized();

        var comment = _db.Comments.FirstOrDefault(c => c.Id == id);
        if (comment is null)
            return NotFound();

        if (comment.AuthorId != userId.Value)
            return Forbid("Вы можете редактировать только свои комментарии.");

        comment.Content = request.Content;
        _db.SaveChanges();

        return Ok(comment);
    }

    [HttpDelete("{id:int}")]
    [Authorize]
    public IActionResult Delete(int id)
    {
        var userId = GetCurrentUserId();
        if (userId is null)
            return Unauthorized();

        var comment = _db.Comments.FirstOrDefault(c => c.Id == id);
        if (comment is null)
            return NotFound();

        var isCommunityModerator = _db.Posts
            .Where(p => p.Id == comment.PostId)
            .Join(_db.Communities, p => p.CommunityId, c => c.Id, (p, c) => c.OwnerId)
            .Any(ownerId => ownerId == userId.Value);
        if (comment.AuthorId != userId.Value && !isCommunityModerator)
            return Forbid("Вы можете удалять только свои комментарии.");

        _db.Comments.Remove(comment);
        _db.SaveChanges();

        return Ok(new { message = "Комментарий удален" });
    }
}

public class CreateCommentRequest
{
    public string Content { get; set; } = string.Empty;
    public int PostId { get; set; }
    public int? ParentCommentId { get; set; }
}
