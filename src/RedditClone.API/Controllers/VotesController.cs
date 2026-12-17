using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RedditClone.API.Data;
using RedditClone.API.Models;

namespace RedditClone.API.Controllers;

[Authorize]
public sealed class VotesController(AppDbContext db) : ApiControllerBase
{
    [HttpPost("post/{id:int}")]
    public IActionResult VotePost(int id, VoteRequest request) => VoteFor(id, request.Value, true);

    [HttpPost("comment/{id:int}")]
    public IActionResult VoteComment(int id, VoteRequest request) => VoteFor(id, request.Value, false);

    [HttpGet("post/{id:int}/user")]
    public IActionResult PostVote(int id) => Ok(new { userVote = UserVote(id, true)?.Value ?? 0 });

    [HttpGet("comment/{id:int}/user")]
    public IActionResult CommentVote(int id) => Ok(new { userVote = UserVote(id, false)?.Value ?? 0 });

    private Vote? UserVote(int id, bool isPost) => db.Votes
        .SingleOrDefault(v => v.UserId == Viewer && (isPost ? v.PostId == id : v.CommentId == id));

    private IActionResult VoteFor(int id, int value, bool isPost)
    {
        if (value is not (1 or -1)) return BadRequest("Голос должен быть равен 1 или −1.");
        // Одна транзакция не даёт двум одновременным голосам перезаписать рейтинг.
        using var tx = db.Database.BeginTransaction();
        var post = isPost ? db.Posts.Find(id) : null;
        var comment = isPost ? null : db.Comments.Find(id);
        if (post is null && (comment is null || comment.IsDeleted)) return NotFound();

        var vote = UserVote(id, isPost);
        var previous = vote?.Value ?? 0;
        var next = previous == value ? 0 : value;
        if (vote is null)
        {
            db.Votes.Add(new Vote
            {
                UserId = Viewer, Value = next,
                PostId = isPost ? id : null, CommentId = isPost ? null : id
            });
        }
        else if (next == 0)
            db.Votes.Remove(vote);
        else
            vote.Value = next;

        var score = (post?.Score ?? comment!.Score) + next - previous;
        if (post is not null) post.Score = score;
        else comment!.Score = score;
        db.SaveChanges();
        tx.Commit();
        return Ok(new { score, userVote = next });
    }
}

public record VoteRequest(int Value);
