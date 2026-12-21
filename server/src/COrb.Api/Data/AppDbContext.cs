using COrb.Api.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace COrb.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext>options):IdentityDbContext<AppUser, IdentityRole<Guid>, Guid>(options)
{
    public DbSet<Post> Posts => Set<Post>();
    public DbSet<PostMedia> Media => Set<PostMedia>();
    public DbSet<PostLike> PostLikes =>Set<PostLike>();
    public DbSet<PostMention> PostMentions => Set<PostMention>();
    public DbSet<Follow> Follows => Set<Follow>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        builder.Entity<PostLike>().HasKey(x => new {x.PostId, x.UserId});

        builder.Entity<PostMention>().HasKey(x => new {x.PostId, x.UserId});

        builder.Entity<Follow>().HasKey(x => new {x.FollowerId, x.FolloweeId});

        builder.Entity<Follow>().HasIndex(x => x.FolloweeId);

        builder.Entity<Post>().HasIndex(p => p.CreatedAt);

        builder.Entity<Post>().HasIndex(p => new { p.AuthorId, p.CreatedAt});

        builder.Entity<Post>().Property(p => p.Caption).HasMaxLength(2200);
    }
}