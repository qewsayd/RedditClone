using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RedditClone.API.Data;
using RedditClone.API.Models;
using System.Text.RegularExpressions;

namespace RedditClone.API.Controllers;

public sealed class CommunitiesController(AppDbContext db) : ApiControllerBase
{
    [HttpGet]
    public IActionResult GetAll() => Ok(db.Communities.OrderByDescending(c => c.CreatedAt)
        .ThenByDescending(c => c.Id).ForReader(Viewer).ToList());

    [HttpGet("{id:int}")]
    public IActionResult GetById(int id)
    {
        var group = db.Communities.Where(c => c.Id == id).ForReader(Viewer).SingleOrDefault();
        return group is null ? NotFound("Сообщество не найдено.") : Ok(group);
    }

    [Authorize, HttpPost]
    public IActionResult Create(CommunityRequest request)
    {
        var name = Optional(request.Name)?.ToLowerInvariant();
        if (name is null || !Regex.IsMatch(name, @"^[a-z0-9_]{2,32}$"))
            return BadRequest("В коротком имени используйте от 2 до 32 латинских букв, цифр или подчёркиваний.");
        using var tx = db.Database.BeginTransaction();
        if (db.Communities.Any(c => AppDbContext.Lower(c.Name) == name))
            return BadRequest("Сообщество с таким коротким именем уже существует.");

        var community = new Community { Name = name, OwnerId = Viewer };
        if (Apply(community, request) is { } error) return BadRequest(error);
        db.Communities.Add(community);
        db.SaveChanges();
        tx.Commit();
        return GetById(community.Id);
    }

    [Authorize, HttpPut("{id:int}")]
    public IActionResult Update(int id, CommunityRequest request)
    {
        var community = db.Communities.Find(id);
        if (community is null) return NotFound("Сообщество не найдено.");
        if (community.OwnerId != Viewer) return Forbid();
        if (request.Name is not null && request.Name.Trim() != community.Name)
            return BadRequest("Короткое имя сообщества нельзя изменить.");
        if (Apply(community, request) is { } error) return BadRequest(error);
        db.SaveChanges();
        return GetById(id);
    }

    private static string? Apply(Community community, CommunityRequest request)
    {
        var title = Optional(request.Title);
        if (title is null || title.Length > 80) return "Введите название до 80 символов.";
        if (request.Description?.Length > 1000) return "Сократите описание до 1000 символов.";
        if (request.Rules?.Length > 3000) return "Сократите правила до 3000 символов.";
        community.Title = title;
        community.Description = Optional(request.Description);
        community.Rules = Optional(request.Rules);
        return null;
    }

    [Authorize, HttpPost("{id:int}/subscribe")]
    public IActionResult Subscribe(int id)
    {
        using var tx = db.Database.BeginTransaction();
        if (!db.Communities.Any(c => c.Id == id)) return NotFound("Сообщество не найдено.");
        var subscription = db.Subscriptions.Find(id, Viewer);
        if (subscription is null)
            db.Subscriptions.Add(new Subscription { CommunityId = id, UserId = Viewer });
        else
            db.Subscriptions.Remove(subscription);
        db.SaveChanges();
        var subscriberCount = db.Subscriptions.Count(s => s.CommunityId == id);
        tx.Commit();
        return Ok(new { subscribed = subscription is null, subscriberCount });
    }

    [HttpGet("{id:int}/moderators")]
    public IActionResult Moderators(int id)
    {
        if (!db.Communities.Any(c => c.Id == id)) return NotFound("Сообщество не найдено.");
        return Ok(db.CommunityModerators.Where(m => m.CommunityId == id)
            .OrderBy(m => m.User.Username)
            .Select(m => new UserSummary(m.UserId, m.User.Username, m.User.AvatarUrl)).ToList());
    }

    [Authorize, HttpPost("{id:int}/moderators")]
    public IActionResult AddModerator(int id, ModeratorRequest request)
    {
        using var tx = db.Database.BeginTransaction();
        var community = db.Communities.Find(id);
        if (community is null) return NotFound("Сообщество не найдено.");
        if (community.OwnerId != Viewer) return Forbid();
        var name = request.Username.Trim().TrimStart('@').ToLowerInvariant();
        var user = db.Users.FirstOrDefault(u => AppDbContext.Lower(u.Username) == name);
        if (user is null) return NotFound("Участник с таким именем не найден.");
        if (user.Id == community.OwnerId) return BadRequest("У владельца уже есть права модератора.");
        if (db.CommunityModerators.Find(id, user.Id) is not null)
            return BadRequest("Этот участник уже назначен модератором.");
        db.CommunityModerators.Add(new CommunityModerator { CommunityId = id, UserId = user.Id });
        db.SaveChanges();
        tx.Commit();
        return Moderators(id);
    }

    [Authorize, HttpDelete("{id:int}/moderators/{userId:int}")]
    public IActionResult RemoveModerator(int id, int userId)
    {
        using var tx = db.Database.BeginTransaction();
        var community = db.Communities.Find(id);
        if (community is null) return NotFound("Сообщество не найдено.");
        if (community.OwnerId != Viewer) return Forbid();
        var moderator = db.CommunityModerators.Find(id, userId);
        if (moderator is null) return NotFound("Модератор не найден.");
        db.CommunityModerators.Remove(moderator);
        db.SaveChanges();
        tx.Commit();
        return Moderators(id);
    }
}

public record CommunityRequest(string? Name, string? Title, string? Description, string? Rules);
public record ModeratorRequest(string Username);
