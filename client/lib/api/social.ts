import { http, request } from './client';
import { mediaApi } from './media';
import * as db from './mock-data';
import type {
  AppNotification,
  Comment,
  CreatePostInput,
  FeedTab,
  Page,
  Post,
  SearchResults,
  Story,
  StoryRing,
  Topic,
  TrendingTopic,
  UpdateProfileInput,
  User,
  UserSummary,
} from './types';

export const postsApi = {
  /**
   * GET /feed?tab=&cursor=&topic=
   * For You is ranked by the user's topic scores (Backend Stage 3.5); `topic` (a slug) filters to one
   * topic when a chip is selected on Home.
   */
  feed: (tab: FeedTab, cursor?: string | null, topic?: string | null) =>
    request(
      'feed',
      () => http.get<Page<Post>>('/feed', { tab, cursor, topic }),
      () => {
        let source =
          tab === 'friends'
            ? db.posts.filter((p, i) => i % 2 === 0 && p.author.id !== db.me.id)
            : tab === 'shorts'
              ? db.posts.filter((p) =>
                  p.media.some((m) => m.type === 'video' && m.status !== 'processing')
                )
              : db.posts;
        if (topic) source = source.filter((p) => p.topics.some((t) => t.slug === topic));
        else if (tab === 'for-you') source = db.rankForYou(source);
        return db.paginate(source, cursor);
      }
    ),

  /** Uploads the photos or video to Cloudinary (lib/api/media.ts), then POST /posts */
  create: (input: CreatePostInput) =>
    request(
      'feed',
      async () => {
        const media = input.video
          ? [await mediaApi.uploadVideo(input.video.uri, input.video)]
          : await Promise.all(input.imageUris.map((uri) => mediaApi.uploadImage(uri)));
        return http.post<Post>('/posts', {
          caption: input.caption,
          mediaIds: media.map((m) => m.id),
          taggedUserIds: input.taggedUserIds,
          topicIds: input.topicIds,
          location: input.location,
        });
      },
      () => {
        const post: Post = {
          id: db.newId('p'),
          author: db.sum(db.me.id),
          caption: input.caption,
          media: input.video
            ? [
                {
                  id: db.newId('m'),
                  url: input.video.uri,
                  type: 'video',
                  width: input.video.width,
                  height: input.video.height,
                  durationSec: input.video.durationSec,
                  thumbnailUrl: null,
                  status: 'ready',
                },
              ]
            : input.imageUris.map((url, i) => ({
                id: db.newId('m'),
                url,
                type: 'image',
                width: 800,
                height: 600 + i,
              })),
          taggedUsers: input.taggedUserIds.map(db.sum),
          topics: db.topics.filter((t) => input.topicIds.includes(t.id)),
          location: input.location,
          likesCount: 0,
          commentsCount: 0,
          likedByMe: false,
          savedByMe: false,
          viewsCount: input.video ? 0 : undefined,
          createdAt: new Date().toISOString(),
        };
        db.posts.unshift(post);
        return post;
      }
    ),

  /** POST /posts/{id}/view: a Short started playing (the server counts one per person per day) */
  view: (postId: string) =>
    request(
      'feed',
      () => http.post<void>(`/posts/${postId}/view`),
      () => {
        const p = db.posts.find((x) => x.id === postId);
        if (p) p.viewsCount = (p.viewsCount ?? 0) + 1;
      }
    ),

  /** POST /posts/{id}/like  ·  DELETE /posts/{id}/like */
  setLiked: (postId: string, liked: boolean) =>
    request(
      'feed',
      () =>
        liked
          ? http.post<void>(`/posts/${postId}/like`)
          : http.delete<void>(`/posts/${postId}/like`),
      () => {
        const p = db.posts.find((x) => x.id === postId);
        if (p && p.likedByMe !== liked) {
          p.likedByMe = liked;
          p.likesCount += liked ? 1 : -1;
          db.bumpTopics(p, liked ? db.WEIGHTS.like : -db.WEIGHTS.like); // server does this in AffinityService
        }
      }
    ),

  /** POST /posts/{id}/save  ·  DELETE /posts/{id}/save  (bookmarks → profile "Wishlists" tab) */
  setSaved: (postId: string, saved: boolean) =>
    request(
      'feed',
      () =>
        saved
          ? http.post<void>(`/posts/${postId}/save`)
          : http.delete<void>(`/posts/${postId}/save`),
      () => {
        const p = db.posts.find((x) => x.id === postId);
        if (p) p.savedByMe = saved;
      }
    ),

  /** GET /posts/{id}/comments: top-level comments only */
  comments: (postId: string, cursor?: string | null) =>
    request(
      'comments',
      () => http.get<Page<Comment>>(`/posts/${postId}/comments`, { cursor }),
      () =>
        db.paginate(
          db.comments.filter((c) => c.parentId === null),
          cursor,
          20
        )
    ),

  /** GET /comments/{id}/replies */
  replies: (commentId: string) =>
    request(
      'comments',
      () => http.get<Comment[]>(`/comments/${commentId}/replies`),
      () => db.comments.filter((c) => c.parentId === commentId)
    ),

  /** POST /posts/{id}/comments { body, parentId } */
  addComment: (postId: string, body: string, parentId: string | null = null) =>
    request(
      'comments',
      () => http.post<Comment>(`/posts/${postId}/comments`, { body, parentId }),
      () => {
        const c: Comment = {
          id: db.newId('c'),
          postId,
          parentId,
          author: db.sum(db.me.id),
          body,
          likesCount: 0,
          repliesCount: 0,
          likedByMe: false,
          createdAt: new Date().toISOString(),
        };
        db.comments.unshift(c);
        const post = db.posts.find((x) => x.id === postId);
        if (post) db.bumpTopics(post, db.WEIGHTS.comment);
        const parent = parentId && db.comments.find((x) => x.id === parentId);
        if (parent) parent.repliesCount += 1;
        return c;
      }
    ),

  /** DELETE /posts/{id} (your own posts) */
  remove: (postId: string) =>
    request(
      'feed',
      () => http.delete<void>(`/posts/${postId}`),
      () => {
        const i = db.posts.findIndex((x) => x.id === postId);
        if (i >= 0) db.posts.splice(i, 1);
      }
    ),

  /** POST /comments/{id}/like  ·  DELETE /comments/{id}/like */
  setCommentLiked: (commentId: string, liked: boolean) =>
    request(
      'comments',
      () =>
        liked
          ? http.post<void>(`/comments/${commentId}/like`)
          : http.delete<void>(`/comments/${commentId}/like`),
      () => {
        const c = db.comments.find((x) => x.id === commentId);
        if (c && c.likedByMe !== liked) {
          c.likedByMe = liked;
          c.likesCount += liked ? 1 : -1;
        }
      }
    ),

  /** DELETE /comments/{id} (yours, or any on your post) */
  removeComment: (commentId: string) =>
    request(
      'comments',
      () => http.delete<void>(`/comments/${commentId}`),
      () => {
        const i = db.comments.findIndex((x) => x.id === commentId);
        if (i >= 0) db.comments.splice(i, 1);
      }
    ),

  /** GET /users/{id}/posts?tab=posts|tagged|wishlist */
  byUser: (userId: string, tab: 'posts' | 'tagged' | 'wishlist' = 'posts') =>
    request(
      'feed',
      () => http.get<Page<Post>>(`/users/${userId}/posts`, { tab }),
      () => {
        const id = userId === 'me' ? db.me.id : userId;
        const list =
          tab === 'posts'
            ? db.posts.filter((p) => p.author.id === id)
            : tab === 'tagged'
              ? db.posts.filter((p, i) => p.author.id !== id && i % 5 === 1)
              : db.posts.filter((p) => p.savedByMe);
        return db.paginate(list, null, 20);
      }
    ),
};

