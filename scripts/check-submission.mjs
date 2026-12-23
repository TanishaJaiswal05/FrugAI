// Run before submitting: node scripts/check-submission.mjs
import { existsSync, readFileSync } from "node:fs";
import { execSync } from "node:child_process";

const required = [
  "README.md", "ARCHITECTURE.md", "BUILD_LOG.md", "RETRO.md", "TESTS.md",
  ".github/workflows/ci.yml", "PRICING_SOURCES.md", "MODEL_TIERS.md",
  "PROMPTS.md", "GTM.md", "UNIT_ECONOMICS.md", "CUSTOMER_CONVERSATIONS.md",
  "LANDING_COPY.md", "METRICS.md",
];
// [file, min words, max words] where the brief sets a range
const wordRanges = { "GTM.md": [300, 700], "UNIT_ECONOMICS.md": [300, 700], "METRICS.md": [200, 500] };

let problems = 0;
const fail = (m) => { problems++; console.log("✗ " + m); };

for (const f of required) if (!existsSync(f)) fail(`missing ${f}`);

for (const [f, [min, max]] of Object.entries(wordRanges)) {
  if (!existsSync(f)) continue;
  const words = readFileSync(f, "utf8").split(/\s+/).filter(Boolean).length;
  if (words < min || words > max) fail(`${f}: ${words} words (want ${min}-${max})`);
}

if (existsSync("BUILD_LOG.md")) {
  const log = readFileSync("BUILD_LOG.md", "utf8");
  const days = (log.match(/^## Day \d+ — \d{4}-\d{2}-\d{2}/gm) || []).length;
  if (days < 6) fail(`BUILD_LOG.md has ${days}/6 dated day entries`);
}

const countWords = (text) =>
  text.replace(/<!--[\s\S]*?-->/g, "").split(/\s+/).filter(Boolean).length;

// [file, section count, min words, max words] where the brief sets a range per section
for (const [f, count, min, max] of [
  ["RETRO.md", 5, 150, 400],
  ["CUSTOMER_CONVERSATIONS.md", 3, 150, 300],
]) {
  if (!existsSync(f)) continue;
  const sections = readFileSync(f, "utf8").split(/^## /m).slice(1);
  if (sections.length !== count) fail(`${f}: ${sections.length} sections (want ${count})`);
  sections.forEach((section, index) => {
    const words = countWords(section.split("\n").slice(1).join("\n"));
    if (words < min || words > max) fail(`${f} section ${index + 1}: ${words} words (want ${min}-${max})`);
  });
}

for (const f of required) {
  if (!existsSync(f)) continue;
  const text = readFileSync(f, "utf8");
  if (/TODO|\*\*Hours worked:\*\* X/.test(text)) fail(`${f} still has a placeholder`);
}

try {
  const days = execSync('git log --pretty=format:"%ad" --date=short', { encoding: "utf8" })
    .split("\n").filter(Boolean);
  const distinct = new Set(days).size;
  if (distinct < 5) fail(`commits on ${distinct} distinct days (need 5+)`);
  else console.log(`✓ commits on ${distinct} distinct days`);
} catch { fail("could not read git log"); }

console.log(problems ? `\n${problems} problem(s) to fix.` : "\nAll checks passed.");
process.exit(problems ? 1 : 0);
