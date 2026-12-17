import test from 'node:test';
import assert from 'node:assert/strict';
import { translate, translationCapability } from './bhashini';

test('translation distinguishes invalid pairs, identity and missing credentials', async () => {
  const key = process.env.BHASHINI_API_KEY;
  delete process.env.BHASHINI_API_KEY;
  try {
    assert.equal((await translationCapability('hi','en')).supported, false);
    assert.equal((await translate('hello','en','en')).translatedText, 'hello');
    await assert.rejects(translate('hello','zz','hi'), { code: 'unsupported_language' });
    await assert.rejects(translate('hello','en','hi'), { code: 'not_configured' });
  } finally {
    if (key !== undefined) process.env.BHASHINI_API_KEY = key;
  }
});
