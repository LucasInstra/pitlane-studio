// Runs only in the test server. Return the outgoing edit so the test can inspect
// what would reach the model, without using credentials or a billable request.
globalThis.fetch = async (url, { body }) => {
  if (new URL(url).hostname !== 'fixture.services.ai.azure.com') throw new Error('Unexpected image endpoint');
  const images = await Promise.all(body.getAll('image').map(file => file.text()));
  const edit = JSON.stringify({ images, prompt: body.get('prompt') });
  return Response.json({ data: [{ b64_json: Buffer.from(edit).toString('base64') }] });
};
