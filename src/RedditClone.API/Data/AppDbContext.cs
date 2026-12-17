using Microsoft.EntityFrameworkCore;
using RedditClone.API.Models;

namespace RedditClone.API.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<User> Users => Set<User>();
    public DbSet<Community> Communities => Set<Community>();
    public DbSet<Post> Posts => Set<Post>();
    public DbSet<Comment> Comments => Set<Comment>();
    public DbSet<Vote> Votes => Set<Vote>();
    public DbSet<Subscription> Subscriptions => Set<Subscription>();
    public DbSet<CommunityModerator> CommunityModerators => Set<CommunityModerator>();
    public DbSet<SavedPost> SavedPosts => Set<SavedPost>();
    public DbSet<UploadedImage> Images => Set<UploadedImage>();

    // SQLite по умолчанию приводит к нижнему регистру только латиницу.
    public static string Lower(string value) => value.ToLowerInvariant();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.HasDbFunction(typeof(AppDbContext).GetMethod(nameof(Lower))!).HasName("lower_invariant");

        modelBuilder.Entity<Subscription>(b =>
        {
            b.HasKey(s => new { s.CommunityId, s.UserId });
            b.HasOne<Community>().WithMany(c => c.Subscriptions).HasForeignKey(s => s.CommunityId);
            b.HasOne<User>().WithMany().HasForeignKey(s => s.UserId);
        });

        modelBuilder.Entity<CommunityModerator>(b =>
        {
            b.HasKey(m => new { m.CommunityId, m.UserId });
            b.HasOne<Community>().WithMany(c => c.Moderators).HasForeignKey(m => m.CommunityId);
            b.HasOne(m => m.User).WithMany().HasForeignKey(m => m.UserId);
        });

        modelBuilder.Entity<SavedPost>(b =>
        {
            b.HasKey(s => new { s.PostId, s.UserId });
            b.HasOne<Post>().WithMany(p => p.Saves).HasForeignKey(s => s.PostId);
            b.HasOne<User>().WithMany().HasForeignKey(s => s.UserId);
        });

        modelBuilder.Entity<User>(b =>
        {
            b.HasIndex(u => u.Username).IsUnique();
            b.HasIndex(u => u.Email).IsUnique();
        });

        modelBuilder.Entity<Community>(b =>
        {
            b.HasIndex(c => c.Name).IsUnique();
            b.HasOne(c => c.Owner)
             .WithMany(u => u.Communities)
             .HasForeignKey(c => c.OwnerId)
             .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Post>(b =>
        {
            b.HasOne(p => p.Author)
             .WithMany(u => u.Posts)
             .HasForeignKey(p => p.AuthorId)
             .OnDelete(DeleteBehavior.Restrict);
            b.HasOne(p => p.Community)
             .WithMany(c => c.Posts)
             .HasForeignKey(p => p.CommunityId)
             .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Comment>(b =>
        {
            b.HasOne(c => c.Author)
             .WithMany(u => u.Comments)
             .HasForeignKey(c => c.AuthorId)
             .OnDelete(DeleteBehavior.Restrict);
            b.HasOne(c => c.Post)
             .WithMany(p => p.Comments)
             .HasForeignKey(c => c.PostId)
             .OnDelete(DeleteBehavior.Cascade);
            b.HasOne(c => c.ParentComment)
             .WithMany(c => c.Replies)
             .HasForeignKey(c => c.ParentCommentId)
             .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Vote>(b =>
        {
            b.HasIndex(v => new { v.UserId, v.PostId }).IsUnique();
            b.HasIndex(v => new { v.UserId, v.CommentId }).IsUnique();
            b.HasOne(v => v.User)
             .WithMany(u => u.Votes)
             .HasForeignKey(v => v.UserId)
             .OnDelete(DeleteBehavior.Restrict);
            b.HasOne(v => v.Post)
             .WithMany(p => p.Votes)
             .HasForeignKey(v => v.PostId)
             .OnDelete(DeleteBehavior.Cascade);
            b.HasOne(v => v.Comment)
             .WithMany(c => c.Votes)
             .HasForeignKey(v => v.CommentId)
             .OnDelete(DeleteBehavior.Cascade);
        });

        // SQLite не сохраняет DateTime.Kind при чтении дат обратно из файла.
        foreach (var entity in modelBuilder.Model.GetEntityTypes())
        foreach (var field in entity.GetProperties().Where(p => p.ClrType == typeof(DateTime)))
        {
            modelBuilder.Entity(entity.ClrType).Property<DateTime>(field.Name)
                .HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        }
    }
}
