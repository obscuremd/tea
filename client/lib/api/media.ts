import { Platform } from 'react-native';
import { ApiError, http, request } from './client';
import * as db from './mock-data';
import type { Media, MediaUploadSignature, RegisterMediaInput } from './types';

/**
 * The biggest files Cloudinary's free plan takes. Anything bigger gets cut off part-way through the upload,
 * which on a phone looks like a network error, so the app checks before it starts.
 */
export const MEDIA_LIMITS = { videoMB: 100, photoMB: 10 } as const;

/** Why a picked file can't be uploaded (too big), or null if it's fine. */
export function tooLargeReason(asset: { type?: string | null; fileSize?: number }) {
  if (!asset.fileSize) return null; // size unknown: let Cloudinary decide
  const isVideo = asset.type === 'video';
  const limit = isVideo ? MEDIA_LIMITS.videoMB : MEDIA_LIMITS.photoMB;
  const mb = asset.fileSize / (1024 * 1024);
  if (mb <= limit) return null;
  return isVideo
    ? `This video is ${Math.round(mb)} MB. Shorts can be up to ${limit} MB, so trim it or pick a shorter clip.`
    : `This photo is ${Math.round(mb)} MB. Photos can be up to ${limit} MB.`;
}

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
 * POSTs a form with XMLHttpRequest rather than fetch. Expo replaces fetch with its own, which can only send
 * files already loaded into memory ("Unsupported FormDataPart implementation" for { uri } files). React
 * Native's XMLHttpRequest hands { uri, name, type } files to the phone, which streams them from disk, so
 * a big video never has to fit in the app's memory.
 */
function postForm(url: string, form: FormData) {
  return new Promise<{ status: number; body: unknown }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.onload = () => {
      let body: unknown = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        // not JSON (e.g. a proxy's error page): the status code still says what happened
      }
      resolve({ status: xhr.status, body });
    };
    xhr.onerror = () => reject(new Error(`network error (status ${xhr.status})`));
    xhr.ontimeout = () => reject(new Error('timed out'));
    xhr.send(form);
  });
}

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

  let res: { status: number; body: unknown };
  try {
    res = await postForm(ticket.uploadUrl, form);
  } catch (e) {
    if (__DEV__) console.warn(`Upload to Cloudinary failed (${type}):`, e);
    throw new ApiError(
      0,
      type === 'video'
        ? "The video didn't finish uploading. Check your connection (Wi-Fi is best for videos) and try again."
        : 'The upload failed. Check your connection and try again.',
      'upload_network'
    );
  }
  if (res.status < 200 || res.status >= 300) {
    const err = res.body as { error?: { message?: string } } | null;
    throw new ApiError(
      res.status,
      err?.error?.message ?? 'The upload failed. Try again.',
      'upload_failed'
    );
  }
  const result = res.body as CloudinaryResult;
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
