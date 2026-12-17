using Microsoft.AspNetCore.Mvc.Formatters;
using Microsoft.AspNetCore.Mvc.ModelBinding.Validation;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace RedditClone.API.Data;

public abstract record GalleryRequest
{
    // Отсутствие поля при редактировании сохраняет фотографии, [] удаляет все.
    public string?[]? ImageUrls { get; init; }

    [JsonIgnore, ValidateNever]
    public IFormFileCollection? Files { get; set; }
}

// У публикаций и комментариев один контракт для JSON и формы с файлами.
// В поле payload передаётся тот же JSON, а каждому "upload" в списке
// соответствует очередной файл формы. Ссылки и файлы можно чередовать.
public sealed class GalleryFormFormatter : InputFormatter
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public GalleryFormFormatter() => SupportedMediaTypes.Add("multipart/form-data");

    protected override bool CanReadType(Type type) => typeof(GalleryRequest).IsAssignableFrom(type);

    public override async Task<InputFormatterResult> ReadRequestBodyAsync(InputFormatterContext context)
    {
        try
        {
            var form = await context.HttpContext.Request.ReadFormAsync(context.HttpContext.RequestAborted);
            if (form["payload"].Count == 1 && form["payload"][0] is { Length: > 0 and <= 200_000 } payload &&
                JsonSerializer.Deserialize(payload, context.ModelType, Json) is GalleryRequest request)
            {
                request.Files = form.Files;
                return InputFormatterResult.Success(request);
            }
        }
        catch (Exception e) when (e is InvalidDataException or JsonException)
        {
            // Неполная форма или некорректный JSON.
        }
        context.ModelState.TryAddModelError(context.ModelName, "Не удалось прочитать форму.");
        return InputFormatterResult.Failure();
    }
}
