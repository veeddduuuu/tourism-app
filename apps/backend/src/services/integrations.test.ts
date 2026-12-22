import test from 'node:test';
import assert from 'node:assert/strict';
import { getTranslationCapability, translateText } from './translationService';

test('translation distinguishes invalid pairs, identity and missing credentials', async () => {
  const key = process.env.OPENROUTER_API_KEY;
  delete process.env.OPENROUTER_API_KEY;
  try {
    assert.equal((await getTranslationCapability('hi','en')).supported, false);
    assert.equal((await translateText({ text: 'hello', source: 'en', target: 'en' })).translatedText, 'hello');
    await assert.rejects(translateText({ text: 'hello', source: 'zz', target: 'hi' }), { code: 'unsupported_language' });
    await assert.rejects(translateText({ text: 'hello', source: 'en', target: 'hi' }), { code: 'not_configured' });
  } finally {
    if (key !== undefined) process.env.OPENROUTER_API_KEY = key;
  }
});

import { chatLanguage, chatTurns } from './chatRequest';
test('local chat validates language and final user turn', () => {
  assert.equal(chatLanguage.parse('hi'), 'hi');
  assert.equal(chatLanguage.safeParse('xx').success, false);
  assert.equal(chatTurns.safeParse([{role:'assistant', content:'hello'}]).success, false);
  assert.equal(chatTurns.safeParse([{role:'user', content:' '}]).success, false);
});

import { visitMonths } from './tripFestivals';
test('festival lookup covers actual itinerary months across new year', () => {
  assert.deepEqual(visitMonths(['2026-12-30','2026-12-31','2027-01-01'].map(date=>({date}))),[12,1]);
});

import { nearbyReports, reports } from './reviewed';
test('alert threshold counts distinct recent local accounts only and hides identities', () => {
  const now = Date.now();
  const point = {lat:20,lng:80};
  const row = reports.parse({...point,kind:'overcharging',reporter:'a',approved:true,
    reviewedAt:new Date(now).toISOString(),observedAt:new Date(now).toISOString(),
    expiresAt:new Date(now+1000).toISOString()});
  const two = [row,row,{...row,reporter:'b'}];
  const third = {...row,reporter:'c'};
  assert.deepEqual(nearbyReports([...two,{...third,lat:21}],point,now),[]);
  assert.deepEqual(nearbyReports([...two,third],point,now),[{kind:row.kind}]);
  assert.deepEqual(nearbyReports([...two,third],point,now+21600001),[]);
});

import { projectHistory, conservation } from './reviewed';
test('conservation restricts updates to reviewed dates and the selected place', () => {
  const source = 'https://example.org/';
  const reviewedAt = new Date().toISOString();
  const expiresAt = new Date(Date.now()+10000).toISOString();
  const row = conservation.parse({approved:true,reviewedAt,expiresAt,partner:'test',source,
    placeId:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',
    updates:[{summary:'test',publishedAt:expiresAt,source}]});
  assert.deepEqual(projectHistory([row],'other'),[]);
  assert.deepEqual(projectHistory([row],row.placeId)[0].updates,[]);
});

import { sessions, workshop } from './reviewed';
test('workshops filter location, craft, past and reversed times', () => {
  const now = Date.now();
  const source = 'https://example.org/';
  const row = workshop.parse({approved:true,reviewedAt:new Date(now).toISOString(),
    expiresAt:new Date(now+1000).toISOString(), startsAt:new Date(now+2000).toISOString(),
    endsAt:new Date(now+3000).toISOString(),id:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',
    artisan:'test',craft:'test',city:'city',source,inquiryUrl:source});
  assert.deepEqual(sessions([row,{...row,endsAt:row.startsAt}],{city:'CITY'},now),[row]);
  assert.deepEqual(sessions([row],{city:'city',craft:'other'},now),[]);
  assert.deepEqual(sessions([row],{city:'city'},now+4000),[]);
});

import { pilgrimageGuide } from './pilgrimage';
test('pilgrimage guidance is cited and restricted to Amritsar', () => {
  assert.match(pilgrimageGuide('Amritsar, Punjab')!.source,/sgpc\.net/);
  assert.equal(pilgrimageGuide('Punjab'),null);
});

