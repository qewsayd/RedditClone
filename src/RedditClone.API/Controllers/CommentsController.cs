using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RedditClone.API.Data;
using RedditClone.API.Models;

namespace RedditClone.API.Controllers;

public sealed class CommentsController(AppDbContext db) : ApiControllerBase
{
    private const int MaxDepth = 16;

    [HttpGet("post/{postId:int}")]
    public IActionResult GetByPost(int postId)
    {
        if (!db.Posts.Any(p => p.Id == postId)) return NotFound("Публикация не найдена.");
        return Ok(ReadThread(postId).Where(c => c.ParentCommentId is null));
    }

    [HttpGet("{id:int}")]
    public IActionResult GetById(int id)
    {
        var postId = db.Comments.Where(c => c.Id == id).Select(c => c.PostId).FirstOrDefault();
        if (postId == 0) return NotFound("Комментарий не найден.");
        return Ok(ReadThread(postId).Single(c => c.Id == id));
    }

    private List<CommentView> ReadThread(int postId)
    {
        var comments = db.Comments.Where(c => c.PostId == postId)
            .OrderBy(c => c.CreatedAt).ThenBy(c => c.Id).ForReader(Viewer).ToList();
        var byId = comments.ToDictionary(c => c.Id);
        foreach (var comment in comments)
            if (comment.ParentCommentId is int parentId && byId.TryGetValue(parentId, out var parent))
                parent.Replies.Add(comment);
        return comments;
    }

    [Authorize, HttpPost, RequestSizeLimit(Media.CommentBodyLimit)]
    public async Task<IActionResult> Create([FromBody] CommentRequest request)
    {
        var content = Optional(request.Content);
        if (content is null || content.Length > 5000) return BadRequest("Введите комментарий до 5000 символов.");
        using var tx = db.Database.BeginTransaction();
        if (!db.Posts.Any(p => p.Id == request.PostId)) return BadRequest("Публикация не найдена.");
        var parentId = request.ParentCommentId;
        if (parentId is not null)
        {
            var parents = db.Comments.Where(c => c.PostId == request.PostId)
                .Select(c => new { c.Id, c.ParentCommentId, c.IsDeleted }).ToDictionary(c => c.Id);
            var depth = 0;
            while (parentId is int key)
            {
                if (!parents.TryGetValue(key, out var parent) || (depth == 0 && parent.IsDeleted))
                    return BadRequest("Ответ можно добавить только к существующему комментарию этой публикации.");
                if (++depth > MaxDepth) return BadRequest("Достигнута максимальная глубина обсуждения.");
                parentId = parent.ParentCommentId;
            }
        }
        var comment = new Comment
        {
            PostId = request.PostId, AuthorId = Viewer, Content = content,
            ParentCommentId = request.ParentCommentId
        };
        if (await Media.UpdateGallery(db, comment.ImageUrls, request, Media.CommentLimit,
            HttpContext.RequestAborted) is { } error) return BadRequest(error);
        db.Comments.Add(comment);
        db.SaveChanges();
        tx.Commit();
        return Ok(db.Comments.Where(c => c.Id == comment.Id).ForReader(Viewer).Single());
    }

    [Authorize, HttpPut("{id:int}"), RequestSizeLimit(Media.CommentBodyLimit)]
    public async Task<IActionResult> Update(int id, [FromBody] CommentRequest request)
    {
        var content = Optional(request.Content);
        if (content is null || content.Length > 5000) return BadRequest("Введите комментарий до 5000 символов.");
        using var tx = db.Database.BeginTransaction();
        var comment = db.Comments.Find(id);
        if (comment is null || comment.IsDeleted) return NotFound("Комментарий не найден.");
        if (comment.AuthorId != Viewer) return Forbid();
        if (await Media.UpdateGallery(db, comment.ImageUrls, request, Media.CommentLimit,
            HttpContext.RequestAborted) is { } error) return BadRequest(error);
        comment.Content = content;
        db.SaveChanges();
        tx.Commit();
        return GetById(id);
    }

    [Authorize, HttpDelete("{id:int}")]
    public IActionResult Delete(int id)
    {
        using var tx = db.Database.BeginTransaction();
        var comment = db.Comments.Find(id);
        if (comment is null || comment.IsDeleted) return NotFound("Комментарий не найден.");
        if (comment.AuthorId != Viewer)
        {
            var groupId = db.Posts.Where(p => p.Id == comment.PostId).Select(p => p.CommunityId).Single();
            if (!db.CanModerate(groupId, Viewer)) return Forbid();
        }

        foreach (var url in comment.ImageUrls) Media.RemoveLocal(db, url);
        comment.ImageUrls.Clear();
        // Ответы других участников остаются на своём месте даже после удаления комментария.
        if (db.Comments.Any(c => c.ParentCommentId == id))
        {
            comment.IsDeleted = true;
            comment.Content = "";
            comment.Score = 0;
            db.Votes.Where(v => v.CommentId == id).ExecuteDelete();
            db.SaveChanges();
        }
        else
        {
            while (comment is not null)
            {
                var parentId = comment.ParentCommentId;
                db.Comments.Remove(comment);
                db.SaveChanges();
                if (parentId is null || db.Comments.Any(c => c.ParentCommentId == parentId)) break;
                comment = db.Comments.SingleOrDefault(c => c.Id == parentId && c.IsDeleted);
            }
        }
        tx.Commit();
        return Ok(new { message = "Комментарий удалён." });
    }
}

public record CommentRequest(string? Content, int PostId = 0, int? ParentCommentId = null) : GalleryRequest;
