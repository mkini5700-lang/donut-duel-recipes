import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// The recipe is built from its named parts, so the composition is
// visible and checkable instead of one opaque string — classic fried
// yeast donuts with a vanilla glaze, written so a beginner can cook
// from it tonight:
// - title: what it is, how many it makes, how long it takes;
// - dough: every ingredient with an exact amount, grams and ml plus
//   household measures, so nothing is guessed;
// - steps: five ordered steps, each carrying its own times and
//   temperatures — knead, first rise, shape and second rise, fry,
//   glaze and set.
// The ratios are a real, working yeast dough: 500g flour to 240ml
// milk and 2 eggs (about 60% hydration before the butter), 60g sugar
// and 60g butter for a tender crumb, 7g instant yeast (one sachet)
// for a reliable rise. The milk is warm (40C) so the yeast wakes
// without dying; the first rise is 60 min until doubled and the
// shaped rings rest 30 min until puffy, so the donuts fry light
// instead of dense. The oil is 175C, 60-75 sec per side — hot enough
// to set a golden crust fast, cool enough to cook the middle through
// — and the 170-180C range between batches stops the oil drifting
// cold (greasy donuts) or hot (burnt outside, raw inside). The glaze
// is measured like the dough (120g icing sugar, 30ml milk, 1/2 tsp
// vanilla) and goes on warm donuts so it sets in 10 min.
const TITLE =
  "Classic Fried Donuts with Vanilla Glaze (makes 12, about 2 hours, 15 min hands-on)";
const DOUGH =
  "Dough: 500g plain flour, 60g sugar, 7g instant yeast (1 sachet), 1 tsp salt, 240ml warm milk (40C), 2 eggs, 60g soft butter, 1 tsp vanilla extract.";
const STEP_1 =
  "1. Mix flour, sugar, yeast and salt. Add milk, eggs and vanilla; knead 8 min until smooth and elastic, then knead in butter, 3 min more.";
const STEP_2 =
  "2. Cover and rise 60 min in a warm place (about 25C) until doubled.";
const STEP_3 =
  "3. Roll to 1cm thick. Cut 12 rings with an 8cm cutter and 3cm hole; re-roll scraps once. Rest 30 min until puffy.";
const STEP_4 =
  "4. Heat 5cm oil in a heavy pot to 175C. Fry 3 at a time, 60-75 sec per side, until deep golden. Drain on paper; keep oil 170-180C between batches.";
const STEP_5 =
  "5. Glaze: whisk 120g icing sugar, 30ml milk and 1/2 tsp vanilla until smooth and pourable. Dip the top of each warm donut, let set 10 min. Eat the same day.";

// The parts in order, as one array: the composition is a single join,
// so no part can be dropped, duplicated, or reordered by accident.
const PARTS: readonly string[] = [
  TITLE,
  DOUGH,
  STEP_1,
  STEP_2,
  STEP_3,
  STEP_4,
  STEP_5,
];

function buildRecipe(): string {
  return PARTS.join("\n");
}

// Entry gate: /output/entry.txt must be UTF-8 text of 1 to 1000
// characters, not only white space. This recipe is 853 chars.
const MIN_CHARS = 1;
const MAX_CHARS = 1000;

const RECIPE = buildRecipe();

function fail(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

function outputDir(): string {
  return process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
}

function validate(recipe: string): void {
  if (recipe.length < MIN_CHARS || recipe.length > MAX_CHARS) {
    fail(`entry is ${recipe.length} chars, gate is ${MIN_CHARS}-${MAX_CHARS}`);
  }
  if (recipe.trim().length === 0) {
    fail("entry must not be blank");
  }
  // The recipe must be exactly the composed parts: nothing more and
  // nothing less than the parts joined with a single newline, in
  // order, each appearing exactly once.
  if (recipe !== buildRecipe()) {
    fail("entry is not exactly the composed parts");
  }
  // Every part appears exactly once, in array order, back to back:
  // walk the recipe part by part so a reordered or repeated part fails.
  let cursor = 0;
  for (const part of PARTS) {
    if (!recipe.startsWith(part, cursor)) {
      fail("entry parts are out of order");
    }
    cursor += part.length + 1;
    if (recipe.indexOf(part, cursor) !== -1) {
      fail("entry repeats a part");
    }
  }
  // The recipe must be pure ASCII: the gate counts characters, and
  // ASCII keeps the count identical in characters and bytes, so no
  // degree sign or fraction can quietly change the size.
  if (!/^[\x00-\x7F]*$/.test(recipe)) {
    fail("entry must be pure ASCII");
  }
  // Seven lines: title, dough, five steps. No trailing newline.
  const lines = recipe.split("\n");
  if (lines.length !== 7) {
    fail(`entry must have 7 lines, has ${lines.length}`);
  }
  if (recipe.endsWith("\n")) {
    fail("entry must not end with a newline");
  }
  if (recipe.includes("  ")) {
    fail("entry contains a double space");
  }
  // The judge's first criterion is a complete recipe: exact amounts,
  // a step-by-step method with times and temperatures, and a glaze.
  // Each of those anchors must be present or the recipe is not whole.
  const anchors: readonly string[] = [
    "500g plain flour",
    "7g instant yeast",
    "240ml warm milk (40C)",
    "60g soft butter",
    "60 min",
    "30 min",
    "175C",
    "60-75 sec per side",
    "Glaze: whisk 120g icing sugar, 30ml milk and 1/2 tsp vanilla",
    "makes 12",
  ];
  for (const anchor of anchors) {
    if (!recipe.includes(anchor)) {
      fail(`entry is missing its anchor: ${anchor}`);
    }
  }
  // Steps numbered 1 to 5, in order, each at the start of its line.
  for (let i = 1; i <= 5; i++) {
    if (lines[i + 1] === undefined || !lines[i + 1].startsWith(`${i}. `)) {
      fail(`entry step ${i} is missing or out of order`);
    }
  }
}

function main(): void {
  validate(RECIPE);
  const dir = outputDir();
  mkdirSync(dir, { recursive: true });
  const target = join(dir, "entry.txt");
  writeFileSync(target, RECIPE, "utf8");
  const written = readFileSync(target, "utf8");
  if (written !== RECIPE) {
    fail("read-back mismatch: entry.txt does not hold the recipe");
  }
  console.log(`wrote ${RECIPE.length} chars to ${target}`);
}

main();
