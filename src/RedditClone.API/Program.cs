using Microsoft.EntityFrameworkCore;
using RedditClone.API.Data;
using RedditClone.API.Models;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("Default")));

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.ReferenceHandler = System.Text.Json.Serialization.ReferenceHandler.IgnoreCycles;
    });
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

builder.Services.AddAuthentication("Bearer")
    .AddJwtBearer("Bearer", options =>
    {
        options.TokenValidationParameters = new Microsoft.IdentityModel.Tokens.TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"] ?? "RedditClone",
            ValidAudience = builder.Configuration["Jwt:Audience"] ?? "RedditClone",
            IssuerSigningKey = new Microsoft.IdentityModel.Tokens.SymmetricSecurityKey(
                System.Text.Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"] ?? "super-secret-key-32-chars!"))
        };
    });

builder.Services.AddAuthorization();

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll", policy =>
    {
        policy.AllowAnyOrigin()
              .AllowAnyMethod()
              .AllowAnyHeader();
    });
});

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseDeveloperExceptionPage();
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors("AllowAll");
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

// --- Начальное заполнение базы данных (seed) ---
using (var scope = app.Services.CreateScope())
{
    try
    {
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        db.Database.EnsureCreated();

        if (!db.Users.Any())
        {
            var demoUser = new User
            {
                Username = "demo",
                Email = "demo@example.com",
                PasswordHash = "demo-hash"
            };
            db.Users.Add(demoUser);
            db.SaveChanges();

            var demoCommunity = new Community
            {
                Name = "demo",
                Title = "Демо-сообщество",
                Description = "Первое сообщество для тестирования клона Reddit.",
                Rules = "1. Не спамьте.\n2. Будьте вежливы.\n3. Не публикуйте запрещённый контент.",
                OwnerId = demoUser.Id
            };
            db.Communities.Add(demoCommunity);
            db.SaveChanges();

            var demoPost = new Post
            {
                Title = "Привет! Это мой первый пост на клоне Reddit",
                Content = "Добро пожаловать на социальную платформу. Здесь можно создавать сообщества, публиковать материалы, голосовать и комментировать.",
                AuthorId = demoUser.Id,
                CommunityId = demoCommunity.Id,
                Score = 1
            };
            db.Posts.Add(demoPost);
            db.SaveChanges();

            var demoVote = new Vote
            {
                UserId = demoUser.Id,
                Value = 1,
                PostId = demoPost.Id
            };
            db.Votes.Add(demoVote);
            db.SaveChanges();
        }
    }
    catch (Exception ex)
    {
        var logger = app.Services.GetRequiredService<ILogger<Program>>();
        logger.LogWarning(ex, "Не удалось выполнить начальное заполнение базы данных.");
    }
}

app.Run();
