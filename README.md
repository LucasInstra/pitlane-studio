# Pitlane Studio

A local web prototype for car customization studios. Load the client’s car, pick parts in the garage menu (paint and body, wheels, body kit, stance), then render the proposed build in a consistent neutral-gray studio. A preview uses the main photo’s angle. A final uses the client’s photos, or, with **Four views**, a 2×2 sheet where the studio sets each photo’s angle and the model draws the missing angles, each one once.

[Compare a source sheet and its live MAI final](examples/photographed-views-comparison.jpg): the two blue views on the left are demo inputs; the green views on the right are the requested paint change. The earlier [MAI Image 2.7](examples/mai-image-2.7-studio-sheet.jpg) and [GPT Image 2](examples/studio-sheet.jpg) examples extrapolated four angles from one drawing.

**Edit the image prompt in [IMAGE_PROMPT.md](IMAGE_PROMPT.md).** Keep the headings intact. In **Final**, `{{view_count}}` is filled in from the selected source photos. The next render uses the saved wording without a restart.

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

Restart `npm start`, load one to four photos of the same car with **Load photos** (8 MB each) and select at least one change. One photo gives a final in that photo's own framing. With several, choose the preview photo in the list, then pick **Your photos** (every photo becomes a 16:9 tile in the final) or **Four views** (set each photo's camera angle; the model draws the missing angles of a 2×2 sheet).

- **Render preview** edits the main photo at its original angle, with studio lighting and background.
- **Render final** delivers a **1920 × 1080 (16:9) PNG** for one to four photographed views. A single photo fits inside the landscape frame; for multiple views, the browser arranges the chosen photos into a widescreen sheet. Photos are centered with neutral padding where needed, never cropped, flipped or stretched to fit. **Source views** shows the unedited multi-view sheet for comparison with the final. Check the hatch, taillights, bumper and other identifying details before showing a concept to a client. Even a photographed angle can drift in a generative edit.

Each button makes **one billable image edit**. The multi-view layout and extra photos add image-input tokens. Photos stay in the browser until rendering; the local server forwards the inputs and build sheet to the configured provider. Credentials stay server-side. Preview and final remain available to compare and download until you change the build or photos or close the tab.

## Project layout

- `public/index.html`, `public/app.js`, `public/studio.css` — the design bay, photo preview and before/after controls.
- `IMAGE_PROMPT.md` — all wording sent to the image model: vehicle identity, studio lighting, composition and selected changes.
- `public/catalog.js` — build-sheet choices, display labels and color swatches.
- `server.js` — local HTTP server, build-sheet validation and image editing integration.

The prototype runs on loopback for one studio workstation. A render is a visual proposal; wheel fitment, ride-height clearance and paint matching still need to be checked by the shop.
