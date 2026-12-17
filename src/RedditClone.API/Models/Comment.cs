namespace RedditClone.API.Models;

public class Comment
{
    public int Id { get; set; }
    public string Content { get; set; } = string.Empty;
    public List<string> ImageUrls { get; set; } = [];
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public int Score { get; set; }
    public bool IsDeleted { get; set; }

    public int AuthorId { get; set; }
    public User Author { get; set; } = null!;

    public int PostId { get; set; }
    public Post Post { get; set; } = null!;

    public int? ParentCommentId { get; set; } // для ответов на комментарии
    public Comment? ParentComment { get; set; }
    public ICollection<Comment> Replies { get; set; } = new List<Comment>();

    public ICollection<Vote> Votes { get; set; } = new List<Vote>();
}
