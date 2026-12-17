using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RedditClone.API.Data;

namespace RedditClone.API.Controllers;

public sealed class UsersController(AppDbContext db) : ApiControllerBase
{
    [HttpGet("{id:int}")]
    public IActionResult Get(int id)
    {
        var profile = db.Users.Where(u => u.Id == id).Select(u => new
        {
            u.Id, u.Username, u.AvatarUrl, u.Bio, u.CreatedAt,
            postCount = u.Posts.Count,
            commentCount = u.Comments.Count(c => !c.IsDeleted),
            score = u.Posts.Sum(p => p.Score) + u.Comments.Where(c => !c.IsDeleted).Sum(c => c.Score),
            isMe = u.Id == Viewer
        }).SingleOrDefault();
        return profile is null ? NotFound("Пользователь не найден.") : Ok(profile);
    }

    [HttpGet("{id:int}/comments")]
    public IActionResult Comments(int id)
    {
        if (!db.Users.Any(u => u.Id == id)) return NotFound("Пользователь не найден.");
        return Ok(db.Comments.Where(c => c.AuthorId == id && !c.IsDeleted)
            .OrderByDescending(c => c.CreatedAt).ThenByDescending(c => c.Id)
            .Select(c => new
            {
                c.Id, c.Content, c.ImageUrls, c.CreatedAt, c.Score, c.PostId, postTitle = c.Post.Title,
                communityTitle = c.Post.Community.Title, communityId = c.Post.CommunityId
            }).ToList());
    }

    [Authorize, HttpPut("me"), RequestSizeLimit(8_000_000)]
    public IActionResult Update(ProfileRequest request)
    {
        var bio = Optional(request.Bio);
        if (bio?.Length > 500) return BadRequest("В описании профиля должно быть не более 500 символов.");
        using var tx = db.Database.BeginTransaction();
        var user = db.Users.Single(u => u.Id == Viewer);
        if (!Media.TrySetImage(db, user.AvatarUrl, request.AvatarUrl, out var avatar, out var error))
            return BadRequest(error);
        user.AvatarUrl = avatar;
        user.Bio = bio;
        db.SaveChanges();
        tx.Commit();
        return Get(Viewer);
    }
}

public record ProfileRequest(string? Bio, string? AvatarUrl);
