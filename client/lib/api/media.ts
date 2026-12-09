import { Platform } from 'react-native';
import { ApiError, http, request } from './client';
import * as db from './mock-data';
import type { Media, MediaUploadSignature, RegisterMediaInput } from './types';

/** The fields of Cloudinary's upload response we use. */
type CloudinaryResult = {
  public_id: string;
  version: number;
  signature: string;
  width?: number;
  height?: number;
  duration?: number;
};

const mimeFor = (uri: string, type: 'image' | 'video') => {
  const ext = uri.split('?')[0]?.split('.').pop()?.toLowerCase();
  if (type === 'video') return ext === 'mov' ? 'video/quicktime' : 'video/mp4';
  return ext === 'png'
    ? 'image/png'
    : ext === 'webp'
      ? 'image/webp'
      : ext === 'heic'
        ? 'image/heic'
        : 'image/jpeg';
};

/**
 * Uploads one local file (from the photo picker) and returns a Media record:
 *   1. POST /media/sign      → permission to upload into our Cloudinary folder
 *   2. POST to Cloudinary    → the file goes straight there, not through our API
 *   3. POST /media           → the API checks Cloudinary's signature and stores the record
 */
async function uploadFile(uri: string, type: 'image' | 'video'): Promise<Media> {
  const ticket = await http.post<MediaUploadSignature>('/media/sign', { type });
  const form = new FormData();
  const name =
    uri.split('/').pop()?.split('?')[0] || (type === 'video' ? 'video.mp4' : 'photo.jpg');
  if (Platform.OS === 'web') {
    form.append('file', await (await fetch(uri)).blob(), name);
  } else {
    // React Native's FormData takes { uri, name, type } for files
    form.append('file', { uri, name, type: mimeFor(uri, type) } as unknown as Blob);
  }
  for (const [k, v] of Object.entries(ticket.fields)) form.append(k, String(v));

  let res: Response;
  try {
    res = await fetch(ticket.uploadUrl, { method: 'POST', body: form });
  } catch {
    throw new ApiError(
      0,
      'The upload failed. Check your connection and try again.',
      'upload_network'
    );
  }
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new ApiError(
      res.status,
      err?.error?.message ?? 'The upload failed. Try again.',
      'upload_failed'
    );
  }
  const result = (await res.json()) as CloudinaryResult;
  const input: RegisterMediaInput = {
    publicId: result.public_id,
    version: result.version,
    signature: result.signature,
    type,
    width: Math.round(result.width ?? 0),
    height: Math.round(result.height ?? 0),
    durationSec: type === 'video' ? (result.duration ?? null) : null,
  };
  return http.post<Media>('/media', input);
}

export const mediaApi = {
  /** Upload a photo (posts, stories, avatars, covers). */
  uploadImage: (uri: string) =>
    request(
      'media',
      () => uploadFile(uri, 'image'),
      (): Media => ({ id: db.newId('m'), url: uri, type: 'image', width: 1080, height: 1350 })
    ),

  /** Upload a video (Shorts, up to 60 seconds). */
  uploadVideo: (uri: string, meta: { width: number; height: number; durationSec: number }) =>
    request(
      'media',
      () => uploadFile(uri, 'video'),
      (): Media => ({
        id: db.newId('m'),
        url: uri,
        type: 'video',
        width: meta.width,
        height: meta.height,
        durationSec: meta.durationSec,
        thumbnailUrl: null,
        status: 'ready',
      })
    ),
};
