import { createRequire, registerHooks } from "node:module";
import { pathToFileURL } from "node:url";

const marker = pathToFileURL(
  createRequire(import.meta.url).resolve("server-only"),
).href.replace(/index.js$/, "empty.js");

// The standalone Node worker needs the server-only marker without switching
// React to its Server Components build, which is incompatible with Clerk.
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "server-only") return { shortCircuit: true, url: marker };
    return next(specifier, context);
  },
});
