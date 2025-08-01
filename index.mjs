import csv from "csvtojson";
import fs from "fs";

const results = await csv({
  delimiter: ",",
}).fromFile("results.csv");

for (let result of results) {
  const Content = await (
    await fetch(
      `https://eu.junctionplatform.com/api/projects/id/${result.Location.replace(
        "https://eu.junctionplatform.com/projects/junction-2024/view/",
        ""
      )}`
    )
  ).json();
  result.Content = Content;
}

fs.writeFileSync("results.json", JSON.stringify(results, null, 2));
