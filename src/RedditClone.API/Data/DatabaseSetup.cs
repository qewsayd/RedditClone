using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using RedditClone.API.Models;

namespace RedditClone.API.Data;

public static class DatabaseSetup
{
    public static string ConnectionString(IConfiguration config, string root)
    {
        const string local = "App_Data/redditclone.db";
        var settings = new SqliteConnectionStringBuilder(
            config.GetConnectionString("Default") ?? $"Data Source={local}");
        if (settings.DataSource != local) return settings.ToString();

        Directory.CreateDirectory(Path.Combine(root, "App_Data"));
        settings.DataSource = Path.Combine(root, local);
        var previous = Path.Combine(root, "redditclone.db");
        if (!File.Exists(settings.DataSource) && File.Exists(previous))
        {
            // Старая база могла попасть в Git. Первую копию делаем через SQLite
            // с учётом журнала WAL, затем всегда работаем с отдельной базой.
            var source = new SqliteConnectionStringBuilder
            {
                DataSource = previous, Mode = SqliteOpenMode.ReadOnly, Pooling = false
            };
            var staging = new SqliteConnectionStringBuilder
            {
                DataSource = settings.DataSource + "." + Guid.NewGuid().ToString("N") + ".tmp", Pooling = false
            };
            try
            {
                using (var oldDb = new SqliteConnection(source.ToString()))
                using (var newDb = new SqliteConnection(staging.ToString()))
                {
                    oldDb.Open();
                    newDb.Open();
                    oldDb.BackupDatabase(newDb);
                }
                File.Move(staging.DataSource, settings.DataSource);
            }
            finally
            {
                File.Delete(staging.DataSource);
            }
        }
        return settings.ToString();
    }

    // Старые выпуски создавали схему через EnsureCreated без таблицы миграций EF.
    // Добавляем недостающие объекты на месте, не пересоздавая пользовательскую базу.
    public static void Initialize(AppDbContext db)
    {
        db.Database.EnsureCreated();
        using var tx = db.Database.BeginTransaction();
        using var inspect = db.Database.GetDbConnection().CreateCommand();
        inspect.Transaction = tx.GetDbTransaction();

        bool Exists(string sql)
        {
            inspect.CommandText = sql;
            return inspect.ExecuteScalar() is not null;
        }

        if (!Exists("SELECT 1 FROM sqlite_master WHERE type='table' AND name='Subscriptions'"))
        {
            db.Database.ExecuteSqlRaw("""
                CREATE TABLE Subscriptions (
                    CommunityId INTEGER NOT NULL REFERENCES Communities(Id) ON DELETE CASCADE,
                    UserId INTEGER NOT NULL REFERENCES Users(Id) ON DELETE CASCADE,
                    PRIMARY KEY (CommunityId, UserId)
                );
                CREATE INDEX IX_Subscriptions_UserId ON Subscriptions(UserId);
                """);
            // В старой схеме на пользователя приходился только один внешний ключ.
            if (Exists("SELECT 1 FROM pragma_table_info('Users') WHERE name='CommunityId'"))
                db.Database.ExecuteSqlRaw("""
                    INSERT INTO Subscriptions (CommunityId, UserId)
                    SELECT u.CommunityId, u.Id FROM Users u JOIN Communities c ON c.Id = u.CommunityId;
                    """);
        }

        if (!Exists("SELECT 1 FROM pragma_table_info('Users') WHERE name='AvatarUrl'"))
            db.Database.ExecuteSqlRaw("ALTER TABLE Users ADD COLUMN AvatarUrl TEXT;");
        if (!Exists("SELECT 1 FROM pragma_table_info('Comments') WHERE name='IsDeleted'"))
            db.Database.ExecuteSqlRaw("ALTER TABLE Comments ADD COLUMN IsDeleted INTEGER NOT NULL DEFAULT 0;");

        // EF Core хранит упорядоченные списки URL в SQLite как JSON. Переносим
        // только ссылки, без копирования изображений или изменения их адресов.
        if (!Exists("SELECT 1 FROM pragma_table_info('Posts') WHERE name='ImageUrls'"))
        {
            db.Database.ExecuteSqlRaw("""
                ALTER TABLE Posts ADD COLUMN ImageUrls TEXT NOT NULL DEFAULT '[]';
                UPDATE Posts SET ImageUrls = json_array(ImageUrl)
                WHERE ImageUrl IS NOT NULL AND trim(ImageUrl) <> '';
                """);
        }
        if (!Exists("SELECT 1 FROM pragma_table_info('Comments') WHERE name='ImageUrls'"))
            db.Database.ExecuteSqlRaw("ALTER TABLE Comments ADD COLUMN ImageUrls TEXT NOT NULL DEFAULT '[]';");

        db.Database.ExecuteSqlRaw("""
            CREATE TABLE IF NOT EXISTS CommunityModerators (
                CommunityId INTEGER NOT NULL REFERENCES Communities(Id) ON DELETE CASCADE,
                UserId INTEGER NOT NULL REFERENCES Users(Id) ON DELETE CASCADE,
                PRIMARY KEY (CommunityId, UserId)
            );
            CREATE INDEX IF NOT EXISTS IX_CommunityModerators_UserId ON CommunityModerators(UserId);
            CREATE TABLE IF NOT EXISTS SavedPosts (
                PostId INTEGER NOT NULL REFERENCES Posts(Id) ON DELETE CASCADE,
                UserId INTEGER NOT NULL REFERENCES Users(Id) ON DELETE CASCADE,
                SavedAt TEXT NOT NULL,
                PRIMARY KEY (PostId, UserId)
            );
            CREATE INDEX IF NOT EXISTS IX_SavedPosts_UserId ON SavedPosts(UserId);
            CREATE TABLE IF NOT EXISTS Images (
                Id TEXT NOT NULL PRIMARY KEY, MimeType TEXT NOT NULL, Data BLOB NOT NULL
            );
            CREATE UNIQUE INDEX IF NOT EXISTS IX_Votes_UserId_PostId ON Votes(UserId, PostId);
            CREATE UNIQUE INDEX IF NOT EXISTS IX_Votes_UserId_CommentId ON Votes(UserId, CommentId);
            """);

        if (!db.Users.Any())
        {
            var demo = new User
            {
                Username = "demo", Email = "demo@example.com",
                PasswordHash = "demo-hash",
                Bio = "Примеры публикаций и подсказки для новых участников."
            };
            var community = new Community
            {
                Name = "demo", Title = "Демо-сообщество", Owner = demo,
                Description = "Знакомимся, задаём вопросы и пробуем возможности сайта.",
                Rules = "Общайтесь уважительно.\nПубликуйте свои материалы или указывайте источник.\nНе размещайте спам."
            };
            var post = new Post
            {
                Title = "Привет! Это мой первый пост на клоне Reddit",
                Content = "Добро пожаловать! Здесь можно создавать сообщества, делиться находками и обсуждать их с другими участниками. Расскажите в комментариях, что вам интересно.",
                Community = community, Author = demo, Score = 1
            };
            db.Votes.Add(new Vote { User = demo, Value = 1, Post = post });
            db.SaveChanges();
        }
        tx.Commit();
    }
}
