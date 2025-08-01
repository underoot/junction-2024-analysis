import data from "./results.json" with { type: "json" };
import fs from "fs/promises";

const GITHUB_TOKEN = process.env.GITHUB_TOKEN;

async function searchRequirementsFiles(repoUrl) {
  console.log(repoUrl);
  const { pathname } = new URL(repoUrl.replace(/\.git$/, ''));
  const [, owner, repo] = pathname.split('/');

  const searchUrl = `https://api.github.com/search/code?q=filename:requirements.txt+repo:${owner}/${repo}`;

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

    if (!items || items.length === 0) {
      console.log('No requirements.txt files found.');
      return [];
    }

    console.log(items.map(item => item.url));

    const contents = [];

    for (const item of items) {
      const rawUrl = item.url;

      const contentText = await (await fetch(rawUrl, {
        headers: {
          'Accept': 'application/vnd.github.v3.raw',
          'User-Agent': 'NodeJS-App',
          ...(GITHUB_TOKEN && { Authorization: `Bearer ${GITHUB_TOKEN}` })
        }
      })).text();

      await new Promise(resolve => setTimeout(resolve, 10000)); // Rate limiting

      contents.push(contentText);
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

  const requirementsFiles = await searchRequirementsFiles(source);

  if (requirementsFiles.length === 0) continue;

  for (const fileContent of requirementsFiles) {
    try {
      const lines = fileContent.split('\n');
      for (let line of lines) {
        line = line.trim();
        if (!line || line.startsWith('#')) continue;

        const depName = line.split(/[=<>~!;\[\]]/)[0].toLowerCase().trim();

        if (!depName) continue;

        if (!dependencyScore.has(depName)) {
          dependencyScore.set(depName, 0);
        }

        if (!dependencyCounts.has(depName)) {
          dependencyCounts.set(depName, 0);
        }

        dependencyScore.set(depName, dependencyScore.get(depName) + Number.parseFloat(result.Mu));
        dependencyCounts.set(depName, dependencyCounts.get(depName) + 1);
      }
    } catch (error) {
      console.error(`Error parsing requirements.txt from ${source}:`, error.message);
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
    "dependencies-python.json",
    JSON.stringify(sortedDependencies, null, 2)
  );

  await fs.writeFile(
    "dependenciesCount-python.json",
    JSON.stringify(sortedDependencyCounts, null, 2)
  );
}
