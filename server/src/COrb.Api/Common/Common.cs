public record Page<T>(IReadOnlyList<T> Items, string? NextCursor);

public record UserSummaryDto(
    Guid Id, 
    string DisplayName, 
    string Username,
    string? AvatarUrl,
    bool IsVerified
    );