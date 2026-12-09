using Microsoft.AspNetCore.Mvc;

namespace COrb.Api.Controllers;

public record TrendingTopicDto(string Id, string Title, string Subtitle, string? ThumnailUrl);

public record UserResultDto(Guid Id, string DisplayName, string Username, string? AvatarUrl, bool IsFollowing);

public record SearchResultDto(List<UserResultDto>Users, List<object> Posts);

[ApiController]
[Route("api/v1")]

public class SearchController : ControllerBase
{
    [HttpGet("trending")]
    public List<TrendingTopicDto> Trending() => [
        new("t-1", "Jollof Rice Recipe", "Trending in Nigeria", null),
        new("t-2", "Super Eagles", "Sports", null),
    ];

    [HttpGet("search/recent")]
    public List<string> Recent() => ["Afrobeats", "Lagos traffic"];

    [HttpGet("search")]
    public SearchResultDto Search(string q, string type = "all") => 
        new([new(Guid.NewGuid(), $"Result for {q}", "result", null, false)], []);
}
