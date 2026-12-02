# Pitlane Studio

A local web prototype for car customization studios. Load the client’s car, pick parts in **Customize** (paint and body, wheels, body kit, stance), then render the proposed build in a consistent neutral-gray studio. A preview uses the preview photo’s angle. A final uses the client’s photos, or, with **Four views**, a 2×2 sheet where the studio sets each photo’s angle and the model draws the missing angles, each one once. Optionally, Jev — the decision model included with OpenCode Go — reads the photo and fills the car’s make, model family and body style from the FIPE catalog.

[Compare a source sheet and its live MAI final](examples/photographed-views-comparison.jpg): the two blue views on the left are demo inputs; the green views on the right are the requested paint change. The earlier [MAI Image 2.7](examples/mai-image-2.7-studio-sheet.jpg) and [GPT Image 2](examples/studio-sheet.jpg) examples extrapolated four angles from one drawing.

**Edit the image prompt in [IMAGE_PROMPT.md](IMAGE_PROMPT.md).** Keep the headings intact; each build-sheet option has a `### <category>.<option>` section. The server fills `{{view_count}}`, `{{change_count}}`, `{{panel_list}}` and `{{vehicle}}`, numbers the selected changes and closes with the **Checklist**. The next render uses the saved wording without a restart. Parts, body styles and view angles live in [`public/catalog.js`](public/catalog.js) and also reload without a restart; only changes to `server.js` need one.

## Open the design bay

Requires **Node.js 22.9+**. From the repository directory, install the locked dependencies and start the studio:

```sh
npm ci
npm start
```

Open **http://127.0.0.1:3000**. Without a configured image service you can load a JPEG, PNG or WebP (up to 8 MB) and explore the parts. Every category starts on **Original**; only selected changes are requested in the edit.

**http://127.0.0.1:3000/dev.html** opens the same design bay with dev tools for testing prompts: a **DEV** panel (bottom left) that applies a fixed test build or a build saved in this browser, and **Copy log** next to Download, which copies one image with the original, the preview and the final and the build written underneath.

## Enable AI renders

Copy `.env.example` to `.env` next to `server.js`, then choose a provider.

