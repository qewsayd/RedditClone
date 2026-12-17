using Microsoft.EntityFrameworkCore;
using RedditClone.API.Models;

namespace RedditClone.API.Data;

public static class Media
{
    private const int MaxBytes = 5 * 1024 * 1024;
    public const int PostLimit = 10;
    public const int CommentLimit = 5;
    // Учитываем также JSON-клиенты с кодированием в base64.
    public const int PostBodyLimit = PostLimit * 7_000_000 + 256_000;
    public const int CommentBodyLimit = CommentLimit * 7_000_000 + 256_000;
    private const string Prefix = "/api/images/";

    public static bool IsWebAddress(string value) =>
        value.Length <= 2048 &&
        Uri.TryCreate(value, UriKind.Absolute, out var url) &&
        (url.Scheme == Uri.UriSchemeHttps || url.Scheme == Uri.UriSchemeHttp) &&
        !string.IsNullOrEmpty(url.Host) && string.IsNullOrEmpty(url.UserInfo) &&
        !value.Any(char.IsControl);

    // У каждой записи свои файлы. Сохранить /api/images/... разрешено только
    // из её прежнего списка, чтобы удаление не затрагивало чужие вложения.
    public static async Task<string?> UpdateGallery(AppDbContext db, List<string> current,
        GalleryRequest request, int limit, CancellationToken cancellation)
    {
        var inputs = request.ImageUrls;
        var files = request.Files;
        if (inputs?.Length > limit || files?.Count > limit)
            return $"Можно прикрепить до {limit} фотографий.";
        if ((inputs?.Count(value => value == "upload") ?? 0) != (files?.Count ?? 0))
            return "Проверьте выбранные файлы и повторите отправку.";
        if (inputs is null) return null;

        var next = new List<string>(inputs.Length);
        var index = 0;
        foreach (var value in inputs)
        {
            if (string.IsNullOrWhiteSpace(value)) return "Укажите адрес фотографии или выберите файл.";
            var input = value.Trim();
            if (value == "upload")
            {
                var file = files![index++];
                if (file.Length is <= 0 or > MaxBytes)
                    return "Размер каждой фотографии должен быть от 1 байта до 5 МБ.";
                var bytes = new byte[(int)file.Length];
                await using var stream = file.OpenReadStream();
                await stream.ReadExactlyAsync(bytes, cancellation);
                var mime = ImageType(bytes);
                if (mime is null || !string.Equals(file.ContentType, mime, StringComparison.OrdinalIgnoreCase))
                    return "Выберите файл PNG, JPEG, GIF или WebP.";
                next.Add(Store(db, mime, bytes));
            }
            else if (current.Contains(input)) next.Add(input);
            else
            {
                if (!TrySetImage(db, null, input, out var saved, out var error)) return error;
                next.Add(saved!);
            }
        }
        if (next.Distinct().Count() != next.Count) return "Эта фотография уже добавлена.";
        foreach (var removed in current.Except(next)) RemoveLocal(db, removed);
        current.Clear();
        current.AddRange(next);
        return null;
    }

    private static string Store(AppDbContext db, string mime, byte[] bytes)
    {
        var image = new UploadedImage { MimeType = mime, Data = bytes };
        db.Images.Add(image);
        return Prefix + image.Id;
    }

    // Внешний адрес открывает браузер. Файлы сохраняются вместе с записью.
    public static bool TrySetImage(AppDbContext db, string? old, string? input, out string? url, out string? error)
    {
        url = string.IsNullOrWhiteSpace(input) ? null : input.Trim();
        error = null;
        if (url == old) return true;
        if (url is not null && url.StartsWith("data:", StringComparison.Ordinal))
        {
            var comma = url.IndexOf(',');
            if (comma is < 1 or > 40 || !url[..comma].EndsWith(";base64", StringComparison.Ordinal))
            {
                error = "Не удалось прочитать изображение.";
                return false;
            }
            if (url.Length - comma - 1 > 4 * ((MaxBytes + 2) / 3))
            {
                error = "Размер изображения не должен превышать 5 МБ.";
                return false;
            }

            var bytes = new byte[(url.Length - comma - 1) / 4 * 3];
            if (!Convert.TryFromBase64Chars(url.AsSpan(comma + 1), bytes, out var size) || size > MaxBytes)
            {
                error = "Не удалось прочитать изображение размером до 5 МБ.";
                return false;
            }

            var mime = ImageType(bytes.AsSpan(0, size));
            if (mime is null || url[..comma] != $"data:{mime};base64")
            {
                error = "Выберите файл PNG, JPEG, GIF или WebP.";
                return false;
            }
            Array.Resize(ref bytes, size);
            url = Store(db, mime, bytes);
        }
        else if (url is not null && !IsWebAddress(url))
        {
            error = "Укажите адрес изображения, начинающийся с https:// или http://.";
            return false;
        }
        RemoveLocal(db, old);
        return true;
    }

    private static string? ImageType(ReadOnlySpan<byte> data)
    {
        if (data.Length < 12) return null;
        if (data[0] == 0x89 && data[1..8].SequenceEqual("PNG\r\n\x1a\n"u8)) return "image/png";
        if (data[0] == 0xff && data[1] == 0xd8 && data[2] == 0xff) return "image/jpeg";
        if (data.StartsWith("GIF87a"u8) || data.StartsWith("GIF89a"u8)) return "image/gif";
        if (data.StartsWith("RIFF"u8) && data[8..12].SequenceEqual("WEBP"u8)) return "image/webp";
        return null;
    }

    public static void RemoveLocal(AppDbContext db, string? url)
    {
        if (url?.StartsWith(Prefix, StringComparison.Ordinal) == true &&
            Guid.TryParse(url[Prefix.Length..], out var key))
            db.Images.Remove(new UploadedImage { Id = key });
    }

    // При каскадном удалении комментариев их фотографии тоже нужно убрать.
    public static void RemovePostImages(AppDbContext db, Post post)
    {
        var comments = db.Comments.Where(c => c.PostId == post.Id)
            .Select(c => c.ImageUrls).AsEnumerable().SelectMany(urls => urls);
        var ids = new HashSet<Guid>();
        foreach (var url in post.ImageUrls.Concat(comments))
            if (url.StartsWith(Prefix, StringComparison.Ordinal) &&
                Guid.TryParse(url[Prefix.Length..], out var key)) ids.Add(key);
        if (ids.Count > 0) db.Images.Where(image => ids.Contains(image.Id)).ExecuteDelete();
    }
}
