import { build } from "esbuild";

const common = {
  bundle: true,
  platform: "node",
  target: "node20",
  format: "esm",
  sourcemap: false,
  logLevel: "warning",
  external: [
    "@napi-rs/canvas",
    "@modelcontextprotocol/server",
    "@modelcontextprotocol/core",
    "@modelcontextprotocol/*",
    "zod",
    "zod/v4",
    "jszip"
  ],
  banner: {
    js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);"
  }
};

await build({ ...common, entryPoints: ["mcp/server.ts"], outfile: "mcp/dist/server.mjs" });
await build({ ...common, entryPoints: ["mcp/cli.ts"], outfile: "mcp/dist/cli.mjs" });
await build({ ...common, entryPoints: ["mcp/selfcheck.ts"], outfile: "mcp/dist/selfcheck.mjs" });

console.log("MCP bundles written to mcp/dist/");
