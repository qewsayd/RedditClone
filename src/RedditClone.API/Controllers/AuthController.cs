using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RedditClone.API.Data;
using RedditClone.API.Models;
using System.ComponentModel.DataAnnotations;
using System.Text;
using System.Text.RegularExpressions;

namespace RedditClone.API.Controllers;

public sealed class AuthController(AppDbContext db, AccessTokens tokens) : ApiControllerBase
{
    [HttpPost("register")]
    public IActionResult Register(RegisterRequest request)
    {
        var name = request.Username.Trim();
        var email = request.Email.Trim().ToLowerInvariant();
        if (!Regex.IsMatch(name, @"^[\p{L}\d_.-]{2,32}$"))
            return BadRequest("Имя должно содержать от 2 до 32 букв, цифр, точек, дефисов или подчёркиваний.");
        if (email.Length > 254 || !new EmailAddressAttribute().IsValid(email) || email.Any(char.IsWhiteSpace))
            return BadRequest("Укажите корректный адрес электронной почты.");
        if (string.IsNullOrWhiteSpace(request.Password) || request.Password.Length < 6)
            return BadRequest("Пароль должен содержать не менее 6 символов.");
        if (Encoding.UTF8.GetByteCount(request.Password) > 72)
            return BadRequest("Пароль слишком длинный. Используйте до 72 байт.");

        var normalized = name.ToLowerInvariant();
        var hash = BCrypt.Net.BCrypt.HashPassword(request.Password);
        using var tx = db.Database.BeginTransaction();
        if (db.Users.Any(u => AppDbContext.Lower(u.Username) == normalized))
            return BadRequest("Такое имя пользователя уже занято.");
        if (db.Users.Any(u => AppDbContext.Lower(u.Email) == email))
            return BadRequest("Этот адрес электронной почты уже зарегистрирован.");

        var user = new User { Username = name, Email = email, PasswordHash = hash };
        db.Users.Add(user);
        db.SaveChanges();
        tx.Commit();
        return Ok(new { message = "Регистрация прошла успешно", userId = user.Id });
    }

    [HttpPost("login")]
    public IActionResult Login(LoginRequest request)
    {
        var name = request.Username.Trim();
        var normalized = name.ToLowerInvariant();
        var user = db.Users.AsNoTracking().Where(u => AppDbContext.Lower(u.Username) == normalized)
            .OrderByDescending(u => u.Username == name).FirstOrDefault();

        // У системной записи demo нет пароля. Её старый маркер не является хешем BCrypt.
        if (user is null || user.PasswordHash == "demo-hash" ||
            !BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
            return Unauthorized("Неверное имя пользователя или пароль.");

        return Ok(new AuthResponse { Token = tokens.Create(user), Username = user.Username, UserId = user.Id });
    }

    [Authorize, HttpGet("me")]
    public IActionResult Me() => Ok(db.Users.Where(u => u.Id == Viewer)
        .Select(u => new UserSummary(u.Id, u.Username, u.AvatarUrl)).Single());
}
