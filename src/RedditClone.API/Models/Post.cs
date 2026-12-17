namespace RedditClone.API.Models;

public class Post
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Content { get; set; } // текст поста
    public string? ImageUrl { get; set; } // первая фотография для прежних клиентов
    public List<string> ImageUrls { get; set; } = [];
    public string? LinkUrl { get; set; } // внешняя ссылка
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public int Score { get; set; } // рейтинг (upvotes - downvotes)

    public int AuthorId { get; set; }
    public User Author { get; set; } = null!;

    public int CommunityId { get; set; }
    public Community Community { get; set; } = null!;

    public ICollection<Comment> Comments { get; set; } = new List<Comment>();
    public ICollection<Vote> Votes { get; set; } = new List<Vote>();
    public ICollection<SavedPost> Saves { get; set; } = new List<SavedPost>();
}
