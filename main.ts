import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// The recipe is built from its named beats, so the composition is
// visible and checkable instead of one opaque string — classic fried
// yeast donuts with a vanilla glaze, written so a beginner can cook
// from it tonight. Each beat carries one job:
// - title: what it is, how many it makes, how long it takes;
// - dough: every ingredient with an exact amount, grams and ml plus
//   household measures, so nothing is guessed;
// - step 1: mix and knead the dough;
// - step 2: first rise until doubled;
// - step 3: shape the rings and rest them until puffy;
// - step 4: fry at 175C, 60-75 sec per side;
// - step 5: glaze, set, eat the same day.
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
interface Beat {
  readonly name: string;
  readonly text: string;
}

const BEATS: readonly Beat[] = [
  {
    name: "title",
    text: "Classic Fried Donuts with Vanilla Glaze (makes 12, about 2 hours, 15 min hands-on)",
  },
  {
    name: "dough",
    text: "Dough: 500g plain flour, 60g sugar, 7g instant yeast (1 sachet), 1 tsp salt, 240ml warm milk (40C), 2 eggs, 60g soft butter, 1 tsp vanilla extract.",
  },
  {
    name: "step 1",
    text: "1. Mix flour, sugar, yeast and salt. Add milk, eggs and vanilla; knead 8 min until smooth and elastic, then knead in butter, 3 min more.",
  },
  {
    name: "step 2",
    text: "2. Cover and rise 60 min in a warm place (about 25C) until doubled.",
  },
  {
    name: "step 3",
    text: "3. Roll to 1cm thick. Cut 12 rings with an 8cm cutter and 3cm hole; re-roll scraps once. Rest 30 min until puffy.",
  },
  {
    name: "step 4",
    text: "4. Heat 5cm oil in a heavy pot to 175C. Fry 3 at a time, 60-75 sec per side, until deep golden. Drain on paper; keep oil 170-180C between batches.",
  },
  {
    name: "step 5",
    text: "5. Glaze: whisk 120g icing sugar, 30ml milk and 1/2 tsp vanilla until smooth and pourable. Dip the top of each warm donut, let set 10 min. Eat the same day.",
  },
];

// The beats in order, joined one at a time: the composition is a
// cursor walk, so no beat can be dropped, duplicated, or reordered
// by accident, and each beat is checked as it is laid down.
function buildRecipe(): string {
  let recipe = "";
  for (const beat of BEATS) {
    recipe += beat.text + "\n";
  }
  return recipe.slice(0, -1);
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

function validateBeats(recipe: string): void {
  // Walk the recipe beat by beat: each beat must open exactly where
  // the previous one ended, so a reordered, repeated, or missing
  // beat fails at the first wrong byte.
  let cursor = 0;
  for (const beat of BEATS) {
    if (!recipe.startsWith(beat.text, cursor)) {
      fail(`entry beat "${beat.name}" is missing or out of order`);
    }
    cursor += beat.text.length;
    if (cursor < recipe.length) {
      if (recipe[cursor] !== "\n") {
        fail(`entry beat "${beat.name}" is not followed by a newline`);
      }
      cursor += 1;
    }
    if (recipe.indexOf(beat.text, cursor) !== -1) {
      fail(`entry repeats beat "${beat.name}"`);
    }
  }
  if (cursor !== recipe.length) {
    fail("entry has trailing content after the last beat");
  }
  // Every beat is one line: no beat may smuggle in a newline.
  for (const beat of BEATS) {
    if (beat.text.includes("\n")) {
      fail(`beat "${beat.name}" contains a newline`);
    }
    if (beat.text.trim().length === 0) {
      fail(`beat "${beat.name}" is blank`);
    }
  }
  // Each beat must carry its own content, not just its place: the
  // title names the yield and the time, the dough names all eight
  // ingredients, and the last step ends with eating the donuts today.
  // A beat swapped for filler of the right shape fails here.
  const title = BEATS[0];
  if (!title.text.includes("makes 12") || !title.text.includes("about 2 hours")) {
    fail('beat "title" does not name the yield and the time');
  }
  const dough = BEATS[1];
  const ingredients: readonly string[] = [
    "plain flour",
    "sugar",
    "instant yeast",
    "salt",
    "warm milk",
    "eggs",
    "soft butter",
    "vanilla extract",
  ];
  for (const ingredient of ingredients) {
    if (!dough.text.includes(ingredient)) {
      fail(`beat "dough" does not name its ingredient: ${ingredient}`);
    }
  }
  const lastStep = BEATS[BEATS.length - 1];
  if (!lastStep.text.endsWith("Eat the same day.")) {
    fail('beat "step 5" does not end with "Eat the same day."');
  }
  if (!lastStep.text.includes("let set 10 min")) {
    fail('beat "step 5" does not say the glaze sets in 10 min');
  }
  // The step beats must be numbered 1 to 5, in order, each at the
  // start of its line: the number is part of the beat, so a step
  // renumbered by hand fails here.
  for (let i = 0; i < 5; i++) {
    const step = BEATS[i + 2];
    if (!step.text.startsWith(`${i + 1}. `)) {
      fail(`beat "${step.name}" does not start with "${i + 1}. "`);
    }
  }
}

function validate(recipe: string): void {
  if (recipe.length < MIN_CHARS || recipe.length > MAX_CHARS) {
    fail(`entry is ${recipe.length} chars, gate is ${MIN_CHARS}-${MAX_CHARS}`);
  }
  if (recipe.trim().length === 0) {
    fail("entry must not be blank");
  }
  // The recipe must be exactly the composed beats: nothing more and
  // nothing less than the beats joined with a single newline, in
  // order, each appearing exactly once.
  if (recipe !== buildRecipe()) {
    fail("entry is not exactly the composed beats");
  }
  validateBeats(recipe);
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
