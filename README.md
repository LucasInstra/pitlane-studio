# Pitlane Studio

A local web prototype for car customization studios. Load the client’s car, choose body color, paint finish, wheels and ride height, then photograph the proposed build in a consistent neutral-gray studio. Generate a single preview or a four-angle final sheet and compare either with the original.

[See the GPT Image 2 four-view example](examples/studio-sheet.jpg), generated at low quality from the included coupe drawing and a wheel-detail crop with Cobalt paint selected.

**Edit the image prompt in [IMAGE_PROMPT.md](IMAGE_PROMPT.md).** Change the **Final** paragraph to control the composition of the one output image. For example, replace the four-angle directions with “Deliver one full-car, front three-quarter studio photograph with no panels or captions.” Keep the headings intact. After saving locally (or pulling a teammate’s edit), the next render uses the new wording without a restart.

## Open the design bay

Requires **Node.js 22.9+**. There are no package dependencies or build steps. From the repository directory:

```sh
npm start
```

Open **http://127.0.0.1:3000**. Without a configured image service you can load a JPEG, PNG or WebP (up to 8 MB) and explore the build sheet. Every category starts on **Original**; only selected changes are requested in the edit.

## Enable AI renders

Copy `.env.example` to `.env` next to `server.js`, then choose a provider.

**Azure AI Foundry:** Use an Azure public-cloud GPT Image deployment that supports image edits. If someone has shared a test configuration with you, save it as **`.env` next to `package.json`** and run `npm start`. With a resource key in the file, you don’t need an Azure account or Azure CLI.

For your own deployment, look up the resource and deployment with Azure CLI:

```sh
az cognitiveservices account show -g <resource-group> -n <resource-name> --query properties.customSubDomainName -o tsv
az cognitiveservices account deployment list -g <resource-group> -n <resource-name> --query "[].{Deployment:name,Model:properties.model.name,ImageEdits:properties.capabilities.imageEdits}" -o table
```

Set `AZURE_OPENAI_RESOURCE` to the subdomain from the first command and `AZURE_OPENAI_DEPLOYMENT` to the **deployment name** from the second. For authentication, either set `AZURE_OPENAI_API_KEY` to a key from that resource or leave it blank and run `az login` using an identity with inference access. The server uses these credentials to call the resource’s `/openai/v1/images/edits` endpoint. A resource key works across deployments in that resource; use a dedicated test resource when sharing one.

**Direct OpenAI:** Leave the Azure settings blank and set `OPENAI_API_KEY` to a key with access to an image-editing model. The default is `gpt-image-2`; set `OPENAI_IMAGE_MODEL` to choose another compatible GPT Image model.

`IMAGE_QUALITY=low` is the default for both previews and finals. Set it to `medium` in `.env` and restart if you want more detail at higher cost.

Restart `npm start`, load the primary photo and select at least one change. Optionally add up to two reference photos of **the same car** (8 MB each). A side or rear view is especially useful: the model has to infer details that are hidden in every source photo.

- **Render preview** requests one image close to the primary photo’s angle, with studio lighting and background.
- **Render final** requests one 1536 × 1024 PNG. The default prompt places front three-quarter, side, rear three-quarter and straight-on front views in a 2 × 2 layout. You can go straight to the final without paying for a preview. Both modes use the original photos and the same build sheet; only the selected vehicle parts should change.

Each button makes **one billable image edit**. Reference photos add image-input tokens. Photos stay in the browser until rendering; the local server forwards them and the build sheet to the configured provider. Credentials stay server-side. Preview and final remain available to compare and download until you change the build or photos or close the tab.

## Project layout

- `public/index.html`, `public/app.js`, `public/studio.css` — the design bay, photo preview and before/after controls.
- `IMAGE_PROMPT.md` — all wording sent to the image model: vehicle identity, studio lighting, composition and selected changes.
- `public/catalog.js` — build-sheet choices, display labels and color swatches.
- `server.js` — local HTTP server, build-sheet validation and image editing integration.

The prototype runs on loopback for one studio workstation. A render is a visual proposal; wheel fitment, ride-height clearance and paint matching still need to be checked by the shop.
