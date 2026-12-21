import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, unlink, rmdir } from 'node:fs/promises';
import express from 'express';
import { once } from 'node:events';
import { requestContext } from '../middleware/requestContext';
import { errorHandler } from '../middleware/errorHandler';

test('API starts without optional providers and handles unavailable workflows', async () => {
  // Configure a non-routable test database URL for client construction only.
  process.env.DATABASE_URL = 'postgresql://test:test@db.invalid/test';
  for (const key of ['REDIS_URL','OPENROUTER_API_KEY','KARIGAR_WORKSHOPS_FILE',
    'SURAKSHA_REPORTS_FILE','DHAROHAR_PROJECTS_FILE']) delete process.env[key];
  const app = express();
  app.use(requestContext,express.json({limit:512}));
  app.use('/api',(await import('./index')).default);
  app.use(errorHandler);
  const server = app.listen(0,'127.0.0.1');
  try {
    await once(server,'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const cases: [string,number,string?][] = [
      ['/ai/trip/brief',400,'{'], ['/ai/trip/brief',400,'{}'],
      ['/ai/trip/brief',503,'{"message":"I want to visit Jaipur","current":{}}'],
      ['/ai/monument',413,JSON.stringify('x'.repeat(600))],
      ['/ai/monument',400,'{}'], ['/ai/place-chat',400,'{}'],
      ['/suraksha/nearby',503,'{"lat":20,"lng":80}'],
      ['/dharohar/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',503],
      ['/karigar/workshops?city=Jaipur',503], ['/ai/try-on/outfits',400], ['/ai/try-on/outfits?city=Jaipur',200],
      ['/ai/try-on',410,'{}'],
      ['/translation/languages',200],
      ['/translation/capabilities?source=en&target=hi',200],
    ];
    for (const [path,status,body] of cases) {
      const response = await fetch('http://127.0.0.1:'+address.port+'/api'+path,{
        method:body?'POST':'GET',body,headers:{'Content-Type':'application/json'},
      });
      assert.equal(response.status,status,path);
      const data = await response.json() as Record<string,unknown>;
      if (status>=400) {
        assert.equal(data.requestId,response.headers.get('x-request-id'));
        assert.ok(data.code);
      }
    }
    const photoOutfits = await fetch(`http://127.0.0.1:${address.port}/api/ai/try-on/photo/outfits`);
    assert.equal(photoOutfits.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await photoOutfits.json(), { outfits: [] });
    const anonymousPhoto = await fetch(`http://127.0.0.1:${address.port}/api/ai/try-on/photo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ garmentId: 'kurta', consent: true, photo: 'data:image/jpeg;base64,AAAA' }),
    });
    assert.equal(anonymousPhoto.status, 401);

    const legacy = await fetch(`http://127.0.0.1:${address.port}/api/translate`, {
      method: 'POST',
      body: JSON.stringify({ text: 'Hello', source: 'en', target: 'en' }),
      headers: { 'Content-Type': 'application/json' },
    });
    assert.equal(legacy.status, 200);
    assert.equal(legacy.headers.get('link'), '</api/translation/translate>; rel="successor-version"');
    assert.deepEqual(await legacy.json(), { translation: 'Hello', source: 'en', target: 'en', cached: false });

    const editorial = await fetch(`http://127.0.0.1:${address.port}/api/editorial/daily?city=Pune&date=2026-12-19&limit=1`);
    assert.equal(editorial.status, 200);
    const daily = await editorial.json();
    assert.equal(daily.resolvedState, 'Maharashtra');
    assert.equal(daily.items[0].geographicScope.city, 'Pune');
    const invalidDate = await fetch(`http://127.0.0.1:${address.port}/api/editorial/daily?date=2026-02-30`);
    assert.equal(invalidDate.status, 400);

    const folder = await mkdtemp('.review-test-');
    const file = folder + '/reviews.json';
    process.env.SURAKSHA_REPORTS_FILE = file;
    const lookup = () => fetch('http://127.0.0.1:'+address.port+'/api/suraksha/nearby',{
      method:'POST',body:JSON.stringify({lat:20,lng:80}),headers:{'Content-Type':'application/json'},
    });
    try {
      await writeFile(file,'[{}]');
      assert.equal((await lookup()).status,503);
      const now = new Date().toISOString();
      const rows = ['a','b','c'].map(reporter=>({
        reporter,lat:20,lng:80,kind:'overcharging',approved:true,reviewedAt:now,observedAt:now,
        expiresAt:new Date(Date.now()+60000).toISOString(),
      }));
      await writeFile(file,JSON.stringify(rows));
      const result = await lookup();
      assert.equal(result.status,200);
      const data = await result.json() as {items:unknown[]};
      assert.deepEqual(data.items,[{kind:'overcharging'}]);
      await writeFile(file,JSON.stringify(rows.map(row=>({...row,expiresAt:now}))));
      assert.deepEqual(((await (await lookup()).json()) as {items:unknown[]}).items,[]);
    } finally {
      await unlink(file);
      await rmdir(folder);
    }
  } finally { server.close(); }
});
