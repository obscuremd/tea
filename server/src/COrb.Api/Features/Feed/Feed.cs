using System.Linq.Expressions;
using COrb.Api.Data;
using COrb.Api.Domain;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace COrb.Api.Features.Feed;

public record MediaDto(
    Guid Id,
    string Url,
    string Type,
    int Width, 
    int Height
);

public record PostDto(
    Guid Id,
    UserSummaryDto Author,
    string Caption,
    List<MediaDto> Media,
    List<UserSummaryDto> TaggedUsers,
    string? Location, 
    int LikesCount,
    int CommentsCount,
    bool LikedByMe,
    DateTimeOffset CreatedAt
)
{
    public static Expression<Func <Post, PostDto>> Projection(Guid? me) => p => new PostDto(
        p.Id,
        new UserSummaryDto(
            p.Author.Id, 
            p.Author.DisplayName,
            p.Author.UserName!,
            p.Author.AvatarUrl,
            p.Author.IsVerified
            ),
        p.Caption,
        p.Media
            .OrderBy(m => m.Position)
            .Select(m => new MediaDto(
                m.Id,
                m.Url,
                m.Type,
                m.Height,
                m.Width
            )).ToList(),
        p.Mentions.Select(t => new UserSummaryDto(
            t.User.Id, 
            t.User.DisplayName,
            t.User.UserName!,
            t.User.AvatarUrl,
            t.User.IsVerified
        )).ToList(),
        p.Location,
        p.LikesCount,
        p.CommentCount,
        me != null && p.Likes.Any(l => l.UserId == me),
        p.CreatedAt
    );
}

public record CreatePostRequet(
    string Caption, 
    List<Guid> MediaIds, 
    List<Guid> TaggedUserIds, 
    string? Location
    );

[ApiController]
[Route("api/v1")]
public class FeedController(AppDbContext db):ControllerBase
{
    private Guid? CurrentUserId => db.Users.Select(u => (Guid?)u.Id).FirstOrDefault();

    [HttpGet("feed")]
    public async Task<Page<PostDto>> GetFeed(string tab ="for-you", string? cursor= null, int limit = 10)
    {
        var me = CurrentUserId;
        var query = db.Posts.AsNoTracking();

        if (tab == "friends" && me is not null)
            query = query.Where(p => db.Follows.Any(f => f.FollowerId == me  && f.FolloweeId == p.AuthorId));
        if (tab == "shorts")
            query = query.Where(p => p.Media.Any(m => m.Type == "video"));
        if(DateTimeOffset.TryParse(cursor, out var olderThan))
            query = query.Where(p => p.CreatedAt < olderThan);

        var rows = await query
                .OrderByDescending(p => p.CreatedAt)
                .Take(limit + 1)
                .Select(PostDto.Projection(me))
                .ToListAsync();

        var hasMore = rows.Count > limit;
        var items = rows.TakeLast(limit).ToList();
        return new Page<PostDto>(items, hasMore ? items[^1].CreatedAt.ToString("O") : null);
    }

    [HttpPost("posts")]
    public async Task<ActionResult<PostDto>> Create(CreatePostRequet req)
    {
        var me = CurrentUserId.Value;
        var post = new Post{
            AuthorId = me, 
            Caption = req.Caption.Trim(),
            Location = req.Location
            } ;
        db.Posts.Add(post);

        var media = await db.Media.Where(m => req.MediaIds.Contains(m.Id) && m.OwnerId == me).ToListAsync();
        
        for (var i = 0; i < media.Count; i++)
        {
            media[i].PostId = post.Id; media[i].Position = i;
        }

        foreach(var uid in req.TaggedUserIds.Distinct().Take(15))
            db.PostMentions.Add(new PostMention{PostId = post.Id, UserId = uid});

        await db.SaveChangesAsync();
        return await db.Posts.Where(p => p.Id == post.Id).Select(PostDto.Projection(me)).SingleAsync();

    }

    [HttpPost("posts/{id:guid}/like")]
    public async Task<IActionResult> Like(Guid id)
    {
        var me = CurrentUserId!.Value;
        if(await db.PostLikes.AnyAsync(l => l.PostId == id && l.UserId == me))
            return NoContent();

        db.PostLikes.Add(new PostLike {PostId = id, UserId = me});
        await db.SaveChangesAsync();

        await db.Posts.Where(p => p.Id == id).ExecuteUpdateAsync(s => s.SetProperty(p => p.LikesCount, p => p.LikesCount + 1));
        return NoContent();
    }

    [HttpDelete("posts/{id:guid}/like")]
    public async Task<IActionResult> Unlike(Guid id)
    {
        var me = CurrentUserId!.Value;
        var removed = await db.PostLikes.Where(l => l.PostId == id && l.UserId == me).ExecuteDeleteAsync();
        if(removed > 0)
            await db.Posts.Where(p => p.Id == id).ExecuteUpdateAsync(s => s.SetProperty(p => p.LikesCount, p => p.LikesCount - 1));

        return NoContent();

    }

    
}