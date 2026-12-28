import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';

const load = async (entry) => {
  const b = await build({ entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', write: false });
  return import('data:text/javascript;base64,' + Buffer.from(b.outputFiles[0].contents).toString('base64') + `#${Math.random()}`);
};

test('Writing models are kept for writing, and a model over its limit rests', async () => {
  const { modelsFor, noteLimit } = await load('functions/_lib/models.ts');
  assert.equal(modelsFor('write', 'k', '', 0)[0], 'gemini-4-hydrogen');
  assert.match(modelsFor('support', 'k', 'gemini-4-hydrogen', 0)[0], /lite/);
  assert.equal(modelsFor('support', 'k', 'my-model', 0)[0], 'my-model');

  noteLimit('gemini-4-hydrogen', 'k', '{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"}', 0);
  noteLimit('gemini-3.8-flash', 'k', '{"quotaId":"PerMinute","retryDelay": "20s"}', 0);
  assert.equal(modelsFor('write', 'k', '', 10_000)[0], 'gemini-3.5-flash');
  assert.equal(modelsFor('write', 'k', '', 21_000)[0], 'gemini-3.8-flash');
  assert.equal(modelsFor('write', 'k', '', 31 * 60_000)[0], 'gemini-4-hydrogen');
  assert.equal(modelsFor('write', 'other-key', '', 10_000)[0], 'gemini-4-hydrogen');

  for (const m of modelsFor('write', 'k', '', 0)) noteLimit(m, 'k', 'PerDay', 0);
  assert.equal(modelsFor('write', 'k', '', 1).length, 6);
});

test('A refused model is asked once, then skipped by the next call', async (t) => {
  const { generateText } = await load('functions/_lib/ai.ts');
  const asked = [];
  const original = globalThis.fetch;
  t.after(() => (globalThis.fetch = original));
  globalThis.fetch = async (url) => {
    const model = String(url).match(/models\/([^:]+)/)[1];
    asked.push(model);
    if (model === 'gemini-4-hydrogen') {
      return Response.json({ error: { message: 'You exceeded your current quota', details: [{ quotaId: 'PerDay' }] } }, { status: 429 });
    }
    return Response.json({ candidates: [{ content: { parts: [{ text: 'Xong.' }] } }] });
  };
  const write = () =>
    generateText({ GEMINI_API_KEY: 'k' }, { feature: 'humanize', job: 'write', systemPrompt: 's', userPrompt: 'u' });
  assert.equal((await write()).ok, true);
  assert.equal((await write()).ok, true);
  assert.deepEqual(asked, ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.8-flash']);

  asked.length = 0;
  globalThis.fetch = async (url) => {
    const model = String(url).match(/models\/([^:]+)/)[1];
    asked.push(model);
    if (model === 'gemini-3.8-flash') return Response.json({ error: { message: 'overloaded' } }, { status: 503 });
    return Response.json({ candidates: [{ content: { parts: [{ text: 'Xong.' }] } }] });
  };
  await write();
  await write();
  assert.deepEqual(asked, ['gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-3.5-flash']);
});
