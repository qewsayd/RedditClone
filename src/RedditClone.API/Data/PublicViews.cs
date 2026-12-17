using Microsoft.EntityFrameworkCore;
using RedditClone.API.Models;

namespace RedditClone.API.Data;

// Контроллеры возвращают только нужные интерфейсу поля. Учётные данные не входят в ответы.
public record UserSummary(int Id, string Username, string? AvatarUrl);
public record CommunitySummary(int Id, string Name, string Title, int OwnerId);
public record CommunityView(
    int Id, string Name, string Title, string? Description, string? Rules, DateTime CreatedAt,
    int OwnerId, UserSummary Owner, int SubscriberCount, int PostCount,
    bool IsSubscribed, bool IsOwner, bool CanModerate);

public record PostView(
    int Id, string Title, string? Content, string? ImageUrl, List<string> ImageUrls, string? LinkUrl, DateTime CreatedAt,
    int AuthorId, UserSummary Author, int CommunityId, CommunitySummary Community,
    int Score, int UserVote, int CommentCount, bool IsSaved, bool CanEdit, bool CanDelete);

public record CommentView(
    int Id, int PostId, int? ParentCommentId, string Content, List<string> ImageUrls, DateTime CreatedAt,
    int? AuthorId, UserSummary? Author, int Score, int UserVote, bool IsDeleted, bool CanEdit, bool CanDelete)
{
    public List<CommentView> Replies { get; } = new();
}

public static class PublicViews
{
    public static IQueryable<CommunityView> ForReader(this IQueryable<Community> query, int viewer)
        => query.AsNoTracking().Select(c => new CommunityView(
            c.Id, c.Name, c.Title, c.Description, c.Rules, c.CreatedAt,
            c.OwnerId, new UserSummary(c.Owner.Id, c.Owner.Username, c.Owner.AvatarUrl),
            c.Subscriptions.Count, c.Posts.Count, c.Subscriptions.Any(s => s.UserId == viewer),
            c.OwnerId == viewer, c.OwnerId == viewer || c.Moderators.Any(m => m.UserId == viewer)));

    public static IQueryable<PostView> ForReader(this IQueryable<Post> query, int viewer)
        => query.AsNoTracking().Select(p => new PostView(
            p.Id, p.Title, p.Content, p.ImageUrl, p.ImageUrls, p.LinkUrl, p.CreatedAt,
            p.AuthorId, new UserSummary(p.AuthorId, p.Author.Username, p.Author.AvatarUrl),
            p.CommunityId, new CommunitySummary(p.CommunityId, p.Community.Name, p.Community.Title, p.Community.OwnerId),
            p.Score, p.Votes.Where(v => v.UserId == viewer).Select(v => v.Value).FirstOrDefault(),
            p.Comments.Count(c => !c.IsDeleted), p.Saves.Any(s => s.UserId == viewer), p.AuthorId == viewer,
            p.AuthorId == viewer || p.Community.OwnerId == viewer || p.Community.Moderators.Any(m => m.UserId == viewer)));

    public static IQueryable<CommentView> ForReader(this IQueryable<Comment> query, int viewer)
        => query.AsNoTracking().Select(c => new CommentView(
            c.Id, c.PostId, c.ParentCommentId, c.Content, c.ImageUrls, c.CreatedAt,
            c.IsDeleted ? null : c.AuthorId,
            c.IsDeleted ? null : new UserSummary(c.AuthorId, c.Author.Username, c.Author.AvatarUrl),
            c.Score, c.Votes.Where(v => v.UserId == viewer).Select(v => v.Value).FirstOrDefault(),
            c.IsDeleted, !c.IsDeleted && c.AuthorId == viewer,
            !c.IsDeleted && (c.AuthorId == viewer || c.Post.Community.OwnerId == viewer ||
                c.Post.Community.Moderators.Any(m => m.UserId == viewer))));

    public static bool CanModerate(this AppDbContext db, int communityId, int viewer)
        => db.Communities.Any(c => c.Id == communityId &&
            (c.OwnerId == viewer || c.Moderators.Any(m => m.UserId == viewer)));
}