import { candidateNames, photoRequest } from './monument';
test('vision abstains on low scores, invalid photos and missing consent', () => {
  assert.deepEqual(candidateNames(JSON.stringify({candidates:[{name:'A',confidence:0.5},{name:'B',confidence:0.85}]})),['b']);
  assert.equal(photoRequest.safeParse({city:'city',consent:true,jpeg:'aaaaaaaa'}).success,false);
  assert.throws(()=>candidateNames('unknown'));
  assert.equal(photoRequest.shape.consent.safeParse(false).success,false);
});

test('planner and scanner use OpenRouter with their respective model and input formats', async (t) => {
  const { TripPlannerLlm } = await import('../tripPlanner/llm');
  const { recognize } = await import('./monument');
  const { z } = await import('zod');
  const key = process.env.OPENROUTER_API_KEY;
  process.env.OPENROUTER_API_KEY = 'test-key';
  const requests: Array<{ url: string; body: any }> = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    requests.push({ url, body });
    const result = body.messages[0].role === 'system'
      ? { city: 'Jaipur' }
      : { candidates: [{ name: 'Hawa Mahal', confidence: 0.9 }] };
    return Response.json({ choices: [{ message: { content: JSON.stringify(result) } }] });
  });
  try {
    const planner = new TripPlannerLlm();
    assert.deepEqual(await planner.completeJson({
      system: 'Return a JSON trip summary.',
      user: 'Jaipur',
      schema: z.object({ city: z.string() }),
    }), { city: 'Jaipur' });
    assert.deepEqual(await recognize('test-jpeg'), ['hawa mahal']);
    assert.equal(requests.length, 2);
    assert.ok(requests.every(({ url, body }) =>
      url.endsWith('/chat/completions') &&
      body.response_format.type === 'json_object' &&
      body.provider.require_parameters === true
    ));
    assert.equal(requests[0].body.model, planner.model);
    assert.equal(requests[0].body.reasoning, undefined);
    assert.deepEqual(requests[1].body.messages[0].content[1], {
      type: 'image_url',
      image_url: { url: 'data:image/jpeg;base64,test-jpeg' },
    });
  } finally {
    if (key === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = key;
  }
});

