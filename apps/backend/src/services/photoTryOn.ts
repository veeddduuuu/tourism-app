import sharp from 'sharp';
import { z } from 'zod';
import redis from '../db/redis';
import { isOpenRouterConfigured } from './openrouter';

const IMAGE_MODEL = 'google/gemini-3.1-flash-lite-image';
const DAILY_USER_LIMIT = 3;
const DAILY_SERVICE_LIMIT = 10;

const references = [
  {
    garmentId: 'paithani-saree',
    env: 'D13_PAITHANI_REFERENCE_URL',
    // CC0 garment photograph by NBMSSILKSAREE, via Wikimedia Commons.
    defaultUrl: 'https://upload.wikimedia.org/wikipedia/commons/7/72/Half_allover_work_paithani_saree.webp',
  },
  { garmentId: 'kurta', env: 'D13_KURTA_REFERENCE_URL' },
  {
    garmentId: 'kanjeevaram-saree',
    env: 'D13_SAREE_REFERENCE_URL',
    defaultUrl: 'https://upload.wikimedia.org/wikipedia/commons/b/b9/Sari_from_Kanchipuram%2C_India%2C_Honolulu_Museum_of_Art%2C_accession_8736.1.JPG',
  },
];

export function photoTryOnOutfits() {
  if (process.env.D13_PHOTO_TRY_ON_ENABLED !== 'true' || !redis || !isOpenRouterConfigured()) return [];
  return references.flatMap(({ garmentId, env, defaultUrl }) => {
    const parsed = z.string().url().startsWith('https://').safeParse(process.env[env]?.trim() || defaultUrl);
    return parsed.success ? [{ garmentId, referenceUrl: parsed.data }] : [];
  });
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

export async function generatePhotoTryOn(photo: string, referenceUrl: string) {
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
      prompt: 'Edit only the clothing of the person in the first photo. Dress them in the outfit from the second image, preserving its color, border, fabric pattern, and drape. Preserve the person’s face, body shape, pose, framing, lighting, and background.',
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
