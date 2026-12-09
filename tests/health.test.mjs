// Weekly site health check: problem keys stay stable, false alarms are dropped, and only new problems count as new.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { applyIgnore, compare, issueMarkdown, pageProblems } from '../tools/health/problems.mjs';

const page = (over = {}) => ({ page: 'index.html', width: 390, errors: [], bad: [], cls: 0, brokenLinks: [],
  dom: { overflow: 0, imgNoAlt: [], unnamed: [], inputNoLabel: [], dupIds: [], h1: 1, title: 'T', desc: true, lang: 'en', contrast: [], broken: [], smallTap: [] }, ...over });

test('a clean page has no problems', () => {
  assert.deepEqual(pageProblems(page()), []);
});

test('layout shift only counts above 0.1', () => {
  assert.equal(pageProblems(page({ cls: 0.08 })).length, 0);
  const [p] = pageProblems(page({ cls: 0.54 }));
  assert.equal(p.kind, 'layout-shift');
  assert.equal(p.key, 'index.html@390 layout-shift');
});

test('keys leave out numbers that change between runs', () => {
  const a = pageProblems(page({ dom: { ...page().dom, contrast: ['2.10 p.note "Rates as at" 13px'], smallTap: ['a.more 71x23'] } }));
  const b = pageProblems(page({ dom: { ...page().dom, contrast: ['2.31 p.note "Rates as at" 14px'], smallTap: ['a.more 70x22'] } }));
  assert.deepEqual(a.map((p) => p.key), b.map((p) => p.key));
});

test('missing title, description and language are one problem', () => {
  const ps = pageProblems(page({ dom: { ...page().dom, title: '', desc: false } }));
  assert.equal(ps.length, 1);
  assert.equal(ps[0].detail, 'title, description');
});

test('the ignore list drops known false alarms, by pattern', () => {
  const ps = pageProblems(page({ dom: { ...page().dom, smallTap: ['button.tip 18x18', 'a.more 20x20'] } }));
  const { kept, ignored } = applyIgnore(ps, [{ match: 'small-tap-target: button\\.tip', why: 'hit area' }]);
  assert.equal(ignored.length, 1);
  assert.equal(kept[0].detail, 'a.more 20x20');
});

test('every entry in the real ignore list is a valid pattern with a reason', () => {
  const list = JSON.parse(fs.readFileSync(new URL('../tools/health/ignore.json', import.meta.url), 'utf8'));
  for (const i of list) {
    assert.doesNotThrow(() => new RegExp(i.match));
    assert.ok(i.why && i.why.length > 10, `no reason for ${i.match}`);
  }
});

test('compare finds what is new and what got fixed', () => {
  const before = pageProblems(page({ errors: ['JS: old'] }));
  const now = pageProblems(page({ cls: 0.3 }));
  const { added, fixed } = compare(now, before);
  assert.equal(added.length, 1);
  assert.equal(added[0].kind, 'layout-shift');
  assert.equal(fixed[0].detail, 'JS: old');
  assert.equal(compare(now, now).added.length, 0);
});

test('issue text splits new problems from old ones', () => {
  const old = pageProblems(page({ errors: ['JS: old'] }));
  const now = [...old, ...pageProblems(page({ cls: 0.3 }))];
  const { added, fixed } = compare(now, old);
  const md = issueMarkdown({ date: '2026-12-14', problems: now, added, fixed, pages: 22, widths: [390, 1280], previous: '2026-12-07' });
  assert.match(md, /\*\*2\*\* problem\(s\).*1 of them new since 2026-12-07/s);
  assert.match(md, /New this week[\s\S]*Page jumps while it loads[\s\S]*Still there from before[\s\S]*JS: old/);
});
