# Bangkok ย.8 development envelope explainer

Study and demo video. [Live tool](https://bangkok-envelope.netlify.app) · [Source repository](https://github.com/suryaprasanthcse/bangkok-envelope)

## Render

From the repository root, with the project dependencies installed, run:

```powershell
node video/render.mjs
```

The renderer uses the repository's Playwright with installed Microsoft Edge and `ffmpeg` / `ffprobe` on PATH. It runs the production build into a temporary directory under `video/out/`, serves it on port 4317, and closes the server and removes the build after the capture. Edge opens in a fresh context. The render requires the online OpenFreeMap tiles and checks that the provider serves a vector tile before capturing. For an explicitly labelled capture using the app's committed local 3D site map, run `node video/render.mjs --local-map`.

For a narration edit, reuse the existing picture without recapturing the browser:

```powershell
node video/render.mjs --narration-only
```

The narration uses an installed English Windows text-to-speech voice, with FFmpeg's `flite` filter as the local fallback. The cue tables in [script.md](script.md) contain the caption copy, spoken explanation, timing and source notes. [scenes/](scenes/) contains the diagram artwork and composition. The full render writes:

- `video/out/explainer.mp4` in H.264 at 1920 × 1080 and 30 fps, with burned-in visual cues and an AAC voiceover.
- [explainer.srt](explainer.srt) for the visual cues and [narration.srt](narration.srt) for the spoken explanation.
- Four PNG review stills in `video/out/stills/`.

## YouTube

Use **Unlisted** visibility for the MP4. Upload [narration.srt](narration.srt) as English captions for the spoken track. Add the verified watch URL here after the upload.
