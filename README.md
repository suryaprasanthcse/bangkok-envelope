# Bangkok ย.8 development envelope

**Live:** https://bangkok-envelope.netlify.app

A static feasibility tool for condo and office plots. The demo opens on Charoen Nakhon Road in Khlong San. Draw or edit a plot, tag its road edge, and compare envelope steps and concept designs against the cited rules.

## Run locally

```powershell
npm ci
npm run dev
```

The browser gates use an installed Microsoft Edge. Set `PW_CHANNEL=chrome` if you use an installed Chrome. The default development address is `http://localhost:5173/`.

## Build and preview

```powershell
npm run check
npm run build
npm run preview
```

`npm run check` runs G0–G8. G8 builds and tests both mount paths, checks the compressed JavaScript budget, and scans for credential patterns. The root release assets are in `dist/`.

## Deploy the static files

For a site served at the domain root, publish the contents of `dist/` with your preferred static host. For a project site mounted under a path, set that path at build time. For example, in PowerShell:

```powershell
$env:VITE_BASE = "/my-project/"
npm run build
npm run preview
Remove-Item Env:VITE_BASE
```

Open `http://localhost:4173/my-project/` during that preview, then publish the resulting `dist/` to the same mount path. Serve the WebAssembly file with `application/wasm`.

The app reads its committed site data and calculations locally. The online basemap uses OpenFreeMap without a key, and the local map takes over if the provider is unavailable. See [Attribution](ATTRIBUTION.md), [the rules research](RESEARCH.md), and [project decisions](DECISIONS.md).
