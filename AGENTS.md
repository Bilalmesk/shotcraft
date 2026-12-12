# ShotCraft — agent instructions

ShotCraft is a zero-backend App Store / Google Play screenshot studio plus an MCP server that lets AI agents render screenshots programmatically.

## Core layout

```
src/core/        # shared, pure-TS types + themes + renderer (works in browser + Node)
src/app/         # browser editor UI (store, inspector, preview, export)
mcp/server.ts    # MCP server (stdio) — same renderer as the web app
mcp/cli.ts       # CLI wrapper
mcp/dist         # esbuild-bundled MCP server + CLI (+ selfcheck)
scripts/         # build-mcp.mjs, fetch-fonts.mjs
public/fonts/    # self-hosted OLF fonts
```

## Key invariants

- `src/core/renderer.ts` is **isomorphic**: the browser editor, the CLI and the MCP server all call into it. Never add DOM APIs here — host injects the image loader and font mapper.
- Theme changes are pure data in `src/core/themes.ts` (39 themes). A theme is palette + typography + layout defaults + decoration names; the renderer composes.
- Store sizes come from verified specs (`src/core/specs.ts`) — iPhone 6.9″ 1320×2868 and iPad 13″ 2064×2752 are required by Apple; sizes must match exactly.
- `drawText` in `src/core/renderer.ts` fits its block to the box it is given: it wraps with the letter spacing it actually draws with, breaks a word that is wider than the box (at hyphens, then by character), and shrinks the type until the whole block fits the region height. A headline must never run into the device or off the poster, and nothing is ever truncated with an ellipsis: every word the author wrote stays on the slide.
- Small text has to be readable: the eyebrow (accent) and the subheadline (muted ink) are drawn through `readableOn(colour, background)`, which returns the theme's own colour untouched when it already clears 4.5:1 and otherwise walks it toward black or white, whichever needs the smaller change, until it does. 15 of the 39 themes needed it; the other 24 render byte-identically. Never lower the floor, and never move the headline, the background or any other colour to fix a contrast problem.
- `public/fonts/` is committed. Fonts load via FontFace (browser) / GlobalFonts.registerFromPath (Node).

## Useful commands

- `npm run dev` — browser editor
- `npm run build` — static export → `dist/` (GitHub Pages via `.github/workflows/deploy.yml`)
- `npm run build:mcp` — bundle MCP server + CLI → `mcp/dist/`
- `npm run selfcheck` — CI: render a theme matrix, assert valid non-blank PNGs
- `npm run mcp` — run MCP server over stdio

## Agent setup (user's opencode.json)

Add this under `mcpServers` (adjust the path to where you cloned ShotCraft):

```json
{
  "mcpServers": {
    "shotcraft": {
      "command": "node",
      "args": ["/absolute/path/to/shotcraft/mcp/dist/server.mjs"]
    }
  }
}
```

Then agents can call `generate_screenshots`, `render_slide`, `list_themes`, `list_sizes`, `get_copy_ideas`, `recommend_theme`.

## Export contract

- PNG only, opaque (no alpha), RGB.
- Width × height must equal an accepted store size exactly.
- Multi-slide decks render as numbered PNGs inside per-size folders.

## Testing

Add a render test: call `renderToPng` from `src/core/renderer.ts` (browser) or `renderToPng` from `mcp/dist` (Node), assert PNG magic bytes and that file size > ~5 KB (non-blank). Keep the full `selfcheck.ts` matrix green before merging.

## No backend, no secrets

Nothing in ShotCraft touches a network at render time. Images stay in localStorage (browser) or on disk (CLI/MCP). There are no API keys.