test('OpenRouter reads Retry-After dates and the planner stops on a long rate limit', async (t) => {
  const { TripPlannerLlm, OpenRouterRateLimited } = await import('../tripPlanner/llm');
  const { z } = await import('zod');
  const key = process.env.OPENROUTER_API_KEY;
  process.env.OPENROUTER_API_KEY = 'test-key';
  const retryAt = new Date(Date.now() + 45_000).toUTCString();
  const provider = t.mock.method(globalThis, 'fetch', async () => new Response(null, {
    status: 429,
    headers: { 'Retry-After': retryAt },
  }));
  try {
    await assert.rejects(new TripPlannerLlm('routine').completeJson({
      system: 'Read this brief.',
      user: 'Jaipur',
      schema: z.object({ city: z.string() }),
    }), (err) => err instanceof OpenRouterRateLimited && (err.retryAfterS ?? 0) > 40);
    assert.equal(provider.mock.callCount(), 1);
  } finally {
    if (key === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = key;
  }
});

test('OpenRouter preserves a timeout after response headers arrive', async () => {
  const { openRouterChatCompletion, openRouterTranscribeAudio } = await import('./openrouter');
  const key = process.env.OPENROUTER_API_KEY;
  process.env.OPENROUTER_API_KEY = 'test-key';
  const caller = new AbortController();
  const abortWhileReading: typeof fetch = async () => new Response(new ReadableStream({
    start(stream) {
      queueMicrotask(() => {
        caller.abort();
        stream.error(caller.signal.reason);
      });
    },
  }));
  try {
    await assert.rejects(openRouterChatCompletion({
      model: 'test-model', messages: [{ role: 'user', content: 'Jaipur' }], signal: caller.signal,
    }, abortWhileReading), { code: 'timeout' });
    await assert.rejects(openRouterTranscribeAudio({
      model: 'test-model', audioBase64: 'test-audio', format: 'wav', signal: caller.signal,
    }, abortWhileReading), { code: 'timeout' });
  } finally {
    if (key === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = key;
  }
});

test('trip brief repairs a provider-wrapped patch instead of accepting an empty draft', async (t) => {
  const { readBrief } = await import('../tripPlanner/brief');
  const key = process.env.OPENROUTER_API_KEY;
  process.env.OPENROUTER_API_KEY = 'test-key';
  const patch = { origin: 'Delhi', destination: 'Jaipur', constraints: { mustVisit: 'Hawa Mahal' } };
  let attempts = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    const reply = ++attempts === 1 ? { output: patch } : patch;
    return Response.json({ choices: [{ message: { content: JSON.stringify(reply) } }] });
  });
  try {
    const result = await readBrief({ message: 'From Delhi to Jaipur for Hawa Mahal', current: {} });
    assert.equal(attempts, 2);
    assert.deepEqual(result.draft, patch);
  } finally {
    if (key === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = key;
  }
});

test('D13 requires upload consent and strips metadata from valid photo input', async () => {
  const { default: sharp } = await import('sharp');
  const { normalizeTryOnPhoto, photoTryOnBody } = await import('./photoTryOn');
  const source = await sharp({
    create: { width: 256, height: 384, channels: 3, background: '#888' },
  }).withMetadata({ orientation: 6 }).jpeg().toBuffer();
  const photo = 'data:image/jpeg;base64,' + source.toString('base64');
  const input = { garmentId: 'kurta', photo, consent: true };
  assert.equal(photoTryOnBody.safeParse(input).success, true);
  assert.equal(photoTryOnBody.safeParse({ ...input, consent: false }).success, false);
  await assert.rejects(normalizeTryOnPhoto('data:image/jpeg;base64,AAAA'));
  const normalized = await normalizeTryOnPhoto(photo);
  const metadata = await sharp(Buffer.from(normalized.split(',')[1], 'base64')).metadata();
  assert.equal(metadata.exif, undefined);
  assert.equal(metadata.width, 384);
  assert.equal(metadata.height, 256);
});

test('photo try-on sends two references with restricted provider routing and returns a JPEG', async (t) => {
  const { default: sharp } = await import('sharp');
  const { configuredGarmentReferences, garmentReferenceInput, generatePhotoTryOn } = await import('./photoTryOn');
  const outfits = configuredGarmentReferences({ D13_KURTA_REFERENCE_URL: 'invalid' });
  assert.equal(outfits.length, 13);
  assert.ok(outfits.every(item => item.referenceUrl.startsWith('https://')));
  for (const outfit of outfits) {
    const data = await garmentReferenceInput(outfit);
    const metadata = await sharp(Buffer.from(data.split(',')[1], 'base64')).metadata();
    assert.equal(metadata.format, 'jpeg', outfit.garmentId);
  }
  const jpeg = await sharp({ create: { width: 256, height: 384, channels: 3, background: '#84597f' } })
    .jpeg().toBuffer();
  const original = 'data:image/jpeg;base64,' + jpeg.toString('base64');
  const reference = 'https://example.com/garment.jpg';
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(url, 'https://openrouter.ai/api/v1/images');
    const body = JSON.parse(String(init.body));
    assert.equal(body.model, 'google/gemini-3.1-flash-lite-image');
    assert.equal(body.resolution, '1K');
    assert.equal(body.n, 1);
    assert.equal(body.output_format, undefined);
    assert.deepEqual(body.provider, { zdr: true, allow_fallbacks: false });
    assert.deepEqual(body.input_references.map((item: { image_url: { url: string } }) => item.image_url.url), [original, reference]);
    assert.match(body.prompt, /Apply only the turban/);
    return new Response(JSON.stringify({ data: [{ b64_json: jpeg.toString('base64') }] }));
  });
  const result = await generatePhotoTryOn(original, reference, outfits.find(item => item.garmentId === 'turban-pagri')?.guidance);
  assert.equal((await sharp(result).metadata()).format, 'jpeg');
});
