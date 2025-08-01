import data from "./results.json" with { type: "json" };
import fs from "fs/promises";
import compromise from "compromise";

const wordScore = new Map();

for (const result of data) {
  if (!result.Content) continue;

  const description = result.Content.description;
  if (!description) continue;

  const doc = compromise(description);

  const nouns = doc.nouns().toSingular().terms().out('array').map(word => word.toLowerCase())
    .filter(word => /^[a-z]+$/.test(word));;
  const verbs = doc.verbs().toInfinitive().terms().out('array').map(word => word.toLowerCase())
    .filter(word => /^[a-z]+$/.test(word));

  for (const word of nouns.concat(verbs)) {
    const wordLower = word.toLowerCase();
    if (!wordScore.has(wordLower)) {
      wordScore.set(wordLower, 0);
    }
    wordScore.set(wordLower, wordScore.get(wordLower) + Number.parseFloat(result.Mu));
  }
}

const sortedWords = Array.from(wordScore.entries()).sort(
  (a, b) => b[1] - a[1]
);

await fs.writeFile(
  "words.json",
  JSON.stringify(sortedWords, null, 2)
);
