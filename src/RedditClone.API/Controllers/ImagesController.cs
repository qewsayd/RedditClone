using Microsoft.AspNetCore.Mvc;
using RedditClone.API.Data;

namespace RedditClone.API.Controllers;

public sealed class ImagesController(AppDbContext db) : ApiControllerBase
{
    [HttpGet("{id:guid}")]
    public IActionResult Get(Guid id)
    {
        var image = db.Images.Find(id);
        if (image is null) return NotFound();
        Response.Headers.XContentTypeOptions = "nosniff";
        Response.Headers.CacheControl = "private, max-age=3600";
        return File(image.Data, image.MimeType);
    }
}
