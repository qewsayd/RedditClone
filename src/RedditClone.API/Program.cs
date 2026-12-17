using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using RedditClone.API.Data;
using System.Security.Claims;

var builder = WebApplication.CreateBuilder(args);
var tokens = new AccessTokens(builder.Configuration, builder.Environment.ContentRootPath);
var connectionString = DatabaseSetup.ConnectionString(builder.Configuration, builder.Environment.ContentRootPath);
builder.Services.AddSingleton(tokens);
builder.Services.AddScoped(_ =>
{
    var connection = new SqliteConnection(connectionString);
    connection.CreateFunction<string, string>("lower_invariant", AppDbContext.Lower, isDeterministic: true);
    return connection;
});
builder.Services.AddDbContext<AppDbContext>((services, options) =>
    options.UseSqlite(services.GetRequiredService<SqliteConnection>()));

// Каждый уровень ответов включает и массив Replies, и объект комментария.
// Стандартной глубины MVC (32) недостаточно для цепочки из 16 ответов.
builder.Services.AddControllers(options => options.InputFormatters.Add(new GalleryFormFormatter()))
    .AddJsonOptions(options => options.JsonSerializerOptions.MaxDepth = 64)
    .ConfigureApiBehaviorOptions(options =>
{
    options.InvalidModelStateResponseFactory = _ =>
        new BadRequestObjectResult(new { message = "Проверьте заполнение полей и формат данных." });
});
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
{
    options.TokenValidationParameters = tokens.Validation;
    options.Events = new JwtBearerEvents
    {
        OnTokenValidated = async context =>
        {
            var id = context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
            var db = context.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
            if (!int.TryParse(id, out var userId) || !await db.Users.AnyAsync(u => u.Id == userId))
                context.Fail("Учетная запись не найдена.");
        }
    };
});
builder.Services.AddAuthorization();
builder.Services.AddCors(options => options.AddDefaultPolicy(policy => policy
    .WithOrigins("http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:4173")
    .AllowAnyMethod().AllowAnyHeader()));

var app = builder.Build();
using (var scope = app.Services.CreateScope())
    DatabaseSetup.Initialize(scope.ServiceProvider.GetRequiredService<AppDbContext>());

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
    app.UseCors();
}
app.UseExceptionHandler(error => error.Run(async context =>
{
    if (context.Features.Get<Microsoft.AspNetCore.Diagnostics.IExceptionHandlerFeature>()?.Error
        is BadHttpRequestException { StatusCode: StatusCodes.Status413PayloadTooLarge })
    {
        context.Response.StatusCode = StatusCodes.Status413PayloadTooLarge;
        await context.Response.WriteAsJsonAsync(new { message = "Слишком большой объём вложений." });
        return;
    }
    context.Response.StatusCode = StatusCodes.Status500InternalServerError;
    await context.Response.WriteAsJsonAsync(new { message = "Не удалось выполнить операцию. Попробуйте ещё раз." });
}));
if (Directory.Exists(app.Environment.WebRootPath))
{
    app.UseDefaultFiles();
    app.UseStaticFiles();
}
app.UseAuthentication();
app.UseAuthorization();
var updates = new LiveUpdates();
app.Use(async (context, next) =>
{
    await next();
    var request = context.Request;
    if (context.Response.StatusCode is >= 200 and < 300 &&
        request.Method is "POST" or "PUT" or "DELETE" &&
        request.Path.StartsWithSegments("/api") && !request.Path.StartsWithSegments("/api/auth") &&
        request.Path.Value?.EndsWith("/save", StringComparison.OrdinalIgnoreCase) != true)
        updates.Publish();
});
app.MapGet("/api/health", async (AppDbContext db, CancellationToken cancellation) =>
    await db.Database.CanConnectAsync(cancellation)
        ? Results.Ok(new { status = "ok" })
        : Results.StatusCode(StatusCodes.Status503ServiceUnavailable)).ExcludeFromDescription();
app.MapGet("/api/updates", updates.Listen).ExcludeFromDescription();
app.MapControllers();
if (Directory.Exists(app.Environment.WebRootPath))
{
    app.MapFallback("/api/{**path}", () => Results.NotFound());
    app.MapFallbackToFile("index.html");
}
app.Run();
