// Run from the workspace root. Build both independent ES entries in memory.
// Include the shared shader and the same embedded SVG, exclude the review UI.
import { build } from "vite";
import { gzipSync } from "node:zlib";
for (const name of ["mesh", "sdf", "integrated"]) {
  const entry = "virtual:static-" + name;
  const dir = "/examples/studio/comparison";
  const result = await build({
    configFile: false,
    logLevel: "error",
    plugins: [
      {
        name: "review-entry",
        resolveId(id) {
          if (id === entry) return "\0" + id;
        },
        load(id) {
          if (id === "\0" + entry)
            return name === "integrated"
              ? 'export {createRobot} from "/packages/core/src/renderer.ts"'
              : `export {make} from "${dir}/${name}.ts";export {loadLogo} from "${dir}/shared.ts";`;
        },
      },
    ],
    build: {
      write: false,
      minify: "esbuild",
      modulePreload: false,
      rollupOptions: { input: entry, preserveEntrySignatures: "strict" },
    },
  });
  const code = result.output.find((o) => o.type === "chunk").code;
  if (!code.includes("data:image/svg"))
    throw Error("Missing inline brand asset");
  console.log(
    name,
    Buffer.byteLength(code),
    "bytes minified,",
    gzipSync(code).length,
    "bytes gzip",
  );
}
