/**
 * Single import point for screens:  import { api } from '@/lib/api';
 *   const { data } = useQuery({ queryKey: ['feed', tab], queryFn: () => api.posts.feed(tab) });
 */
import { authApi } from './auth';
import { chatApi } from './chat';
import { mediaApi } from './media';
import { rewardsApi } from './rewards';
import { notificationsApi, postsApi, searchApi, storiesApi, topicsApi, usersApi } from './social';

export const api = {
  auth: authApi,
  posts: postsApi,
  topics: topicsApi,
  stories: storiesApi,
  users: usersApi,
  search: searchApi,
  notifications: notificationsApi,
  chat: chatApi,
  media: mediaApi,
  rewards: rewardsApi,
};

export { ApiError, USE_MOCKS } from './client';
export type * from './types';
