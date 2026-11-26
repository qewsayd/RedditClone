using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RedditClone.API.Data;
using RedditClone.API.Models;
using System.Security.Claims;

namespace RedditClone.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class VotesController : ControllerBase
{
    private readonly AppDbContext _db;

    public VotesController(AppDbContext db)
    {
        _db = db;
    }

    private int? GetCurrentUserId()
    {
        var value = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return value is null ? null : int.Parse(value);
    }

    [HttpPost("post/{postId:int}")]
    [Authorize]
    public IActionResult VotePost(int postId, [FromBody] VoteRequest request)
    {
        var userId = GetCurrentUserId();
        if (userId is null)
            return Unauthorized();

        var post = _db.Posts.FirstOrDefault(p => p.Id == postId);
        if (post is null)
            return NotFound("Публикация не найдена.");

        var existingVote = _db.Votes.FirstOrDefault(v => v.UserId == userId.Value && v.PostId == postId);

        if (existingVote is not null)
        {
            if (existingVote.Value == request.Value)
            {
                // Удаляем голос если нажали ту же кнопку
                _db.Votes.Remove(existingVote);
                post.Score -= request.Value;
            }
            else
            {
                // Меняем голос (например, с upvote на downvote)
                int oldValue = existingVote.Value;
                existingVote.Value = request.Value;
                post.Score -= oldValue;
                post.Score += request.Value;
            }
        }
        else
        {
            var vote = new Vote
            {
                UserId = userId.Value,
                Value = request.Value,
                PostId = postId
            };
            _db.Votes.Add(vote);
            post.Score += request.Value;
        }

        _db.SaveChanges();

        var userVote = _db.Votes.FirstOrDefault(v => v.UserId == userId.Value && v.PostId == postId);

        return Ok(new VoteResponse
        {
            Score = post.Score,
            UserVote = userVote?.Value ?? 0
        });
    }

    [HttpPost("comment/{commentId:int}")]
    [Authorize]
    public IActionResult VoteComment(int commentId, [FromBody] VoteRequest request)
    {
        var userId = GetCurrentUserId();
        if (userId is null)
            return Unauthorized();

        var comment = _db.Comments.FirstOrDefault(c => c.Id == commentId);
        if (comment is null)
            return NotFound("Комментарий не найден.");

        var existingVote = _db.Votes.FirstOrDefault(v => v.UserId == userId.Value && v.CommentId == commentId);

        if (existingVote is not null)
        {
            if (existingVote.Value == request.Value)
            {
                _db.Votes.Remove(existingVote);
                comment.Score -= request.Value;
            }
            else
            {
                int oldValue = existingVote.Value;
                existingVote.Value = request.Value;
                comment.Score -= oldValue;
                comment.Score += request.Value;
            }
        }
        else
        {
            var vote = new Vote
            {
                UserId = userId.Value,
                Value = request.Value,
                CommentId = commentId
            };
            _db.Votes.Add(vote);
            comment.Score += request.Value;
        }

        _db.SaveChanges();

        var userVote = _db.Votes.FirstOrDefault(v => v.UserId == userId.Value && v.CommentId == commentId);

        return Ok(new VoteResponse
        {
            Score = comment.Score,
            UserVote = userVote?.Value ?? 0
        });
    }

    [HttpGet("post/{postId:int}/user")]
    [Authorize]
    public IActionResult GetUserVoteForPost(int postId)
    {
        var userId = GetCurrentUserId();
        if (userId is null)
            return Unauthorized();

        var vote = _db.Votes.FirstOrDefault(v => v.UserId == userId.Value && v.PostId == postId);
        return Ok(new { userVote = vote?.Value ?? 0 });
    }

    [HttpGet("comment/{commentId:int}/user")]
    [Authorize]
    public IActionResult GetUserVoteForComment(int commentId)
    {
        var userId = GetCurrentUserId();
        if (userId is null)
            return Unauthorized();

        var vote = _db.Votes.FirstOrDefault(v => v.UserId == userId.Value && v.CommentId == commentId);
        return Ok(new { userVote = vote?.Value ?? 0 });
    }
}

public class VoteRequest
{
    public int Value { get; set; } // 1 = upvote, -1 = downvote
}

public class VoteResponse
{
    public int Score { get; set; }
    public int UserVote { get; set; } // 1, -1 или 0
}
