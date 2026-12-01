# Pitlane Studio

A local web prototype for car customization studios. Load the client’s car, choose body color, paint finish, wheels and ride height, then photograph the proposed build in a consistent neutral-gray studio. Generate a single preview or a four-angle final sheet and compare either with the original.

[See the MAI Image 2.7 four-view final](examples/mai-image-2.7-studio-sheet.jpg) or [compare the earlier GPT Image 2 result](examples/studio-sheet.jpg). Both use the included coupe drawing, a wheel-detail crop and Cobalt paint.

**Edit the image prompt in [IMAGE_PROMPT.md](IMAGE_PROMPT.md).** Change the **Final** paragraph to control the composition of the one output image. For example, replace the four-angle directions with “Deliver one full-car, front three-quarter studio photograph with no panels or captions.” Keep the headings intact. After saving locally (or pulling a teammate’s edit), the next render uses the new wording without a restart.

## Open the design bay

Requires **Node.js 22.9+**. There are no package dependencies or build steps. From the repository directory:

```sh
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

Restart `npm start`, load the primary photo and select at least one change. Optionally add up to two reference photos of **the same car** (8 MB each). A side or rear view is especially useful: the model has to infer details that are hidden in every source photo.

- **Render preview** requests one image close to the primary photo’s angle, with studio lighting and background.
- **Render final** requests one PNG. The default prompt places front three-quarter, side, rear three-quarter and straight-on front views in a 2 × 2 layout. You can go straight to the final without paying for a preview. Both modes use the original photos and the same build sheet; only the selected vehicle parts should change.

Each button makes **one billable image edit**. Reference photos add image-input tokens. Photos stay in the browser until rendering; the local server forwards them and the build sheet to the configured provider. Credentials stay server-side. Preview and final remain available to compare and download until you change the build or photos or close the tab.

## Project layout

- `public/index.html`, `public/app.js`, `public/studio.css` — the design bay, photo preview and before/after controls.
- `IMAGE_PROMPT.md` — all wording sent to the image model: vehicle identity, studio lighting, composition and selected changes.
- `public/catalog.js` — build-sheet choices, display labels and color swatches.
- `server.js` — local HTTP server, build-sheet validation and image editing integration.

The prototype runs on loopback for one studio workstation. A render is a visual proposal; wheel fitment, ride-height clearance and paint matching still need to be checked by the shop.
