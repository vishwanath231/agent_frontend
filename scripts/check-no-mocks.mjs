// Fails if a production build contains development mock code (MSW worker, mock handlers or mock credentials).
import fs from "node:fs";
import path from "node:path";

const dist = path.resolve(process.argv[2] ?? "dist");
const banned = [/mockServiceWorker/, /setupWorker\(/, /msw\/browser/, /mock-csrf/, /mock\.session/];
const hits = [];
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(js|html|css|json|map)$/.test(e.name)) {
      const s = fs.readFileSync(p, "utf8");
      for (const b of banned) if (b.test(s)) hits.push(`${path.relative(dist, p)}: ${b}`);
    }
  }
};
if (!fs.existsSync(dist)) {
  console.error(`No build at ${dist}; run npm run build first.`);
  process.exit(2);
}
if (fs.existsSync(path.join(dist, "mockServiceWorker.js"))) hits.push("mockServiceWorker.js present");
walk(dist);
if (hits.length) {
  console.error("Development mocks found in the production build:\n" + hits.join("\n"));
  process.exit(1);
}
console.log("OK: no mock code in", path.relative(process.cwd(), dist) || ".");
