import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const violations = [];
function check(folder) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const file = join(folder, entry.name);
    if (entry.isDirectory()) {
      check(file);
      continue;
    }
    if (!/\.tsx?$/.test(file)) continue;
    const source = readFileSync(file, "utf8");
    const imports = source.matchAll(
      /(?:from\s+|import\s*\(?\s*)["']([^"']+)["']/g,
    );
    for (const [statement, target] of imports) {
      if (
        file.includes("/domain/") &&
        /^(next|react|mongodb|@clerk|@vercel)(\/|$)/.test(target)
      )
        violations.push(file + " imports " + target);
      if (
        source.startsWith('"use client"') &&
        /(?:^|\/)server\//.test(target) &&
        !statement.startsWith("import type") &&
        !target.includes("/actions/") &&
        !target.includes("/domain/")
      )
        violations.push(file + " imports " + target);
    }
  }
}
check("src");
if (violations.length) throw new Error(violations.join("\n"));
