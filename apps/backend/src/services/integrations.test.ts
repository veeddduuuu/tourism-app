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

import { outfitsForLocation, tryOnImageUrl } from './tryOn';
test('external illustration uses catalog region without caller location', () => {
  const [outfit] = outfitsForLocation('private-city');
  const url = new URL(tryOnImageUrl(outfit,'anyone'));
  assert.equal(url.hostname,'image.pollinations.ai');
  assert.doesNotMatch(decodeURIComponent(url.pathname),/private-city/);
  assert.match(decodeURIComponent(url.pathname),/fictional adult/);
});
