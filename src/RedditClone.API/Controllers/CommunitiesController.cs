using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RedditClone.API.Data;
using RedditClone.API.Models;
using System.Security.Claims;

namespace RedditClone.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CommunitiesController : ControllerBase
{
    private readonly AppDbContext _db;

    public CommunitiesController(AppDbContext db)
    {
        _db = db;
    }

    private int? GetCurrentUserId()
    {
        var value = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return value is null ? null : int.Parse(value);
    }

    [HttpGet]
    public IActionResult GetAll()
    {
        var communities = _db.Communities
            .Include(c => c.Owner)
            .OrderByDescending(c => c.CreatedAt)
            .ToList();
        return Ok(communities);
    }

    [HttpGet("{id:int}")]
    public IActionResult GetById(int id)
    {
        var community = _db.Communities
            .Include(c => c.Owner)
            .Include(c => c.Subscribers)
            .FirstOrDefault(c => c.Id == id);

        if (community is null)
            return NotFound();

        return Ok(community);
    }

    [HttpGet("{id:int}/posts")]
    public IActionResult GetPosts(int id)
    {
        var posts = _db.Posts
            .Include(p => p.Author)
            .Include(p => p.Community)
            .Where(p => p.CommunityId == id)
            .OrderByDescending(p => p.CreatedAt)
            .ToList();
        return Ok(posts);
    }

    [HttpPost]
    [Authorize]
    public IActionResult Create([FromBody] CreateCommunityRequest request)
    {
        var userId = GetCurrentUserId();
        if (userId is null)
            return Unauthorized();

        if (_db.Communities.Any(c => c.Name == request.Name))
            return BadRequest("Сообщество с таким именем уже существует.");

        var community = new Community
        {
            Name = request.Name,
            Title = request.Title,
            Description = request.Description,
            Rules = request.Rules,
            OwnerId = userId.Value
        };

        _db.Communities.Add(community);
        _db.SaveChanges();

        return Ok(community);
    }

    [HttpPost("{id:int}/subscribe")]
    [Authorize]
    public IActionResult Subscribe(int id)
    {
        var userId = GetCurrentUserId();
        if (userId is null)
            return Unauthorized();

        var community = _db.Communities
            .Include(c => c.Subscribers)
            .FirstOrDefault(c => c.Id == id);

        if (community is null)
            return NotFound();

        var user = _db.Users.FirstOrDefault(u => u.Id == userId.Value);
        if (user is null)
            return NotFound();

        var isSubscribed = community.Subscribers.Any(u => u.Id == userId.Value);

        if (isSubscribed)
        {
            community.Subscribers.Remove(user);
        }
        else
        {
            community.Subscribers.Add(user);
        }

        _db.SaveChanges();

        return Ok(new { subscribed = !isSubscribed });
    }
}

public class CreateCommunityRequest
{
    public string Name { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Rules { get; set; }
}
