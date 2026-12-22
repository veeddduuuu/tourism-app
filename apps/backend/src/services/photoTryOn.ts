import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { GARMENT_REFERENCES } from '@aaroh/shared';
import { z } from 'zod';
import redis from '../db/redis';
import { isOpenRouterConfigured } from './openrouter';

const IMAGE_MODEL = 'google/gemini-3.1-flash-lite-image';
const DAILY_USER_LIMIT = 3;
const DAILY_SERVICE_LIMIT = 10;

const referenceOverrides: Record<string, string> = {
  'paithani-saree': 'D13_PAITHANI_REFERENCE_URL',
  'kanjeevaram-saree': 'D13_SAREE_REFERENCE_URL',
  kurta: 'D13_KURTA_REFERENCE_URL',
};

export function configuredGarmentReferences(env = process.env) {
  return Object.entries(GARMENT_REFERENCES).map(([garmentId, reference]) => {
    const overrideKey = referenceOverrides[garmentId];
    const override = overrideKey ? env[overrideKey]?.trim() : undefined;
    const parsed = z.string().url().startsWith('https://').safeParse(override);
    return {
      garmentId,
      referenceUrl: parsed.success ? parsed.data : reference.referenceUrl,
      guidance: reference.guidance,
      bundled: !parsed.success || parsed.data === reference.referenceUrl,
    };
  });
}

export function photoTryOnOutfits() {
  if (process.env.D13_PHOTO_TRY_ON_ENABLED !== 'true' || !redis || !isOpenRouterConfigured()) return [];
  return configuredGarmentReferences();
}

const garmentAssetDir = join(dirname(require.resolve('@aaroh/shared/package.json')), 'assets', 'garments');

export async function garmentReferenceInput(outfit: ReturnType<typeof configuredGarmentReferences>[number]) {
  if (!outfit.bundled) return outfit.referenceUrl;
  const jpeg = await readFile(join(garmentAssetDir, outfit.garmentId + '.jpg'));
  return 'data:image/jpeg;base64,' + jpeg.toString('base64');
}

export const photoTryOnBody = z.object({
  garmentId: z.string().max(80),
  consent: z.literal(true),
  photo: z.string().max(2_800_000).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/),
});

export async function normalizeTryOnPhoto(photo: string) {
  const image = sharp(Buffer.from(photo.split(',')[1], 'base64'), { limitInputPixels: 16_000_000 });
  const metadata = await image.metadata();
  if (!['jpeg', 'png', 'webp'].includes(metadata.format ?? '') || (metadata.pages ?? 1) > 1) {
    throw new Error('Unsupported photo');
  }
  const { data, info } = await image.rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#fff' }).jpeg({ quality: 85 }).toBuffer({ resolveWithObject: true });
  if (Math.min(info.width, info.height) < 256) throw new Error('Photo too small');
  return 'data:image/jpeg;base64,' + data.toString('base64');
}

export async function reservePhotoTryOn(userId: string) {
  if (!redis) throw new Error('Quota unavailable');
  const day = new Date().toISOString().slice(0, 10);
  return Number(await redis.eval(`
    for i = 1, 2 do
      if tonumber(redis.call('GET', KEYS[i]) or '0') >= tonumber(ARGV[i]) then return 0 end
    end
    for i = 1, 2 do
      if redis.call('INCR', KEYS[i]) == 1 then redis.call('EXPIRE', KEYS[i], 172800) end
    end
    return 1
  `, 2, `d13:{${day}}:user:${userId}`, `d13:{${day}}:total`, DAILY_USER_LIMIT, DAILY_SERVICE_LIMIT)) === 1;
}

export async function generatePhotoTryOn(photo: string, referenceUrl: string, guidance = "") {
  const response = await fetch('https://openrouter.ai/api/v1/images', {
    method: 'POST',
    signal: AbortSignal.timeout(45_000),
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY?.trim()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: IMAGE_MODEL,
      resolution: '1K',
      aspect_ratio: '2:3',
      n: 1,
      provider: { zdr: true, allow_fallbacks: false },
      prompt: [
        'Edit the clothing of the person in the first photo using only the garment in the second image.',
        'Use the second image for clothing only. Do not copy its wearer, background, or other clothing.',
        guidance,
        'Preserve the first person’s face, body shape, pose, framing, lighting, and background.',
      ].filter(Boolean).join(' '),
      input_references: [photo, referenceUrl].map(url => ({ type: 'image_url', image_url: { url } })),
    }),
  });
  if (!response.ok) {
    console.warn('[photo-try-on] image provider returned HTTP', response.status);
    throw new Error('Image provider unavailable');
  }
  const result = await response.json();
  const image = result?.data?.[0]?.b64_json;
  if (typeof image !== 'string' || image.length > 5_000_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(image)) {
    throw new Error('Invalid image response');
  }
  return sharp(Buffer.from(image, 'base64'), { limitInputPixels: 4_000_000 }).jpeg().toBuffer();
}
