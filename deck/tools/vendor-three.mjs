// Run with the locked versions of three and esbuild in the authoring checkout.
// Patches apply in memory. Never edit node_modules or the generated bundle.
import { build, transform } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { basename, dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const version = JSON.parse(readFileSync(join(root, "node_modules/three/package.json"), "utf8")).version;
const out = join(root, "vendor", `three-${version}.iife.min.js`);

// Match the readable source before minification. A new upstream version must be reviewed.
function replaceOnce(text, before, after) {
  if (text.split(before).length !== 2) throw Error(`Review three.js ${version} near ${before}`);
  return text.replace(before, () => after);
}
function prepare(path) {
  let source = readFileSync(path, "utf8");
  if (basename(path) === "three.core.js") {
    // Keep the original UUID layout, with browser-generated random words.
    const words = [0, 1, 2, 3].map(i => `const d${i} = Math.random() * 0xffffffff | 0;`).join("\n\t");
    source = replaceOnce(source, words, "const [d0, d1, d2, d3] = crypto.getRandomValues(new Uint32Array(4));");
    // Both renderer branches assign the depth flag before its first read.
    return replaceOnce(source, "let reversedDepthBuffer = false;", "let reversedDepthBuffer;");
  }
  // Numeric uniforms are already flat. Vectors and matrices need conversion.
  source = replaceOnce(source, "if ( firstElem <= 0 || firstElem > 0 ) return array;",
    "if ( ! Number.isNaN( Number( firstElem ) ) ) return array;");
  source = replaceOnce(source, "let updateBuffers = false;", "");
  return replaceOnce(source, "updateBuffers = needsUpdate( object, geometry, program, index );",
    "const updateBuffers = needsUpdate( object, geometry, program, index );");
}

const result = await build({
  absWorkingDir: root,
  stdin: { contents: 'import * as THREE from "three"; window.THREE = THREE;', resolveDir: root },
  bundle: true,
  format: "iife",
  minify: true,
  legalComments: "none",
  target: "es2020",
  write: false,
  plugins: [{
    name: "prepare-three",
    setup(builder) {
      builder.onLoad({ filter: /three\.(core|module)\.js$/ }, ({ path }) => ({ contents: prepare(path), loader: "js" }));
    }
  }]
});
const license = readFileSync(join(root, "node_modules/three/LICENSE"), "utf8").trim();
const banner = `/*! three.js ${version} | MIT License\n${license}\n*/\n`;
// Print the compact syntax with explicit statement endings, including before
// a closing brace. Only the license banner is kept from the original comments.
const { code: printed } = await transform(result.outputFiles[0].text, { target: "es2020", legalComments: "none" });
// Avoid trailing spaces on the embedded shader directives and blank lines.
const code = printed.split("\n").map(line => line.trimEnd()).join("\n");
if (!code.includes("crypto.getRandomValues(new Uint32Array(4))")) throw Error("Missing secure UUID generation");
writeFileSync(out, banner + code);
writeFileSync(join(root, "vendor", "three.version"), version + "\n");
console.log("wrote", out, (banner.length + code.length) + " bytes");
