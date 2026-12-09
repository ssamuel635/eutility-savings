// Site health: turn raw page audits into a stable list of problems, drop the known
// false alarms, and compare with last week. Pure functions; tested in tests/health.test.mjs.

export const CLS_LIMIT = 0.1; // Google's "good" limit for layout shift

const KINDS = {
  error: 'Script or loading error',
  'bad-response': 'File or request failed',
  'layout-shift': 'Page jumps while it loads',
  'sideways-scroll': 'Page scrolls sideways',
  'image-no-alt': 'Image without alt text',
  'unnamed-control': 'Button or link without a name',
  'input-no-label': 'Form field without a label',
  'duplicate-id': 'Duplicate id',
  'h1-count': 'Not exactly one main heading',
  'missing-meta': 'Missing title, description or language',
  'low-contrast': 'Text too faint to read easily',
  'broken-image': 'Image didn\'t load',
  'small-tap-target': 'Tap target smaller than 24px',
  'broken-link': 'Link to a missing page',
};
export const kindLabel = (k) => KINDS[k] || k;

// Numbers that change from run to run (ratios, sizes, positions) stay out of the key.
const stable = (s) => String(s).replace(/^\d+(\.\d+)?\s+/, '').replace(/\s+\d+(x\d+)?(px)?$/, '').trim();

/** One audited page (from audit.mjs) → [{key, page, width, kind, detail}] */
export function pageProblems(r) {
  const out = [];
  const add = (kind, detail = '', keyDetail = detail) =>
    out.push({ key: `${r.page}@${r.width} ${kind}${keyDetail ? ': ' + keyDetail : ''}`, page: r.page, width: r.width, kind, detail });
  const d = r.dom || {};
  for (const e of r.errors || []) add('error', e);
  for (const b of r.bad || []) add('bad-response', b);
  if ((r.cls || 0) > CLS_LIMIT) add('layout-shift', `score ${r.cls}` + (r.shifts?.length ? ` (moved: ${r.shifts.join('; ')})` : ''), '');
  if (d.overflow) add('sideways-scroll', `page is ${d.overflow}px wide`, '');
  for (const i of d.imgNoAlt || []) add('image-no-alt', i);
  for (const u of d.unnamed || []) add('unnamed-control', u);
  for (const i of d.inputNoLabel || []) add('input-no-label', i);
  for (const i of d.dupIds || []) add('duplicate-id', i);
  if (d.h1 !== undefined && d.h1 !== 1) add('h1-count', `${d.h1} found`, '');
  const meta = [!d.title && 'title', !d.desc && 'description', !d.lang && 'lang'].filter(Boolean);
  if (meta.length) add('missing-meta', meta.join(', '));
  for (const c of d.contrast || []) add('low-contrast', c, stable(c));
  for (const b of d.broken || []) add('broken-image', b);
  for (const t of d.smallTap || []) add('small-tap-target', t, stable(t));
  for (const l of r.brokenLinks || []) add('broken-link', l);
  return out;
}

/** ignore: [{match, why}] — `match` is a regular expression tested against each key. */
export function applyIgnore(problems, ignore = []) {
  const rules = ignore.map((i) => ({ ...i, re: new RegExp(i.match) }));
  const kept = [], ignored = [];
  for (const p of problems) (rules.some((r) => r.re.test(p.key)) ? ignored : kept).push(p);
  return { kept, ignored };
}

/** What's new since the last run, and what got fixed. */
export function compare(now, before) {
  const was = new Set((before || []).map((p) => p.key));
  const is = new Set(now.map((p) => p.key));
  return {
    added: now.filter((p) => !was.has(p.key)),
    fixed: (before || []).filter((p) => !is.has(p.key)),
  };
}

/** Issue text for "Site health problems". */
export function issueMarkdown({ date, problems, added, fixed, pages, widths, previous }) {
  const lines = [];
  lines.push(`The **${date}** site health check found **${problems.length}** problem(s) on ${pages} pages at ${widths.join(' and ')}px wide` +
    (previous ? `, ${added.length} of them new since ${previous}.` : '. This is the first run, so there is nothing to compare with yet.'));
  if (fixed.length) lines.push('', `Fixed since ${previous}: ${fixed.length}.`);
  const group = (list, title) => {
    if (!list.length) return;
    lines.push('', `### ${title}`);
    const byKind = {};
    for (const p of list) (byKind[p.kind] ||= []).push(p);
    for (const [kind, ps] of Object.entries(byKind)) {
      lines.push('', `**${kindLabel(kind)}**`);
      for (const p of ps.slice(0, 15)) lines.push(`- \`${p.page}\` at ${p.width}px${p.detail ? ': ' + p.detail : ''}`);
      if (ps.length > 15) lines.push(`- … and ${ps.length - 15} more`);
    }
  };
  if (previous) {
    group(added, 'New this week');
    const old = problems.filter((p) => !added.includes(p));
    group(old, 'Still there from before');
  } else {
    group(problems, 'Problems');
  }
  lines.push('', 'A known false alarm can be added to `tools/health/ignore.json` with a reason. ' +
    'This issue closes by itself when a run finds nothing.');
  return lines.join('\n');
}
