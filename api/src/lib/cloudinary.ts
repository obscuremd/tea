import { v2 as cloudinary } from 'cloudinary';
import type { MediaUploadSignature } from '@contract/api-types';
import { config } from '../config';
import { HttpError } from './errors';

if (config.cloudinary.enabled) {
  cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key: config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
    secure: true,
  });
}

function ensureEnabled() {
  if (!config.cloudinary.enabled) {
    throw new HttpError(
      503,
      'Uploads are switched off on this server (Cloudinary is not set up).',
      'uploads_disabled'
    );
  }
}

/**
 * Signs an upload so the app can send the file straight to Cloudinary. Only the fields we sign
 * (timestamp + folder) are accepted, so nobody can upload into another folder with our key.
 */
export function signUpload(userId: string, type: 'image' | 'video'): MediaUploadSignature {
  ensureEnabled();
  const timestamp = Math.round(Date.now() / 1000);
  const folder = `${config.cloudinary.folder}/${userId}`;
  const signature = cloudinary.utils.api_sign_request(
    { timestamp, folder },
    config.cloudinary.apiSecret
  );
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${config.cloudinary.cloudName}/${type}/upload`,
    fields: { api_key: config.cloudinary.apiKey, timestamp, signature, folder },
  };
}

/** Cloudinary signs its upload response; checking it proves the file really was uploaded with our key. */
export function verifyUpload(publicId: string, version: number, signature: string) {
  ensureEnabled();
  const expected = cloudinary.utils.api_sign_request(
    { public_id: publicId, version },
    config.cloudinary.apiSecret
  );
  return expected === signature;
}

/** Delivery URLs: auto format/quality for images; MP4 + a poster frame for videos. */
export function deliveryUrls(publicId: string, type: 'image' | 'video') {
  if (type === 'image') {
    return {
      url: cloudinary.url(publicId, { secure: true, fetch_format: 'auto', quality: 'auto' }),
      thumbnailUrl: null,
    };
  }
  return {
    url: cloudinary.url(publicId, {
      secure: true,
      resource_type: 'video',
      quality: 'auto',
      format: 'mp4',
    }),
    thumbnailUrl: cloudinary.url(publicId, {
      secure: true,
      resource_type: 'video',
      format: 'jpg',
      start_offset: 0,
    }),
  };
}

export async function destroy(publicId: string, type: 'image' | 'video') {
  if (!config.cloudinary.enabled) return;
  await cloudinary.uploader.destroy(publicId, { resource_type: type }).catch(() => undefined);
}
