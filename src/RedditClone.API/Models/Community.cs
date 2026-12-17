namespace RedditClone.API.Models;

public class Community
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty; // url-friendly, например "it"
    public string Title { get; set; } = string.Empty; // отображаемое название
    public string? Description { get; set; }
    public string? Rules { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public int OwnerId { get; set; }
    public User Owner { get; set; } = null!;

    public ICollection<Post> Posts { get; set; } = new List<Post>();
    public ICollection<Subscription> Subscriptions { get; set; } = new List<Subscription>();
    public ICollection<CommunityModerator> Moderators { get; set; } = new List<CommunityModerator>();
}
