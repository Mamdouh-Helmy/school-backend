// node scripts/build-android-models.mjs devices.json
import fs from "node:fs";

const file = process.argv[2];
if (!file) throw new Error("usage: node scripts/build-android-models.mjs <devices.json>");

let text = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
const data = JSON.parse(text);

const map = {};
for (const [code, v] of Object.entries(data)) {
  const name = (typeof v === "string" ? v : v?.name)?.trim();
  const key = code.trim().toUpperCase();
  if (!key || !name) continue;
  if (name.toUpperCase() === key) continue; // الاسم هو نفس الكود، مفيش فايدة
  if (!map[key]) map[key] = name;
}

fs.mkdirSync("src/data", { recursive: true });
fs.writeFileSync("src/data/androidModels.json", JSON.stringify(map));
console.log("done:", Object.keys(map).length, "models");