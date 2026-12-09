/**
 * Shapes of the data the API sends and receives. They live in api/contract/api-types.ts, the one contract
 * the app, the website and the Express API all use; this file re-exports them for the app.
 *
 * Type-only: Babel removes these lines when bundling, so Metro never has to reach outside client/.
 */
export type {
  AppNotification,
  AuthResponse,
  AuthTokens,
  Badge,
  Comment,
  Conversation,
  DateString,
  FeedTab,
  ID,
  Media,
  MediaUploadSignature,
  Message,
  NotificationType,
  OnboardingInput,
  OtpPurpose,
  Page,
  Post,
  Problem,
  Rank,
  RegisterMediaInput,
  RewardsSummary,
  SearchResults,
  ServerToClientEvents,
  Story,
  StoryRing,
  Topic,
  TrendingTopic,
  UpdateProfileInput,
  User,
  UserSummary,
} from '../../../api/contract/api-types';

/**
 * What the composer hands to api.posts.create: local files from the picker. The API layer uploads them
 * to Cloudinary first, then sends the media ids (shared CreatePostInput).
 */
export type CreatePostInput = {
  caption: string;
  imageUris: string[];
  /** a Short: one local video (≤ 60 s) instead of images */
  video?: { uri: string; width: number; height: number; durationSec: number } | null;
  taggedUserIds: string[];
  topicIds: number[];
  location: string | null;
};
