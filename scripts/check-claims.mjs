// Claims guard (demo-apps DA-13c, requirement R12.2; .kiro/steering/submission.md rule 5).
// Fails when the docs make a claim the repo cannot show, unless the sentence negates it
// ("not production-ready" and "no persistence" are fine; "production-ready" alone is not).
// Usage: node scripts/check-claims.mjs        (exit 1 and a list of findings if anything is found)
//
// Scanned: README.md, STATUS.md, apps/*/README.md, docs/submission/*.md.
// It is a guard for careless wording, not a proof: a claim phrased in other words gets through.
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** Forbidden phrases, matched case-insensitively on word boundaries. */
export const PHRASES = [
  'production-ready',
  'production ready',
  'multi-device',
  'cross-device',
  'persistent',
  'persistence',
  'new algorithm',
  'blazing',
  'revolutionary',
  'provably correct',
  'proven',
  'replaces yjs',
  'replaces automerge',
  'replaces loro',
  'tombstones removed',
];

const NEGATION = /\b(not|no|never|nor|without|cannot|isn't|doesn't|don't|aren't|won't|can't)\b/i;

/**
 * The sentence or table cell around position `at`. Sentences end at `.`, `!` or `?` followed by a
 * space, at a line break, or at a Markdown table cell border.
 */
function sentenceAround(text, at) {
  const boundary = /(?<=[.!?])\s+|\r?\n|\|/g;
  let start = 0;
  let match;
  while ((match = boundary.exec(text)) !== null) {
    const end = match.index;
    if (end >= at) return text.slice(start, end);
    start = match.index + match[0].length;
  }
  return text.slice(start);
}

/**
 * Is the phrase at `at` negated? A negation word must come BEFORE it in the same sentence.
 * "persistent" and "persistence" are stricter: they are allowed only as "no persistence" (or
 * "not persistent") or in a sentence that says "not built".
 */
function isNegated(text, at, phrase) {
  const sentence = sentenceAround(text, at);
  const offset = text.lastIndexOf(sentence, at);
  const before = sentence.slice(0, Math.max(0, at - offset));
  if (phrase === 'persistent' || phrase === 'persistence') {
    return /\b(no|not)\s+(\*\*)?$/i.test(before) || /not built/i.test(sentence);
  }
  return NEGATION.test(before);
}

/**
 * Every forbidden phrase in `text` that is not negated.
 *
 * @param {string} text
 * @returns {{ phrase: string, line: number, sentence: string }[]}
 */
export function findClaims(text) {
  const found = [];
  for (const phrase of PHRASES) {
    const pattern = new RegExp(`(?<![\\w-])${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')}(?![\\w-])`, 'gi');
    let match;
    while ((match = pattern.exec(text)) !== null) {
      if (isNegated(text, match.index, phrase)) continue;
      const line = text.slice(0, match.index).split('\n').length;
      found.push({ phrase, line, sentence: sentenceAround(text, match.index).trim() });
    }
  }
  return found.sort((a, b) => a.line - b.line);
}

/** The files the guard scans, relative to `root`, that exist. */
export function filesToScan(root) {
  const files = ['README.md', 'STATUS.md'];
  for (const dir of ['apps']) {
    const base = join(root, dir);
    if (!existsSync(base)) continue;
    for (const name of readdirSync(base).sort()) files.push(join(dir, name, 'README.md'));
  }
  const submission = join(root, 'docs', 'submission');
  if (existsSync(submission)) {
    for (const name of readdirSync(submission).sort()) if (name.endsWith('.md')) files.push(join('docs', 'submission', name));
  }
  return files.filter((f) => existsSync(join(root, f)));
}

function main() {
  const root = realpathSync.native(fileURLToPath(new URL('..', import.meta.url)));
  const files = filesToScan(root);
  const findings = [];
  for (const file of files) {
    for (const f of findClaims(readFileSync(join(root, file), 'utf8'))) findings.push({ file, ...f });
  }
  if (findings.length > 0) {
    console.error(`check-claims: ${findings.length} claim(s) the repo cannot show (negate them, or remove them):`);
    for (const f of findings) {
      const shown = f.sentence.length > 160 ? f.sentence.slice(0, 157) + '...' : f.sentence;
      console.error(`  ${relative(root, join(root, f.file))}:${f.line}: "${f.phrase}" in: ${shown}`);
    }
    process.exit(1);
  }
  console.log(`check-claims: ${files.length} files scanned (${files.join(', ')}); no forbidden claim outside a negation`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync.native(process.argv[1])).href) main();
