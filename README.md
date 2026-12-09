# ShotCraft

**App Store & Google Play screenshot studio.** Design pixel-perfect store screenshots in your browser, then export every store size as a zip — no account, no backend, no uploads.

- **32 parametric themes** across 10 vibes (minimal, dark, neon, editorial, retro, pastel, corporate…)
- **Every store size**: iPhone 6.9″ (required), iPad 13″ (required), iPhone 6.5″, Mac, Google Play phone/tablet/feature graphic
- **Device frames**: iPhone Dynamic Island, Android punch-hole, iPad, MacBook, frameless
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
| Themes | ~4 | 18 (style-specific) | Paid gallery | **32 parametric** |
| All store sizes | Basic | Partial | All | **Every required size** |
| Export zip | ✅ | ✅ | Paywalled | ✅ Free |
| Agent usable (MCP) | ❌ | ❌ | ❌ | ✅ Native |
| Device frames | iPhone/Android | iPhone/Android | Many | iPhone/Android/iPad/Mac/frameless |
| Cost | Free | Free | Paid | Free, MIT |

---

## Using the studio

Open the page, upload your app screenshots, write the copy, pick a theme, then:

1. **Edit** each slide — headline, subheadline, eyebrow tag, screenshot position/zoom inside the device frame.
2. **Theme** — switch between 32 themes; every one recolors, re-typographs and re-lays-out your deck instantly.
3. **Export** — pick the required store sizes (or every size) and download a single zip of store-ready PNGs.

Keyboard: `←` / `→` move between slides; `Ctrl+E` opens export.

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
| `list_themes` | Browse all 32 themes with ids |
| `list_sizes` | Every store size + required flags |
| `list_devices` | Device frame catalog |
| `get_copy_ideas` | Headline formulas, eyebrow labels, 5-slide deck arc |
| `recommend_theme` | Theme recommendation by app category |
| Resources: `shotcraft://themes`, `shotcraft://sizes`, `shotcraft://vibes` |

### Example agent workflow

```
1. get_copy_ideas            # write outcome-first copy
2. recommend_theme "fitness" # pick Midnight Pro or Neon Athletic
3. list_sizes                # confirm the required set
4. generate_screenshots      # write the full zip-ready PNG set
```

The renderer is **isomorphic**: the browser editor, the CLI (`npm run cli`) and the MCP server all share `src/core/renderer.ts`, so output is byte-identical everywhere.

---

## CLI

```bash
npm i && npm run build:mcp   # build the MCP bundle once
npm run cli themes
npm run cli sizes
npm run cli render --theme midnight-pro --headline "Ship faster" \
    --screenshot ./home.png --sizes iphone-6.9,play-phone --out ./out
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
