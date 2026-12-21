/**
 * Puts the Tea logo (assets/tea-mark.png) on your Cloudinary account so emails can show it as a normal
 * web image instead of an attachment. Run it once; running it again replaces the same file.
 *
 *   npm run email:logo
 *
 * Then add the address it prints to api/.env as EMAIL_LOGO_URL and restart the API.
 */
import { fileURLToPath } from 'node:url';
import { v2 as cloudinary } from 'cloudinary';
import { config } from '../src/config';

if (!config.cloudinary.enabled) {
  console.log(
    'Cloudinary is not set up in api/.env (CLOUDINARY_*), so there is nowhere to put the logo.'
  );
  process.exit(1);
}
cloudinary.config({
  cloud_name: config.cloudinary.cloudName,
  api_key: config.cloudinary.apiKey,
  api_secret: config.cloudinary.apiSecret,
  secure: true,
});

const file = fileURLToPath(new URL('../assets/tea-mark.png', import.meta.url));
const result = await cloudinary.uploader
  .upload(file, {
    public_id: `${config.cloudinary.folder}/email/tea-mark`,
    overwrite: true,
    invalidate: true,
    resource_type: 'image',
  })
  .catch((err: { message?: string; http_code?: number }) => {
    const reason = err?.message ?? String(err);
    console.log(`Cloudinary refused the upload: ${reason}`);
    if (/cloud_name/i.test(reason)) {
      console.log(
        'CLOUDINARY_CLOUD_NAME in api/.env is not a Cloudinary account. Copy the right one from the\n' +
          'Cloudinary console (Dashboard: "Cloud name"), with the API key and secret shown next to it.'
      );
    } else if (err?.http_code === 401) {
      console.log(
        'Check CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in api/.env against the Cloudinary console.'
      );
    }
    process.exit(1);
  });
// without the version number in it, the address stays the same if you upload a new logo later
const url = result.secure_url.replace(/\/v\d+\//, '/');
console.log(
  `Logo uploaded. Add this line to api/.env, then restart the API:\n\nEMAIL_LOGO_URL=${url}\n`
);
