// Prints the written content (intro, howTo, sections, faq, notes) of a calculator page as JSON.
// Used by tests/content-quality.test.js. It runs the page's frontmatter with the layout imports removed.
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

const file = process.argv[2];
const source = readFileSync(file, "utf8");
const frontmatter = /^---\n([\s\S]*?)\n---/.exec(source)?.[1];
if (!frontmatter) throw new Error(`No frontmatter in ${file}`);

const runnable = frontmatter
  .split("\n")
  .filter((line) => !/^import .*\.astro";?$/.test(line) && !/^import "[^"]*\.css";?$/.test(line))
  .join("\n");

const temp = join(dirname(file), `__content-${process.pid}.mjs`);
writeFileSync(
  temp,
  `${runnable}\nexport const __content = { intro: typeof intro === "string" ? intro : "", howTo: typeof howTo === "undefined" ? [] : howTo, sections, faq, notes, sources: typeof sources === "undefined" ? [] : sources };\n`
);
try {
  const { __content } = await import(pathToFileURL(temp).href);
  process.stdout.write(JSON.stringify(__content));
} finally {
  rmSync(temp, { force: true });
}
