import sharp from 'sharp';

// Deliberately return a portrait result to exercise the final export independently of the prompt.
const portrait = await sharp(Buffer.from([255, 0, 0, 0, 0, 255]), {
  raw: { width: 1, height: 2, channels: 3 }
}).png().toBuffer();

// Stand-in for the decision model and the car catalog, so tests never reach the network.
// Answers use the option key whose description matches the wanted label, like Jev does.
function optionKey(criteria, label) {
  return Object.entries(criteria ?? {}).find(([, text]) => String(text).toLowerCase() === label.toLowerCase())?.[0] ?? 'other';
}

globalThis.fetch = async (url, { body, headers } = {}) => {
  const { hostname, pathname } = new URL(url);

  if (hostname === 'decision.fixture') {
    const request = JSON.parse(body);
    process.send({ decision: request, decisionHeaders: headers });
    let answers;
    if (request.questions.same_model && !request.questions.make) {
      answers = { same_model: { type: 'noul', noul: 0.2 } };
    } else if (request.questions.model) {
      const chosen = optionKey(request.questions.model.criteria, 'RX-7');
      const runnerUp = optionKey(request.questions.model.criteria, 'MX-5');
      answers = {
        model: {
          type: 'choice',
          choice: chosen,
          confidence: 0.86,
          probabilities: chosen === runnerUp ? { [chosen]: 1 } : { [chosen]: 0.86, [runnerUp]: 0.14 }
        }
      };
    } else {
      answers = {
        clear_car: { type: 'noul', noul: 0.9 },
        make: { type: 'choice', choice: optionKey(request.questions.make.criteria, 'Mazda'), confidence: 1, probabilities: {} },
        body: { type: 'choice', choice: 'coupe', confidence: 0.82, probabilities: {} }
      };
      if (request.questions.same_model) answers.same_model = { type: 'noul', noul: 0.2 };
    }
    return Response.json({ model: 'jev-1.14', answers });
  }

  if (hostname === 'catalog.fixture') {
    if (pathname === '/carros/marcas') {
      return Response.json([{ codigo: 38, nome: 'Mazda' }, { codigo: 59, nome: 'VW - VolksWagen' }]);
    }
    if (pathname === '/carros/marcas/38/modelos') {
      return Response.json({ modelos: [{ nome: 'RX-7 2.0 Turbo' }, { nome: 'MX-5 1.8' }, { nome: 'Mazda3 1.5' }] });
    }
    return new Response('not found', { status: 404 });
  }

  if (hostname !== 'fixture.services.ai.azure.com') throw new Error(`Unexpected endpoint: ${url}`);
  const images = await Promise.all(body.getAll('image').map(async file => {
    const image = sharp(Buffer.from(await file.arrayBuffer()));
    const { width, height } = await image.metadata();
    const center = await image.extract({ left: Math.floor(width / 2), top: Math.floor(height / 2), width: 1, height: 1 }).removeAlpha().raw().toBuffer();
    return { color: center.toString('hex'), width, height };
  }));
  process.send({ images, prompt: body.get('prompt') });
  return Response.json({ data: [{ b64_json: portrait.toString('base64') }] });
};
