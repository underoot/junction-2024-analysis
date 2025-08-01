import data from "./results.json" with { type: "json" };
import fs from "fs/promises";

const GITHUB_TOKEN = process.env.GITHUB_TOKEN;

async function searchPackageJsonFiles(repoUrl) {
  console.log(repoUrl);
  const { pathname } = new URL(repoUrl.replace(/\.git$/, ''));
  const [, owner, repo] = pathname.split('/');

  const searchUrl = `https://api.github.com/search/code?q=filename:package.json+repo:${owner}/${repo}`;

  try {
    const searchResponse = await (await fetch(searchUrl, {
      headers: {
        'Accept': 'application/vnd.github.v3+json',
        'User-Agent': 'NodeJS-App',
        ...(GITHUB_TOKEN && { Authorization: `Bearer ${GITHUB_TOKEN}` })
      }
    })).json();

    await new Promise(resolve => setTimeout(resolve, 10000)); // Rate limiting

    const items = searchResponse.items;

    if (items.length === 0) {
      console.log('No package.json files found.');
      return [];
    }

    console.log(items.map(item => item.url));


    const contents = [];

    for (const item of items) {
      const rawUrl = item.url;

      // Use Accept header to get raw content
      const contentRes = await (await fetch(rawUrl, {
        headers: {
          'Accept': 'application/vnd.github.v3.raw',
          'User-Agent': 'NodeJS-App',
          ...(GITHUB_TOKEN && { Authorization: `Bearer ${GITHUB_TOKEN}` })
        }
      })).json();

      await new Promise(resolve => setTimeout(resolve, 10000)); // Rate limiting

      contents.push(contentRes);
    }

    return contents;
  } catch (error) {
    console.error(`Error during search in ${repoUrl}:`, error.message);
    await new Promise(resolve => setTimeout(resolve, 10000)); // Rate limiting
    return [];
  }
}

const dependencyScore = new Map();
const dependencyCounts = new Map();

for (const result of data) {
  if (!result.Content) continue;

  const source = result.Content.source?.toLowerCase();
  if (!source || !source.includes('github')) continue;

  const packageJSONFiles = await searchPackageJsonFiles(source);

  if (packageJSONFiles.length === 0) continue;

  for (const packageJSON of packageJSONFiles) {
    try {
      const pkg = packageJSON;
      if (!pkg.dependencies && !pkg.devDependencies) continue;

      const dependencies = { ...pkg.dependencies, ...pkg.devDependencies };
      for (const dep in dependencies) {
        const depLower = dep.toLowerCase();
        if (!dependencyScore.has(depLower)) {
          dependencyScore.set(depLower, 0);
        }

        if (!dependencyCounts.has(depLower)) {
          dependencyCounts.set(depLower, 0);
        }

        dependencyScore.set(depLower, dependencyScore.get(depLower) + Number.parseFloat(result.Mu));
        dependencyCounts.set(depLower, (dependencyCounts.get(depLower) || 0) + 1);
      }
    } catch (error) {
      console.error(`Error parsing package.json from ${source}:`, error.message);
    }
  }
  await flushDependencyScore();
}

async function flushDependencyScore() {
  const sortedDependencies = Array.from(dependencyScore.entries()).sort(
    (a, b) => b[1] - a[1]
  );

  const sortedDependencyCounts = Array.from(dependencyCounts.entries()).sort(
    (a, b) => b[1] - a[1]
  );

  await fs.writeFile(
    "dependencies.json",
    JSON.stringify(sortedDependencies, null, 2)
  );

  await fs.writeFile(
    "dependenciesCount.json",
    JSON.stringify(sortedDependencyCounts, null, 2)
  );
}