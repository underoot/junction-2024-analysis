import data from "./results.json" with { type: "json" };
import fs from "fs/promises";

const technoligiesScore = new Map();
const technologiesCount = new Map();

for (const result of data) {
  if (!result.Content) continue;

  const technologies = result.Content.technologies;
  if (!technologies) continue;

  for (const technology of technologies) {
    const technologyName = technology.toLowerCase();
    if (!technoligiesScore.has(technologyName)) {
      technoligiesScore.set(technologyName, 0);
    }
    if (!technologiesCount.has(technologyName)) {
      technologiesCount.set(technologyName, 0);
    }

    technoligiesScore.set(
      technologyName,
      technoligiesScore.get(technologyName) + Number.parseFloat(result.Mu)
    );
    technologiesCount.set(
      technologyName,
      technologiesCount.get(technologyName) + 1
    );
  }
}

const sortedTechnologies = Array.from(technoligiesScore.entries()).sort(
  (a, b) => b[1] - a[1]
);

await fs.writeFile(
  "technologies.score.json",
  JSON.stringify(sortedTechnologies, null, 2)
);

const sortedTechnologiesCount = Array.from(technologiesCount.entries()).sort(
  (a, b) => b[1] - a[1]
);

await fs.writeFile(
  "technologies.count.json",
  JSON.stringify(sortedTechnologiesCount, null, 2)
);