# ShotCraft

**App Store & Google Play screenshot studio.** Design pixel-perfect store screenshots in your browser, then export every store size as a zip — no account, no backend, no uploads.

- **63 parametric themes** across 10 moods (minimal, dark, neon, editorial, retro, pastel, corporate…)
- **Six frame compositions** — split, hero, editorial, store, overlay, minimal — so decks don't all look like the same template
- **Every store size**: iPhone 6.9″ (required), iPad 13″ (required), iPhone 6.5″, Mac, Google Play phone/tablet/feature graphic
- **True-to-life device frames**: nine models with per-model rails, buttons, islands, chins and decks — iPhone 16 Pro Max / Pro / 16 / SE, Pixel 9 Pro / 9, Galaxy S25, iPad Pro, MacBook
- **Batch ZIP export**, slide deck editor, copywriting formulas, localization-ready
- **Built-in MCP server** so AI agents (Claude, Cursor, OpenCode…) can generate screenshots programmatically
- Zero backend — renders locally in your browser via the Canvas API

> Live: https://bilalmesk.github.io/shotcraft/ · Source: https://github.com/Bilalmesk/shotcraft

---

## Why ShotCraft

Most screenshot tools are locked behind SaaS subscriptions and give you a handful of generic backgrounds. ShotCraft ships the whole toolkit:

| | ashots | ParthJadhav | Screenhance | ShotCraft |
|---|---|---|---|---|
| Runs locally | ✅ | ⚠️ Cloud | ❌ SaaS | ✅ |
| Themes | ~4 | 18 (style-specific) | Paid gallery | **63 parametric** |
| All store sizes | Basic | Partial | All | **Every required size** |
| Export zip | ✅ | ✅ | Paywalled | ✅ Free |
| Agent usable (MCP) | ❌ | ❌ | ❌ | ✅ Native |
| Device frames | iPhone/Android | iPhone/Android | Many | 9 true-to-life models |
| Cost | Free | Free | Paid | Free, MIT |

---

## Using the studio

Choose **Auto Design**, add your screenshots and select the store sizes. Add the app name and, if you have one, a short benefit or description in the intended language. An optional icon helps establish the brand colors. Generate the set, then open **Review set** to compare 160px previews or **Full size** to inspect export pixels.

Use **Content** for copy, **Design** for composition, crops, floating detail cards, background layers and typography, and **Device** for framing. Design also offers per-format overrides. **Try another composition** changes the selected slide and keeps its copy. **Project** saves or opens a portable JSON with embedded originals. **Export** downloads numbered 8-bit RGB PNGs grouped by store size. A selected Google Play feature graphic uses the lead slide in a dedicated landscape composition.

Studio analyzes the captures on-device for color, detail, likely duplicates and visual focus. It uses product facts you enter and keeps copy sparse when those facts are absent. The MCP workflow adds semantic image analysis through the connected agent.

Open the page, upload your app screenshots, write the copy, pick a theme, then:

1. **Edit** each slide — headline, subheadline, eyebrow tag, screenshot position/zoom inside the device frame.
2. **Themes** — search 63 themes, star favorites and preview them on the current slide. Applying a theme to an Auto Design project keeps its editable layouts and detail cards.
3. **Export** — pick the required store sizes (or every size) and download a single zip of store-ready PNGs.

Keyboard: `←` / `→` move between slides; `Ctrl+E` opens export.

### Six compositions

Each theme carries a default composition; switch it per slide in **Design → Composition**.

| Composition | Framing |
|---|---|
| `split` | Headline above a full device, classic store layout |
| `hero` | Oversized type, stage-lit device with a glow and floor rings |
| `editorial` | Type column with an offset device and a hairline rule |
| `store` | Accent rule above a compact headline and a large device |
| `overlay` | Full-height device with a floating caption card over the bottom |
| `minimal` | Small eyebrow, breathing device, single quiet line below |

---

## MCP server for AI agents

ShotCraft includes an MCP server that agents can call to render screenshots without touching the UI.

### Connect to your agent

In your agent config (e.g. `opencode.json`), add:

```json
{
  "mcpServers": {
    "shotcraft": {
      "command": "node",
      "args": ["/absolute/path/to/shotcraft/mcp/dist/server.mjs"],
      "env": {}
    }
  }
}
```

### Available tools