**MAI Image 2.7 on Microsoft Foundry:** Both render buttons use the [MAI image edits API](https://learn.microsoft.com/en-us/azure/foundry/foundry-models/how-to/use-foundry-models-mai-image). If someone has shared a MAI test configuration with you, save it as **`.env` next to `package.json`** and run `npm start`. With a resource key in the file, you don’t need an Azure account or Azure CLI.

For your own deployment, look up the resource and deployment with Azure CLI:

```sh
az cognitiveservices account show -g <resource-group> -n <resource-name> --query properties.customSubDomainName -o tsv
az cognitiveservices account deployment list -g <resource-group> -n <resource-name> --query "[].{Deployment:name,Model:properties.model.name,ImageEdits:properties.capabilities.imageEdits}" -o table
```

Deploy both models on the same Foundry resource and set `AZURE_MAI_RESOURCE` to its subdomain. **Quick preview** uses `MAI-Image-2.7-Flash` for faster, lower-cost edits; **Generate final** uses `MAI-Image-2.7`. If your deployments have custom names, set `AZURE_MAI_PREVIEW_DEPLOYMENT` for previews and `AZURE_MAI_DEPLOYMENT` for finals.

For authentication, either set `AZURE_MAI_API_KEY` to a key from that resource or leave it blank and run `az login` using an identity with inference access. The server sends the prompt and photos to `https://<resource>.services.ai.azure.com/mai/v1/images/edits`. MAI accepts JPEG and PNG; the browser converts WebP uploads to JPEG locally for rendering. MAI edits return a PNG and do not accept GPT Image’s quality or size settings.

**GPT Image alternative:** Existing `AZURE_OPENAI_RESOURCE`, `AZURE_OPENAI_DEPLOYMENT`, and optional `AZURE_OPENAI_API_KEY` configurations still use Azure OpenAI when the MAI settings are blank. For direct OpenAI, leave all Azure settings blank and set `OPENAI_API_KEY`; `OPENAI_IMAGE_MODEL` defaults to `gpt-image-2`. `IMAGE_QUALITY` applies only to GPT Image and defaults to `low`.

Restart `npm start`, load one to four photos of the same car (8 MB each) and select at least one change.

**Recognize the car (optional):** with an OpenCode Go subscription, loading a photo runs the detection automatically (the **Detect from photo** button re-runs it): the preview photo goes to [Jev](https://opencode.ai/v2/docs/console/go/#decision-models), which chooses the make and the model family from the [FIPE](https://deividfortuna.github.io/fipe/) catalog (Brazil, free, no key). Jev answers with a confidence, and the studio fills **Make and model** and, above 70% confidence, **Body style**. When the model choice is close (under 60%, or the runner-up within 15 points), the studio fills nothing and shows the candidates as buttons, so a guess is never applied for you. A name typed by the studio is never overwritten, adding another photo of the same car keeps the identity and asks Jev whether the set still shows one car model (a mismatch blocks rendering until the set is fixed, or the studio overrules it with **They are the same car**), replacing the photo set clears both detected fields before the new photo is read, and both fields stay editable. Set `OPENCODE_API_KEY` in `.env` to enable it. `VEHICLE_DECISION_MODEL` (default `jev-1.14`), `VEHICLE_DECISION_URL`, `VEHICLE_CATALOG_URL` and `VEHICLE_CATALOG_FALLBACK_URL` are optional. The free FIPE endpoints throttle anonymous traffic; when the first catalog answers 429 the studio retries on [BrasilAPI](https://brasilapi.com.br/docs#tag/FIPE), which serves the same brands and models, and both lists are cached in memory. To drop the catalog API entirely, run `npm run refresh-catalog` once: it writes `.cache/fipe-catalog.json` (gitignored) with every make and model name, and the studio reads that file before any request. Refresh it when the FIPE table changes; delete it (or set `VEHICLE_CATALOG_FILE=off`) to go back to the live catalog. A detection is two decision requests, about 10K input tokens, billed at list price against the Go decision limit; the photo goes only to the configured decision endpoint.

- **Photos:** **Load photos** starts the set; **Add photo** appends to it, up to four, and **Replace all** starts over. With several photos, click a tile to make it the **Main** (preview) photo; the × on a tile removes it.
- **Customize:** pick a group (**Paint & body**, **Wheels**, **Body kit**, **Stance**), then open a part to see its options. **Reset** puts the open group back on Original, **Undo** and **Redo** (Ctrl+Z, Ctrl+Shift+Z) step through part changes, and the **Build summary** under the image lists every change; a yellow dot marks a part that no render shows yet.
- **Use my product:** in **Wheels** or **Body kit**, upload a photo of the real part the client picked (JPG, PNG or WebP, up to 8 MB) and choose what it replaces in **Apply to** (wheels, rear spoiler or front splitter). The render gets that photo as its last image and the `product.*` wording from IMAGE_PROMPT.md; the part's catalog options lock on Original until **Delete**. A product link cannot be loaded: save the image from the shop and upload it. With a product, a final uses at most three photos (the service takes five images per edit).
- **Vehicle:** set the **Body style** (or leave *Detect from photos*) and, optionally, the **Make and model**. Both keep the car's shape, especially in generated views. Loading a photo detects both automatically when the make and model field is empty; **Detect from photo** re-runs it.
- **Final layout:** each photo count switches to its default and says so; the studio can change it, and a notice says which angles the model draws:
  - one photo: **This photo** (the final keeps its framing); **Four views** is offered but marked not recommended, since the model draws three angles from one photo;
  - two photos: **Your photos** side by side, or **Four views** with two drawn angles;
  - three photos: **Four views**, your three angles plus the missing one drawn, or **Your photos**;
  - four photos: **Your photos** in a 2×2 sheet, or **Studio views**, a new 2×2 studio shoot (Front 3/4, Side, Rear 3/4, Front) drawn entirely by the model with your photos as references (`plan=studio`, **Final studio views** in IMAGE_PROMPT.md).

  In Four views, set each photo's camera angle on its tile (guessed at first from file names such as `traseira.jpg`). The preview always uses the main photo. **Source views** shows the sheet before you render.
- **Car model popup:** when Jev does not get the car on the first try (a close call between models, or the make without a model), a popup recommends choosing the model and lists the candidates with their odds; **Type it myself** opens the field and **Not now** keeps the candidates under it.

Then render:

- **Quick preview** edits the main photo at its original angle, with studio lighting and background (on MAI, with `MAI-Image-2.7-Flash`). The other photos go along as detail references.
- **Generate final** delivers a **1920 × 1080 (16:9) PNG** (on MAI, with `MAI-Image-2.7`). Photos are centered with neutral padding where needed, never cropped, flipped or stretched. The final is always made from the original photos, never from the preview, so it can differ from the preview in details.
- **Original**, **AI preview** and **Final** switch the image on screen. **Compare** slides between the original photo and the last render opened; **Download** saves the render on screen. **Previous preview** shows the preview a newer one replaced, **Fit** switches between the whole image and a filled frame, and **Present** shows the image full screen.

Each button makes **one billable image edit**. Extra photos and the source sheet add image-input tokens. Photos stay in the browser until rendering; the local server forwards the inputs and build sheet to the configured provider. Credentials stay server-side. Renders stay on screen after a part change (labeled **earlier build**) and after switching, adding or removing photos (labeled **other photos**); Compare keeps the image each render was made from. **Replace all** starts a new car and clears the renders.

Check identifying details (tailgate, lamps, badges, wheels) before showing a concept to a client:

- A generative edit redraws the whole image, so even photographed angles can drift.
- Angles drawn in **Four views** are the model's estimate.
- Rear parts (diffuser, exhaust tips) only show when a photo or a drawn panel shows the rear.
- MAI does not reliably follow small size steps such as **Wheel size +1 inch**; compare the result with the original photo.

## Project layout

- `public/index.html`, `public/app.js`, `public/studio.css` — the design bay: photo rail, stage with compare and download, build summary and the Customize panel.
- `public/dev.html`, `public/local-tools.js` — the dev page: the design bay plus test builds, saved builds and Copy log.
- `public/views.js` — DOM-free helpers for the photo sheet: angle guessing, the four-view plan and the 16:9 tile grid.
- `public/catalog.js` — build-sheet parts and groups, body styles, view angles and upload limits.
- `vehicle.js` — optional vehicle recognition: resizes the photo, asks the Jev decision model on OpenCode Go for the make, model family and body style, and builds the choices from the FIPE catalog (local snapshot or live API).
- `scripts/refresh-catalog.mjs` — writes the local FIPE snapshot used by vehicle.js.
- `public/logo.svg`, `public/coupe.svg` — favicon and the drawing shown before a photo is loaded.
- `IMAGE_PROMPT.md` — all wording sent to the image model: vehicle identity, proportions and detail rules, studio lighting, composition and every option.
- `server.js` — local HTTP server: serves the plain files in `public/`, validates the build sheet and photos, builds the prompt and calls the image service.
- `test/` — `npm test` runs the server against a stand-in image service (no network, nothing billed) and unit-tests `views.js`.

## Test

```sh
npm test
```

The tests cover prompt wording for every option, request validation (photos, four-view plans, body styles), host and origin checks, catalog reload, the 16:9 framing of finals, the photo-sheet helpers and vehicle recognition against a stand-in decision model and catalog.

The prototype runs on loopback for one studio workstation. A render is a visual proposal; wheel fitment, ride-height clearance and paint matching still need to be checked by the shop.
