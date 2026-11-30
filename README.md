# Pitlane Studio

A local web prototype for car customization studios. During a consultation, load a photo of the client’s actual car, choose body color, paint finish, wheels and ride height from a racing-game-style build sheet, then render a concept on that photo. Switch between the original and the concept and download the result as a PNG.

## Open the design bay

Requires **Node.js 22.9+**. There are no package dependencies or build steps. From the repository directory:

```sh
npm start
```

Open **http://127.0.0.1:3000**. Without an API key you can load a JPEG, PNG or WebP (up to 8 MB) and explore the build sheet. Every category starts on **Original**; only selected changes are requested in the edit.

## Enable AI renders

1. Copy `.env.example` to `.env` next to `server.js`.
2. Set `OPENAI_API_KEY` to a key with billing and access to an OpenAI image-editing model. The default is `gpt-image-1.5`; set `OPENAI_IMAGE_MODEL` to use another compatible GPT Image model.
3. Restart `npm start`, load a photo, select at least one change and click **Render concept**. Each render makes a billable image edit.

The photo stays in the browser until rendering. The local server forwards it and the selected changes to [OpenAI’s image edits endpoint](https://platform.openai.com/docs/api-reference/images/createEdit). The key stays server-side, and Pitlane does not write photos or renders to disk. Download a concept before changing the build sheet, replacing the source photo or closing the tab.

## Project layout

- `public/index.html`, `public/app.js`, `public/studio.css` — the design bay, photo preview and before/after controls.
- `public/catalog.js` — shared customization options and the edit instruction for each choice.
- `server.js` — local HTTP server, build-sheet validation and image editing integration.

The prototype runs on loopback for one studio workstation. A render is a visual proposal; wheel fitment, ride-height clearance and paint matching still need to be checked by the shop.
