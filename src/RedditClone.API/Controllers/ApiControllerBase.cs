using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace RedditClone.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public abstract class ApiControllerBase : ControllerBase
{
    // Идентификаторы SQLite начинаются с 1. Для гостя персональные флаги всегда false.
    protected int Viewer => int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int id) ? id : 0;

    protected static string? Optional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
