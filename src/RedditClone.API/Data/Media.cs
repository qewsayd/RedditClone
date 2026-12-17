using RedditClone.API.Models;

namespace RedditClone.API.Data;

public static class Media
{
    private const int MaxBytes = 5 * 1024 * 1024;
    private const string Prefix = "/api/images/";

    public static bool IsWebAddress(string value) =>
        value.Length <= 2048 &&
        Uri.TryCreate(value, UriKind.Absolute, out var url) &&
        (url.Scheme == Uri.UriSchemeHttps || url.Scheme == Uri.UriSchemeHttp) &&
        !string.IsNullOrEmpty(url.Host) && string.IsNullOrEmpty(url.UserInfo) &&
        !value.Any(char.IsControl);

    // Адрес из внешнего источника открывает браузер. Локальный файл хранится в той же
    // транзакции SQLite, что и публикация или аватар, без временных файлов на сервере.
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
            var image = new UploadedImage { MimeType = mime, Data = bytes };
            db.Images.Add(image);
            url = Prefix + image.Id;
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
}
