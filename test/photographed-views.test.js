import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { after, before, test } from 'node:test';
import sharp from 'sharp';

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
    stdio: ['ignore', 'pipe', 'inherit', 'ipc']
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

async function render(files, output = 'sheet') {
  const form = new FormData();
  for (const [key, value] of Object.entries({ output, paint: 'blue', finish: 'original', wheels: 'original', stance: 'original' })) {
    form.set(key, value);
  }
  for (const [field, color] of files) {
    const bytes = await sharp({ create: { width: 12, height: 18, channels: 3, background: color } }).png().toBuffer();
    form.append(field, new Blob([bytes], { type: 'image/png' }), 'photo.png');
  }
  return fetch(url, { method: 'POST', body: form });
}

async function captureRender(files, output) {
  const sent = once(server, 'message');
  const response = await render(files, output);
  assert.equal(response.status, 200);
  const [edit] = await sent;
  return { edit, png: Buffer.from(await response.arrayBuffer()) };
}

test('a detail reference does not turn a single photo into a second camera angle', async () => {
  const { edit } = await captureRender([['photo', '#ff0000'], ['reference', '#00ff00']]);
  assert.deepEqual(edit.images, [
    { color: 'ff0000', width: 1920, height: 1080 },
    { color: '00ff00', width: 12, height: 18 }
  ]);
  assert.ok(edit.prompt.includes(finalInstructions.replaceAll('{{view_count}}', '1')));
});

test('the first input for a multi-view final is the studio-selected composition', async () => {
  const { edit } = await captureRender([['photo', '#ff0000'], ['angle', '#0000ff'], ['reference', '#00ff00'], ['layout', '#ff00ff']]);
  assert.deepEqual(edit.images.map(photo => photo.color), ['ff00ff', 'ff0000', '0000ff', '00ff00']);
  assert.deepEqual([edit.images[0].width, edit.images[0].height], [1920, 1080]);
  assert.ok(edit.prompt.includes(finalInstructions.replaceAll('{{view_count}}', '2')));
});

test('a selected angle and a source layout must travel together, only for a final', async () => {
  assert.equal((await render([['photo', 'red'], ['angle', 'blue']])).status, 400);
  assert.equal((await render([['photo', 'red'], ['layout', 'green']])).status, 400);
  assert.equal((await render([['photo', 'red'], ['angle', 'blue'], ['layout', 'green']], 'preview')).status, 400);
});

test('a portrait model result is centered, uncropped, in the downloadable 16:9 PNG', async () => {
  const { png } = await captureRender([['photo', 'red']]);
  const metadata = await sharp(png).metadata();
  assert.deepEqual([metadata.format, metadata.width, metadata.height], ['png', 1920, 1080]);
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  function pixel(x, y) {
    const start = (y * info.width + x) * info.channels;
    return data.subarray(start, start + 3).toString('hex');
  }
  // The full 1:2 image occupies the middle 540 columns; both ends and both margins survive.
  assert.equal(pixel(689, 0), 'e6e6e6');
  assert.equal(pixel(690, 0), 'ff0000');
  assert.equal(pixel(1229, 1079), '0000ff');
  assert.equal(pixel(1230, 1079), 'e6e6e6');
});

test('preview keeps the source framing and provider output dimensions', async () => {
  const { edit, png } = await captureRender([['photo', '#ff0000']], 'preview');
  assert.deepEqual(edit.images, [{ color: 'ff0000', width: 12, height: 18 }]);
  const { width, height } = await sharp(png).metadata();
  assert.deepEqual([width, height], [1, 2]);
});