export const topicsApi = {
  /** GET /topics: the fixed topic list (cache it, it rarely changes) */
  list: () =>
    request(
      'topics',
      () => http.get<Topic[]>('/topics'),
      () => db.topics
    ),

  /** GET /users/me/interests → topic ids the user picked */
  myInterests: () =>
    request(
      'topics',
      () => http.get<number[]>('/users/me/interests'),
      () => [...db.pickedTopics]
    ),

  /** PUT /users/me/interests { topicIds } */
  setInterests: (topicIds: number[]) =>
    request(
      'topics',
      () => http.put<void>('/users/me/interests', { topicIds }),
      () => {
        const wanted = new Set(topicIds);
        for (const id of [...db.pickedTopics]) {
          if (!wanted.has(id)) {
            db.pickedTopics.delete(id);
            db.topicScores.set(id, Math.max(0, (db.topicScores.get(id) ?? 0) - db.WEIGHTS.picked));
          }
        }
        for (const id of wanted) {
          if (!db.pickedTopics.has(id)) {
            db.pickedTopics.add(id);
            db.topicScores.set(
              id,
              Math.min(db.WEIGHTS.max, (db.topicScores.get(id) ?? 0) + db.WEIGHTS.picked)
            );
          }
        }
      }
    ),

  /** POST /posts/{id}/not-interested: lowers the score of the post's topics */
  notInterested: (postId: string) =>
    request(
      'topics',
      () => http.post<void>(`/posts/${postId}/not-interested`),
      () => {
        const p = db.posts.find((x) => x.id === postId);
        if (p) db.bumpTopics(p, db.WEIGHTS.notInterested);
      }
    ),

  /** POST /posts/{id}/share: sharing counts as strong interest */
  shared: (postId: string) =>
    request(
      'topics',
      () => http.post<void>(`/posts/${postId}/share`),
      () => {
        const p = db.posts.find((x) => x.id === postId);
        if (p) db.bumpTopics(p, db.WEIGHTS.share);
      }
    ),
};

