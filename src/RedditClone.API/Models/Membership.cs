namespace RedditClone.API.Models;

public class Subscription
{
    public int CommunityId { get; set; }
    public int UserId { get; set; }
}

public class CommunityModerator
{
    public int CommunityId { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = null!;
}

public class SavedPost
{
    public int PostId { get; set; }
    public int UserId { get; set; }
    public DateTime SavedAt { get; set; } = DateTime.UtcNow;
}
