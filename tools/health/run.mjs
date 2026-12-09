// Weekly site health check.
//
//   node tools/health/run.mjs                 audit every page at 390px and 1280px wide
//   node tools/health/run.mjs --pages index.html,faq.html --no-save
//
// Starts the local site (server.js) on a spare port, audits each page in headless
// Chrome (tools/health/audit.mjs + probe.js), drops known false alarms
// (tools/health/ignore.json), saves health-checks/<date>.json and compares it with
// the previous run. Prints JSON for .github/workflows/health.yml:
//   {date, previous, problems, added, fixed, ignored, issue_md}
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditPages, checkLinks } from './audit.mjs';
import { applyIgnore, compare, issueMarkdown, pageProblems } from './problems.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const OUT = path.join(ROOT, 'health-checks');
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const log = (m) => process.stderr.write(m + '\n');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const widths = (arg('--widths') || '390,1280').split(',').map(Number);
const pages = arg('--pages')?.split(',') ||
  fs.readdirSync(ROOT).filter((f) => f.endsWith('.html')).sort((a, b) => (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b)));
const date = arg('--date') || new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); // Singapore date
const save = !process.argv.includes('--no-save');

const port = Number(arg('--port')) || 5199;
const base = `http://localhost:${port}/`;
const server = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(base)).ok) break; } catch {} await sleep(250); }

  let results = [];
  for (const w of widths) results.push(...await auditPages({ base, pages, width: w, log }));
  results = await checkLinks(results, base);

  const ignore = JSON.parse(fs.readFileSync(path.join(HERE, 'ignore.json'), 'utf8'));
  const { kept, ignored } = applyIgnore(results.flatMap(pageProblems), ignore);

  fs.mkdirSync(OUT, { recursive: true });
  const prevFile = fs.readdirSync(OUT).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f) && f < `${date}.json`).sort().pop();
  const prev = prevFile ? JSON.parse(fs.readFileSync(path.join(OUT, prevFile), 'utf8')) : null;
  const { added, fixed } = compare(kept, prev?.problems);

  if (save) fs.writeFileSync(path.join(OUT, `${date}.json`), JSON.stringify({ date, widths, pages, problems: kept, ignored: ignored.length, results }, null, 1) + '\n');

  const previous = prev?.date || null;
  console.log(JSON.stringify({
    date, previous, problems: kept.length, added: added.length, fixed: fixed.length, ignored: ignored.length,
    issue_md: issueMarkdown({ date, problems: kept, added, fixed, pages: pages.length, widths, previous }),
  }, null, 1));
  log(`${kept.length} problem(s), ${added.length} new, ${fixed.length} fixed, ${ignored.length} ignored.`);
} finally {
  server.kill();
}
process.exit(0);
