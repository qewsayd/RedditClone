using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RedditClone.API.Data;
using RedditClone.API.Models;

namespace RedditClone.API.Controllers;

public sealed class PostsController(AppDbContext db) : ApiControllerBase
{
    [HttpGet]
    public IActionResult GetAll([FromQuery] string sort = "new", [FromQuery] string feed = "all",
        [FromQuery] int? communityId = null, [FromQuery] int? authorId = null, [FromQuery] string? q = null,
        [FromQuery] int offset = 0, [FromQuery] int? limit = null)
    {
        if (sort is not ("new" or "popular") || feed is not ("all" or "subscribed" or "saved"))
            return BadRequest("Неизвестный режим ленты.");
        if (offset < 0 || limit is < 1 or > 100) return BadRequest("Некорректный диапазон записей.");
        if (feed != "all" && Viewer == 0) return Unauthorized();
        var query = db.Posts.AsQueryable();
        if (feed == "subscribed")
            query = query.Where(p => p.Community.Subscriptions.Any(s => s.UserId == Viewer));
        if (feed == "saved")
            query = query.Where(p => p.Saves.Any(s => s.UserId == Viewer));
        if (communityId.HasValue)
            query = query.Where(p => p.CommunityId == communityId.Value);
        if (authorId.HasValue)
            query = query.Where(p => p.AuthorId == authorId.Value);
        if (Optional(q)?.ToLowerInvariant() is { } term)
        {
            if (term.Length > 120) return BadRequest("Сократите запрос до 120 символов.");
            query = query.Where(p =>
                AppDbContext.Lower(p.Title).Contains(term) ||
                AppDbContext.Lower(p.Content ?? "").Contains(term) ||
                AppDbContext.Lower(p.Community.Title).Contains(term) ||
                AppDbContext.Lower(p.Community.Name).Contains(term) ||
                AppDbContext.Lower(p.Author.Username).Contains(term));
        }
        query = sort == "popular"
            ? query.OrderByDescending(p => p.Score).ThenByDescending(p => p.CreatedAt).ThenByDescending(p => p.Id)
            : query.OrderByDescending(p => p.CreatedAt).ThenByDescending(p => p.Id);
        if (offset > 0) query = query.Skip(offset);
        if (limit.HasValue) query = query.Take(limit.Value);
        return Ok(query.ForReader(Viewer).ToList());
    }

    [HttpGet("{id:int}")]
    public IActionResult GetById(int id)
    {
        var post = db.Posts.Where(p => p.Id == id).ForReader(Viewer).SingleOrDefault();
        return post is null ? NotFound("Публикация не найдена.") : Ok(post);
    }

    [HttpGet("community/{communityId:int}")]
    [HttpGet("/api/communities/{communityId:int}/posts")]
    public IActionResult GetByCommunity(int communityId, [FromQuery] string sort = "new")
        => GetAll(sort, communityId: communityId);

    [Authorize, HttpPost, RequestSizeLimit(Media.PostBodyLimit)]
    public async Task<IActionResult> Create([FromBody] PostRequest request)
    {
        if (!db.Communities.Any(c => c.Id == request.CommunityId))
            return BadRequest("Выберите существующее сообщество.");
        var post = new Post { AuthorId = Viewer, CommunityId = request.CommunityId };
        if (await Apply(post, request) is { } error) return BadRequest(error);
        db.Posts.Add(post);
        db.SaveChanges();
        return GetById(post.Id);
    }

    [Authorize, HttpPut("{id:int}"), RequestSizeLimit(Media.PostBodyLimit)]
    public async Task<IActionResult> Update(int id, [FromBody] PostRequest request)
    {
        using var tx = db.Database.BeginTransaction();
        var post = db.Posts.Find(id);
        if (post is null) return NotFound("Публикация не найдена.");
        if (post.AuthorId != Viewer) return Forbid();
        if (request.CommunityId != 0 && request.CommunityId != post.CommunityId)
            return BadRequest("Нельзя перенести пост в другое сообщество.");
        if (await Apply(post, request) is { } error) return BadRequest(error);
        db.SaveChanges();
        tx.Commit();
        return GetById(id);
    }

    private async Task<string?> Apply(Post post, PostRequest request)
    {
        var title = Optional(request.Title);
        if (title is null || title.Length > 200) return "Введите заголовок до 200 символов.";
        if (request.Content?.Length > 20000) return "Сократите текст до 20 000 символов.";
        var link = Optional(request.LinkUrl);
        if (link is not null && !Media.IsWebAddress(link))
            return "Укажите ссылку, начинающуюся с https:// или http://.";
        // Старые клиенты передают только обложку. Оставляем остальные снимки на месте.
        if (request.ImageUrls is null && request.HasCover)
        {
            var cover = Optional(request.ImageUrl);
            var urls = post.ImageUrls.Skip(1).ToList();
            if (cover is not null) urls.Insert(0, cover);
            request = request with { ImageUrls = urls.ToArray() };
        }
        if (await Media.UpdateGallery(db, post.ImageUrls, request, Media.PostLimit,
            HttpContext.RequestAborted) is { } error) return error;
        post.Title = title;
        post.Content = Optional(request.Content);
        post.ImageUrl = post.ImageUrls.FirstOrDefault();
        post.LinkUrl = link;
        return null;
    }

    [Authorize, HttpDelete("{id:int}")]
    public IActionResult Delete(int id)
    {
        using var tx = db.Database.BeginTransaction();
        var post = db.Posts.Find(id);
        if (post is null) return NotFound("Публикация не найдена.");
        if (post.AuthorId != Viewer && !db.CanModerate(post.CommunityId, Viewer)) return Forbid();

        // У старых баз связь ответа с родителем имеет ON DELETE RESTRICT.
        db.Comments.Where(c => c.PostId == id && c.ParentCommentId != null)
            .ExecuteUpdate(u => u.SetProperty(c => c.ParentCommentId, (int?)null));
        Media.RemovePostImages(db, post);
        db.Posts.Remove(post);
        db.SaveChanges();
        tx.Commit();
        return Ok(new { message = "Публикация удалена." });
    }

    [Authorize, HttpPost("{id:int}/save")]
    public IActionResult Save(int id)
    {
        using var tx = db.Database.BeginTransaction();
        if (!db.Posts.Any(p => p.Id == id)) return NotFound("Публикация не найдена.");
        var entry = db.SavedPosts.Find(id, Viewer);
        if (entry is null)
            db.SavedPosts.Add(new SavedPost { UserId = Viewer, PostId = id });
        else
            db.SavedPosts.Remove(entry);
        db.SaveChanges();
        tx.Commit();
        return Ok(new { isSaved = entry is null });
    }
}

public record PostRequest(string? Title, string? Content, string? LinkUrl, int CommunityId = 0) : GalleryRequest
{
    private readonly string? cover;
    internal bool HasCover { get; private init; }
    public string? ImageUrl
    {
        get => cover;
        init { cover = value; HasCover = true; }
    }
}