export const storiesApi = {
  /** GET /stories: who has an active story (the round avatars on Home) */
  rings: () =>
    request(
      'stories',
      () => http.get<StoryRing[]>('/stories'),
      () => db.storyRings
    ),
  /** GET /stories/{userId} */
  forUser: (userId: string) =>
    request(
      'stories',
      () => http.get<Story[]>(`/stories/${userId}`),
      () => db.storiesFor(userId)
    ),

  /** Uploads the photo, then POST /stories { mediaId, caption }: up for 24 hours */
  create: (imageUri: string, caption = '') =>
    request(
      'stories',
      async () => {
        const media = await mediaApi.uploadImage(imageUri);
        return http.post<Story>('/stories', { mediaId: media.id, caption });
      },
      (): Story => ({
        id: db.newId('s'),
        author: db.sum(db.me.id),
        media: { id: db.newId('m'), url: imageUri, type: 'image', width: 1080, height: 1920 },
        caption,
        createdAt: new Date().toISOString(),
      })
    ),
};

export const usersApi = {
  /** GET /users/{id} ("me" is allowed) */
  get: (id: string) =>
    request(
      'users',
      () => http.get<User>(`/users/${id}`),
      () => (id === 'me' ? db.me : db.byId(id))
    ),

  /** PATCH /users/me */
  update: (patch: UpdateProfileInput) =>
    request(
      'users',
      () => http.patch<User>('/users/me', patch),
      () => Object.assign(db.me, patch)
    ),

  /** POST /users/{id}/follow  ·  DELETE /users/{id}/follow */
  setFollowing: (id: string, follow: boolean) =>
    request(
      'users',
      () =>
        follow ? http.post<void>(`/users/${id}/follow`) : http.delete<void>(`/users/${id}/follow`),
      () => {
        const u = db.byId(id);
        u.isFollowing = follow;
        u.followersCount += follow ? 1 : -1;
      }
    ),

  /** GET /users/suggested: "Who to follow" */
  suggested: () =>
    request(
      'users',
      () => http.get<(UserSummary & { isFollowing: boolean })[]>('/users/suggested'),
      () => db.users.slice(2, 5).map((u) => ({ ...db.sum(u.id), isFollowing: u.isFollowing }))
    ),

  /** DELETE /users/me */
  deleteAccount: () =>
    request(
      'users',
      () => http.delete<void>('/users/me'),
      () => undefined
    ),
};

export const searchApi = {
  /** GET /search?q=&type=all|users|posts */
  search: (q: string, type: 'all' | 'users' | 'posts' = 'all') =>
    request(
      'search',
      () => http.get<SearchResults>('/search', { q, type }),
      () => {
        const needle = q.trim().toLowerCase();
        const matchedUsers = db.users
          .filter((u) => u.id !== db.me.id)
          .filter(
            (u) =>
              !needle ||
              u.displayName.toLowerCase().includes(needle) ||
              u.username.toLowerCase().includes(needle)
          );
        return {
          users: (matchedUsers.length ? matchedUsers : db.users.slice(1)).map((u) => ({
            ...db.sum(u.id),
            isFollowing: u.isFollowing,
          })),
          posts: type === 'users' ? [] : db.posts.slice(0, 4),
        };
      }
    ),
  /**
   * POST /search/recent {q}: save a search the user actually committed to (pressed search, or opened
   * a result). Never on every keystroke, or "Jollo", "Jollof" and "Jollof r" all end up in the list.
   */
  remember: (q: string) =>
    request(
      'search',
      () => http.post<void>('/search/recent', { q }),
      () => {
        const term = q.trim();
        if (term.length < 2) return;
        const i = db.recentSearches.indexOf(term);
        if (i >= 0) db.recentSearches.splice(i, 1);
        db.recentSearches.unshift(term);
        db.recentSearches.splice(8);
      }
    ),
  /** GET /search/recent */
  recent: () =>
    request(
      'search',
      () => http.get<string[]>('/search/recent'),
      () => db.recentSearches
    ),
  /** GET /trending */
  trending: () =>
    request(
      'search',
      () => http.get<TrendingTopic[]>('/trending'),
      () => db.trending
    ),
};

export const notificationsApi = {
  /** GET /notifications?cursor= */
  list: (cursor?: string | null) =>
    request(
      'notifications',
      () => http.get<Page<AppNotification>>('/notifications', { cursor }),
      () => db.paginate(db.notifications, cursor, 50)
    ),
  /** POST /notifications/read-all */
  markAllRead: () =>
    request(
      'notifications',
      () => http.post<void>('/notifications/read-all'),
      () => db.notifications.forEach((n) => (n.read = true))
    ),
};