| Tool | What it does |
|---|---|
| `generate_screenshots` | Render a full deck (all slides × all sizes) to PNG files on disk |
| `render_slide` | Render one slide to a single PNG |
| `list_themes` | Browse all 63 themes with IDs |
| `list_sizes` | Every store size + required flags |
| `list_devices` | Nine-model device catalog with hardware details |
| `get_copy_ideas` | Headline formulas, eyebrow labels, 5-slide deck arc |
| `recommend_theme` | Theme recommendation by app category |
| `inspect_captures` | Return actual screenshot previews with stable capture IDs for visual reasoning |
| `auto_design` | Build a portable editable project and render a review sheet |
| `review_design` | Render at thumbnail size and optionally revise specific slides or deck styling |
| Resources: `shotcraft://themes`, `shotcraft://sizes`, `shotcraft://vibes` |

Every slide accepts `layout.composition` (`split`, `hero`, `editorial`, `store`, `overlay`, `minimal`) and `device.model` (e.g. `iphone-16-pro-max`, `iphone-se`, `pixel-9-pro`, `galaxy-s25`).

### Auto Design agent workflow

Load the `design_store_screenshots` prompt. Call `inspect_captures` with the local screenshot paths. Use the sheet to identify each visible outcome and choose which captures to include. Pass short, evidence-backed copy and optional normalized source regions to `auto_design`. Inspect the returned image and use `review_design` to adjust weak slides. Render any slide separately with `render_slide`, then call `generate_screenshots` with the final project path.

A tested `generate_screenshots` invocation looks like this. Supply absolute paths when your MCP client starts the server outside the checkout.

```json
{
  "name": "generate_screenshots",
  "arguments": {
    "projectPath": "test-output/auto-design/pine-ledger/project.json",
    "sizes": ["play-phone", "iphone-6.9", "play-feature"],
    "outDir": "test-output/auto-design/pine-ledger/exports"
  }
}
```

`auto_design` and `review_design` provide the editable project and rendered preview paths. The export tool returns the PNG and ZIP paths. Saved projects can be reopened in Studio. Legacy theme-and-slide tool inputs are still supported.

Studio, the CLI and MCP share `src/core/renderer.ts`. Different canvas hosts may rasterize edges and text slightly differently. Rendering runs offline in both hosts. Semantic screenshot interpretation and copy require a vision-capable MCP client or user-supplied product facts.

To rerun the three-product demo after building MCP, save [Luca Bravo’s lake photograph](https://unsplash.com/photos/banff-national-park-canada-oV4bR3YoR_s) under `test-output/auto-design/assets/lake.jpg`, then run `node scripts/demo-auto-design.mjs`. The script builds local fixtures, calls the stdio server, checks PNG dimensions and ZIP contents, and writes each editable project and before-and-after sheet under `test-output/auto-design/`.

---

## CLI

```bash
npm i && npm run build:mcp   # build the MCP bundle once
npm run cli themes
npm run cli sizes
npm run cli render --theme midnight-pro --headline "Ship faster" \
    --screenshot ./home.png --composition hero --model iphone-16-pro-max \
    --sizes iphone-6.9,play-phone --out ./out
```

Or render a full deck from JSON:

```bash
npm run cli deck --file deck.json
```

`deck.json` shape:
```json
{
  "theme": "midnight-pro",
  "appName": "my-app",
  "sizes": ["iphone-6.9", "ipad-13", "play-phone"],
  "slides": [
    { "headline": "Track every train, live", "eyebrow": "NEW", "screenshotPath": "./screenshots/home.png" },
    { "headline": "Real-time delays", "subheadline": "Never miss a connection" }
  ]
}
```

---

## Requirements & sizes (verified, Dec 2026)

| Store | Size | Portrait | Required? |
|---|---|---|---|
| App Store | iPhone 6.9″ | 1320×2868 | Yes (if app runs on iPhone) |
| App Store | iPad 13″ | 2064×2752 | Yes (if app runs on iPad) |
| App Store | iPhone 6.5″ | 1284×2778 | Optional fallback |
| App Store | Mac | 2880×1800 | Optional |
| Google Play | Phone | 1080×1920 | Yes |
| Google Play | Feature graphic | 1024×500 | Yes |
| Google Play | 7″ / 10″ tablets | various | Optional |

Files: PNG or JPEG, no alpha/transparency. ShotCraft exports opaque PNGs.

---

## Fonts

Ships with self-hosted Open Font License fonts (Inter, Space Grotesk, Playfair Display, DM Serif Display, JetBrains Mono, Caveat, Archivo Black, Poppins). Nothing is fetched at render time.

---

## Develop

```bash
npm i
npm run dev        # http://localhost:5180
npm run build      # static export to dist/
npm run build:mcp  # bundle MCP server + CLI to mcp/dist/
npm run selfcheck  # CI: render a theme matrix and validate PNGs
```

---

## License

MIT © 2026 Bilalmesk. See `LICENSE`.
