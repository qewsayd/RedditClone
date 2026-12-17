using Microsoft.IdentityModel.Tokens;
using RedditClone.API.Models;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;

namespace RedditClone.API.Data;

public sealed class AccessTokens
{
    private readonly SymmetricSecurityKey _key;
    private readonly string _issuer;
    private readonly string _audience;

    public AccessTokens(IConfiguration config, string root)
    {
        _issuer = config["Jwt:Issuer"] ?? "RedditClone";
        _audience = config["Jwt:Audience"] ?? "RedditClone";
        var secret = config["Jwt:Key"];
        var bytes = string.IsNullOrWhiteSpace(secret) ? GetLocalKey(root) : Encoding.UTF8.GetBytes(secret);
        if (bytes.Length < 32)
            throw new InvalidOperationException("Для Jwt__Key нужен ключ длиной не менее 32 байт.");
        _key = new SymmetricSecurityKey(bytes);
    }

    private static byte[] GetLocalKey(string root)
    {
        var path = Path.Combine(root, "App_Data", "token.key");
        if (!File.Exists(path))
        {
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            using var stream = new FileStream(path, FileMode.CreateNew, FileAccess.Write, FileShare.None);
            stream.Write(RandomNumberGenerator.GetBytes(64));
        }
        return File.ReadAllBytes(path);
    }

    public TokenValidationParameters Validation => new()
    {
        ValidateIssuer = true, ValidIssuer = _issuer,
        ValidateAudience = true, ValidAudience = _audience,
        ValidateIssuerSigningKey = true, IssuerSigningKey = _key,
        ValidateLifetime = true, ClockSkew = TimeSpan.FromSeconds(15),
        ValidAlgorithms = new[] { SecurityAlgorithms.HmacSha256 }
    };

    public string Create(User user)
    {
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Name, user.Username)
        };
        var token = new JwtSecurityToken(_issuer, _audience, claims, expires: DateTime.UtcNow.AddDays(1),
            signingCredentials: new SigningCredentials(_key, SecurityAlgorithms.HmacSha256));
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
