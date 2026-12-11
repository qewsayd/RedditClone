using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RedditClone.API.Data;
using RedditClone.API.Models;
using System.Security.Claims;

namespace RedditClone.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class PostsController : ControllerBase
{
    private readonly AppDbContext _db;

    public PostsController(AppDbContext db)
    {
        _db = db;
    }

    private int? GetCurrentUserId()
    {
        var value = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return value is null ? null : int.Parse(value);
    }

    [HttpGet]
    public IActionResult GetAll([FromQuery] string sort = "new", [FromQuery] string? feed = null)
    {
        var userId = GetCurrentUserId();

        var query = _db.Posts
            .Include(p => p.Author)
            .Include(p => p.Community)
            .AsQueryable();

        // Фильтр по ленте подписок
        if (feed == "subscribed" && userId is not null)
        {
            var subscribedCommunityIds = _db.Communities
                .Where(c => c.Subscribers.Any(u => u.Id == userId.Value))
                .Select(c => c.Id)
                .ToList();
            query = query.Where(p => subscribedCommunityIds.Contains(p.CommunityId));
        }

        // Сортировка
        query = sort switch
        {
            "popular" => query.OrderByDescending(p => p.Score).ThenByDescending(p => p.CreatedAt),
            _ => query.OrderByDescending(p => p.CreatedAt) // "new" по умолчанию
        };

        var posts = query.ToList();
        return Ok(posts);
    }

    [HttpGet("{id:int}")]
    public IActionResult GetById(int id)
    {
        var post = _db.Posts
            .Include(p => p.Author)
            .Include(p => p.Community)
            .FirstOrDefault(p => p.Id == id);

        if (post is null)
            return NotFound();

        return Ok(post);
    }

    [HttpGet("community/{communityId:int}")]
    public IActionResult GetByCommunity(int communityId)
    {
        var posts = _db.Posts
            .Include(p => p.Author)
            .Include(p => p.Community)
            .Where(p => p.CommunityId == communityId)
            .OrderByDescending(p => p.CreatedAt)
            .ToList();
        return Ok(posts);
    }

    [HttpPost]
    [Authorize]
    public IActionResult Create([FromBody] CreatePostRequest request)
    {
        var userId = GetCurrentUserId();
        if (userId is null)
            return Unauthorized();

        var community = _db.Communities.FirstOrDefault(c => c.Id == request.CommunityId);
        if (community is null)
            return BadRequest("Сообщество не найдено.");

        var post = new Post
        {
            Title = request.Title,
            Content = request.Content,
            ImageUrl = request.ImageUrl,
            LinkUrl = request.LinkUrl,
            AuthorId = userId.Value,
            CommunityId = request.CommunityId,
            Score = 0
        };

        _db.Posts.Add(post);
        _db.SaveChanges();

        return Ok(post);
    }

    [HttpPut("{id:int}")]
    [Authorize]
    public IActionResult Update(int id, [FromBody] CreatePostRequest request)
    {
        var userId = GetCurrentUserId();
        if (userId is null)
            return Unauthorized();

        var post = _db.Posts.FirstOrDefault(p => p.Id == id);
        if (post is null)
            return NotFound();

        if (post.AuthorId != userId.Value)
            return Forbid("Вы можете редактировать только свои публикации.");

        post.Title = request.Title;
        post.Content = request.Content;
        post.ImageUrl = request.ImageUrl;
        post.LinkUrl = request.LinkUrl;

        _db.SaveChanges();

        return Ok(post);
    }

    [HttpDelete("{id:int}")]
    [Authorize]
    public IActionResult Delete(int id)
    {
        var userId = GetCurrentUserId();
        if (userId is null)
            return Unauthorized();

        var post = _db.Posts.FirstOrDefault(p => p.Id == id);
        if (post is null)
            return NotFound();

        var isCommunityModerator = _db.Communities.Any(c => c.Id == post.CommunityId && c.OwnerId == userId.Value);
        if (post.AuthorId != userId.Value && !isCommunityModerator)
            return Forbid("Вы можете удалять только свои публикации.");

        _db.Posts.Remove(post);
        _db.SaveChanges();

        return Ok(new { message = "Публикация удалена" });
    }
}

public class CreatePostRequest
{
    public string Title { get; set; } = string.Empty;
    public string? Content { get; set; }
    public string? ImageUrl { get; set; }
    public string? LinkUrl { get; set; }
    public int CommunityId { get; set; }
}
