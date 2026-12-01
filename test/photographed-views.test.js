import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { after, before, test } from 'node:test';

let server;
let url;
let finalInstructions;

before(async () => {
  const markdown = await readFile(new URL('../IMAGE_PROMPT.md', import.meta.url), 'utf8');
  finalInstructions = markdown.split(/^## Final\s*$/m)[1].split(/^#{2,3} /m)[0].trim();
  assert.ok(finalInstructions.includes('{{view_count}}'), 'The final prompt must use the number of source views');
  const fixture = new URL('./fixtures/capture-edit.mjs', import.meta.url);
  server = spawn(process.execPath, ['--import', fixture.href, 'server.js'], {
    cwd: new URL('../', import.meta.url),
    env: { ...process.env, PORT: '0', AZURE_MAI_RESOURCE: 'fixture', AZURE_MAI_API_KEY: 'test' },
    stdio: ['ignore', 'pipe', 'inherit']
  });
  const lines = createInterface({ input: server.stdout });
  const [ready] = await once(lines, 'line');
  url = new URL('/api/render', ready.replace('Pitlane Studio: ', ''));
  lines.close();
});

after(async () => {
  if (server?.exitCode === null) {
    const stopped = once(server, 'exit');
    server.kill();
    await stopped;
  }
});

function render(files, output = 'sheet') {
  const form = new FormData();
  for (const [key, value] of Object.entries({ output, paint: 'blue', finish: 'original', wheels: 'original', stance: 'original' })) {
    form.set(key, value);
  }
  for (const [field, content] of files) {
    form.append(field, new Blob([content], { type: 'image/png' }), 'photo.png');
  }
  return fetch(url, { method: 'POST', body: form });
}

test('a detail reference does not turn a single photo into a second camera angle', async () => {
  const response = await render([['photo', 'front'], ['reference', 'wheel close-up']]);
  assert.equal(response.status, 200);
  const edit = await response.json();
  assert.deepEqual(edit.images, ['front', 'wheel close-up']);
  assert.ok(edit.prompt.includes(finalInstructions.replaceAll('{{view_count}}', '1')));
});

test('the first input for a multi-view final is the studio-selected composition', async () => {
  const response = await render([['photo', 'front'], ['angle', 'rear'], ['reference', 'wheel close-up'], ['layout', 'front + rear sheet']]);
  assert.equal(response.status, 200);
  const edit = await response.json();
  assert.deepEqual(edit.images, ['front + rear sheet', 'front', 'rear', 'wheel close-up']);
  assert.ok(edit.prompt.includes(finalInstructions.replaceAll('{{view_count}}', '2')));
});

test('a selected angle and a source layout must travel together, only for a final', async () => {
  assert.equal((await render([['photo', 'front'], ['angle', 'rear']])).status, 400);
  assert.equal((await render([['photo', 'front'], ['layout', 'unbacked sheet']])).status, 400);
  assert.equal((await render([['photo', 'front'], ['angle', 'rear'], ['layout', 'sheet']], 'preview')).status, 400);
});
