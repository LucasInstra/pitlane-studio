import sharp from 'sharp';

// Deliberately return a portrait result to exercise the final export independently of the prompt.
const portrait = await sharp(Buffer.from([255, 0, 0, 0, 0, 255]), {
  raw: { width: 1, height: 2, channels: 3 }
}).png().toBuffer();

globalThis.fetch = async (url, { body }) => {
  if (new URL(url).hostname !== 'fixture.services.ai.azure.com') throw new Error('Unexpected image endpoint');
  const images = await Promise.all(body.getAll('image').map(async file => {
    const image = sharp(Buffer.from(await file.arrayBuffer()));
    const { width, height } = await image.metadata();
    const center = await image.extract({ left: Math.floor(width / 2), top: Math.floor(height / 2), width: 1, height: 1 }).removeAlpha().raw().toBuffer();
    return { color: center.toString('hex'), width, height };
  }));
  process.send({ images, prompt: body.get('prompt') });
  return Response.json({ data: [{ b64_json: portrait.toString('base64') }] });
};
