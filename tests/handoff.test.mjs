import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';

const bundle = await build({
  entryPoints: ['src/engine/handoff.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
});
const { parseHandoff } = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')
);

// Runs the real extension worker and returns the address it opens for a menu click.
function openedAddress(menuItemId, selectionText) {
  let click;
  const opened = [];
  const chrome = {
    runtime: { onInstalled: { addListener() {} } },
    contextMenus: { onClicked: { addListener: (listener) => (click = listener) } },
    tabs: { create: ({ url }) => opened.push(url) },
  };
  vm.runInNewContext(readFileSync('chrome-extension/background.js', 'utf8'), { chrome });
  click({ menuItemId, selectionText });
  assert.equal(opened.length, 1);
  return new URL(opened[0]);
}

test('The extension passes special characters without putting the text in the page request', () => {
  const text = 'Giá 12,5% & 3+4 = 7? #đất nền "Quận 9"';
  const url = openedAddress('vh-plagiarism-selection', text);
  assert.equal(url.search, '');
  assert.deepEqual(parseHandoff(url.search, url.hash), { text, target: 'plagiarism' });
});

test('A long selection arrives whole', () => {
  const text = 'nghiên cứu thị trường '.repeat(375).trim();
  const url = openedAddress('vh-humanize-selection', text);
  assert.equal(url.search, '');
  assert.deepEqual(parseHandoff(url.search, url.hash), { text, target: 'humanizer' });
});

test('Older extension links still work and other links are left alone', () => {
  assert.deepEqual(parseHandoff('?text=doan+van+can+sua', '#plagiarism'), {
    text: 'doan van can sua',
    target: 'plagiarism',
  });
  assert.equal(parseHandoff('?ref=VH123', '#report=abcd'), null);
});
