using Microsoft.AspNetCore.Identity;

namespace COrb.Api.Domain;

public class AppUser : IdentityUser<Guid>
{
    public AppUser () => Id = Guid.CreateVersion7();
    public string DisplayName {get; set;} = "";
    public string? AvatarUrl {get; set;}
    public string? CoverUrl {get; set;}
    public string? Bio {get; set;}
    public string? Location {get; set;}
    public string? Website {get; set;}
    public bool IsVerified {get; set;}
    public int FollowersCount {get; set;}
    public int FollowingCount {get; set;}
    public int Points {get; set;}
    public bool NeedsOnboarding {get; set;}
    public DateTimeOffset CreatedAt {get; set;} = DateTimeOffset.UtcNow;
}

public class Post
{
    public Guid Id {get; set;} = Guid.CreateVersion7();
    public Guid AuthorId {get; set;}
    public AppUser Author {get; set;} = null!;
    public string Caption {get; set;} = "";
    public string? Location {get; set;}
    public List <PostMedia> Media{get; set;} = [];
    public List <PostMention> Mentions{get; set;} = [];
    public List <PostLike> Likes{get; set;} = [];
    public int LikesCount {get; set;}
    public int CommentCount {get; set;}
    public DateTimeOffset CreatedAt {get; set;} = DateTimeOffset.UtcNow;
}

public class PostMedia
{
    public Guid Id {get; set;} = Guid.CreateVersion7();
    public Guid PostId {get; set;}
    public Guid OwnerId {get; set;}
    public required string Url {get; set;}
    public string Type {get; set;} = "image";
    public int Width {get; set;}
    public int Height {get; set;}
    public int Position {get; set;}
}

public class PostLike
{
    public Guid PostId {get; set;}
    public Guid UserId {get; set;}
    public DateTimeOffset CreatedAt {get; set;} = DateTimeOffset.UtcNow;
    
}

public class PostMention
{
    public Guid PostId {get; set;}
    public Guid UserId {get; set;}
    public AppUser User {get; set;} = null!;

}

public class Follow
{
    public Guid FollowerId {get; set;}
    public Guid FolloweeId {get; set;}
    public DateTimeOffset CreatedAt {get; set;} = DateTimeOffset.UtcNow;
}