namespace RedditClone.API.Models;

public class UploadedImage
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string MimeType { get; set; } = string.Empty;
    public byte[] Data { get; set; } = Array.Empty<byte>();
}
