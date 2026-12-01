# Pitlane Studio

A local web prototype for car customization studios. Load the client’s car, pick parts in the garage menu (paint and body, wheels, body kit, stance), then render the proposed build in a consistent neutral-gray studio. A preview uses the preview photo’s angle. A final uses the client’s photos, or, with **Four views**, a 2×2 sheet where the studio sets each photo’s angle and the model draws the missing angles, each one once.

[Compare a source sheet and its live MAI final](examples/photographed-views-comparison.jpg): the two blue views on the left are demo inputs; the green views on the right are the requested paint change. The earlier [MAI Image 2.7](examples/mai-image-2.7-studio-sheet.jpg) and [GPT Image 2](examples/studio-sheet.jpg) examples extrapolated four angles from one drawing.

**Edit the image prompt in [IMAGE_PROMPT.md](IMAGE_PROMPT.md).** Keep the headings intact; each build-sheet option has a `### <category>.<option>` section. The server fills `{{view_count}}`, `{{change_count}}`, `{{panel_list}}` and `{{vehicle}}`, numbers the selected changes and closes with the **Checklist**. The next render uses the saved wording without a restart. Parts, body styles and view angles live in [`public/catalog.js`](public/catalog.js) and also reload without a restart; only changes to `server.js` need one.

## Open the design bay

Requires **Node.js 22.9+**. From the repository directory, install the locked dependencies and start the studio:

```sh
npm ci
npm start
```

Open **http://127.0.0.1:3000**. Without a configured image service you can load a JPEG, PNG or WebP (up to 8 MB) and explore the build sheet. Every category starts on **Original**; only selected changes are requested in the edit.

## Enable AI renders

Copy `.env.example` to `.env` next to `server.js`, then choose a provider.

**MAI Image 2.7 on Microsoft Foundry:** Both render buttons use the [MAI image edits API](https://learn.microsoft.com/en-us/azure/foundry/foundry-models/how-to/use-foundry-models-mai-image). If someone has shared a MAI test configuration with you, save it as **`.env` next to `package.json`** and run `npm start`. With a resource key in the file, you don’t need an Azure account or Azure CLI.

For your own deployment, look up the resource and deployment with Azure CLI:

```sh
az cognitiveservices account show -g <resource-group> -n <resource-name> --query properties.customSubDomainName -o tsv
az cognitiveservices account deployment list -g <resource-group> -n <resource-name> --query "[].{Deployment:name,Model:properties.model.name,ImageEdits:properties.capabilities.imageEdits}" -o table
```

Deploy both models on the same Foundry resource and set `AZURE_MAI_RESOURCE` to its subdomain. **Render preview** uses `MAI-Image-2.7-Flash` for faster, lower-cost edits; **Render final** uses `MAI-Image-2.7`. If your deployments have custom names, set `AZURE_MAI_PREVIEW_DEPLOYMENT` for previews and `AZURE_MAI_DEPLOYMENT` for finals.

For authentication, either set `AZURE_MAI_API_KEY` to a key from that resource or leave it blank and run `az login` using an identity with inference access. The server sends the prompt and photos to `https://<resource>.services.ai.azure.com/mai/v1/images/edits`. MAI accepts JPEG and PNG; the browser converts WebP uploads to JPEG locally for rendering. MAI edits return a PNG and do not accept GPT Image’s quality or size settings.

**GPT Image alternative:** Existing `AZURE_OPENAI_RESOURCE`, `AZURE_OPENAI_DEPLOYMENT`, and optional `AZURE_OPENAI_API_KEY` configurations still use Azure OpenAI when the MAI settings are blank. For direct OpenAI, leave all Azure settings blank and set `OPENAI_API_KEY`; `OPENAI_IMAGE_MODEL` defaults to `gpt-image-2`. `IMAGE_QUALITY` applies only to GPT Image and defaults to `low`.

Restart `npm start`, load one to four photos of the same car (8 MB each) and select at least one change.

- **Photos:** **Load photos** replaces the set; **+ Add photo** appends to it, up to four. With several photos, the list lets you pick the **Preview** photo and remove photos with **×**.
- **Vehicle:** set the **Body style** (or leave *Detect from photos*) and, optionally, the **Make and model**. Both keep the car's shape, especially in generated views.
- **Final:** one photo gives a final in that photo's own framing. With several, pick **Your photos** (every photo becomes a 16:9 tile) or **Four views** (with two or three photos: set each photo's camera angle, guessed at first from file names such as `traseira.jpg`; the model draws the missing angles of a 2×2 sheet). **Source views** shows the sheet before you render.

Then render:

- **Render preview** edits the preview photo at its original angle, with studio lighting and background (on MAI, with `MAI-Image-2.7-Flash`). The other photos go along as detail references.
- **Render final** delivers a **1920 × 1080 (16:9) PNG** (on MAI, with `MAI-Image-2.7`). Photos are centered with neutral padding where needed, never cropped, flipped or stretched. The final is always made from the original photos, never from the preview, so it can differ from the preview in details.
- **Compare** slides between the original photo and the preview; **Download PNG** saves the render on screen.

Each button makes **one billable image edit**. Extra photos and the source sheet add image-input tokens. Photos stay in the browser until rendering; the local server forwards the inputs and build sheet to the configured provider. Credentials stay server-side. Changing parts clears the preview and final (the source sheet stays); changing photos clears everything.

Check identifying details (tailgate, lamps, badges, wheels) before showing a concept to a client:

- A generative edit redraws the whole image, so even photographed angles can drift.
- Angles drawn in **Four views** are the model's estimate.
- Rear parts (diffuser, exhaust tips) only show when a photo or a drawn panel shows the rear.
- MAI does not reliably follow small size steps such as **Wheel size +1 inch**; compare the result with the original photo.

## Project layout

- `public/index.html`, `public/app.js`, `public/studio.css` — the design bay: garage menu, photo list, source sheet, compare and download.
- `public/views.js` — DOM-free helpers for the photo sheet: angle guessing, the four-view plan and the 16:9 tile grid.
- `public/catalog.js` — build-sheet parts and groups, body styles, view angles and upload limits.
- `public/logo.svg`, `public/coupe.svg` — favicon and the drawing shown before a photo is loaded.
- `IMAGE_PROMPT.md` — all wording sent to the image model: vehicle identity, proportions and detail rules, studio lighting, composition and every option.
- `server.js` — local HTTP server: serves the plain files in `public/`, validates the build sheet and photos, builds the prompt and calls the image service.
- `test/` — `npm test` runs the server against a stand-in image service (no network, nothing billed) and unit-tests `views.js`.

## Test

```sh
npm test
```

The tests cover prompt wording for every option, request validation (photos, four-view plans, body styles), host and origin checks, catalog reload, the 16:9 framing of finals and the photo-sheet helpers.

The prototype runs on loopback for one studio workstation. A render is a visual proposal; wheel fitment, ride-height clearance and paint matching still need to be checked by the shop.
