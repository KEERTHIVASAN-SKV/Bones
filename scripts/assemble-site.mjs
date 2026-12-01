// Assembles the site that GitHub Pages serves: every built app under _site/<app>/, plus a landing page.
// Usage: node scripts/assemble-site.mjs      (after building each app; the Pages workflow does that)
//
// An app is any folder apps/<name> that has a dist/ directory. The landing page links only to apps that
// were actually built, so a missing app is never advertised. Fails (exit 1) if nothing was built.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = realpathSync.native(fileURLToPath(new URL('..', import.meta.url)));
const out = join(root, '_site');

/** What each app is called on the landing page, and which of its pages to link. */
const APPS = {
  'cursed-checklist': {
    title: 'Cursed Checklist',
    text: 'A collaborative to-do list. Open it in two or three windows, and open the control page once to run the coordinator.',
    pages: [['control.html', 'Control page (the coordinator)']],
  },
  'graveyard-whiteboard': {
    title: 'Graveyard Whiteboard',
    text: 'A collaborative drawing board. Open it in two or three windows, and open the control page once to run the coordinator.',
    pages: [['control.html', 'Control page (the coordinator)']],
  },
};

const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const built = [];
for (const name of readdirSync(join(root, 'apps')).sort()) {
  const dist = join(root, 'apps', name, 'dist');
  if (!existsSync(join(dist, 'index.html'))) continue;
  cpSync(dist, join(out, name), { recursive: true });
  built.push(name);
}

if (built.length === 0) {
  console.error('assemble-site: no app has a dist/index.html; build the apps first');
  process.exit(1);
}

const items = built
  .map((name) => {
    const info = APPS[name] ?? { title: name, text: '', pages: [] };
    const extra = info.pages
      .filter(([file]) => existsSync(join(out, name, file)))
      .map(([file, label]) => ` · <a href="${encodeURI(name)}/${encodeURI(file)}">${escapeHtml(label)}</a>`)
      .join('');
    return `    <li><a href="${encodeURI(name)}/">${escapeHtml(info.title)}</a>${extra}<br />${escapeHtml(info.text)}</li>`;
  })
  .join('\n');

// The three lines a judge reads first (demo-apps requirement R11): how to see the demo, where, and why
// one window alone looks idle. Line 2 is the list of links below.
const HOW_TO = 'Open a control page first, then open the app in two more windows of this browser.';
const SCOPE = 'Windows sync inside one browser (simulated network). No server.';
const PRIVATE = 'Use normal windows of the same browser; a private window cannot talk to a normal one.';

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Bones</title>
  </head>
  <body>
    <h1>Bones</h1>
    <p><strong>${escapeHtml(HOW_TO)}</strong></p>
    <ul>
${items}
    </ul>
    <p><strong>${escapeHtml(SCOPE)}</strong></p>
    <p>${escapeHtml(PRIVATE)}</p>
    <p>An educational CRDT kernel with a garbage-collection demo. It is not production-ready and does not replace Yjs, Automerge or Loro.</p>
  </body>
</html>
`;
writeFileSync(join(out, 'index.html'), html);

// Self-check (DA-13a): read back what was written and fail if a judge would miss any of the three lines.
const written = readFileSync(join(out, 'index.html'), 'utf8');
const missing = [];
if (!written.includes(escapeHtml(HOW_TO))) missing.push('line 1 (open a control page first)');
if (!written.includes(escapeHtml(SCOPE))) missing.push('line 3 (one browser, no server)');
if (!written.includes(escapeHtml(PRIVATE))) missing.push('the private-window sentence');
for (const name of built) {
  if (!written.includes(`href="${encodeURI(name)}/"`)) missing.push(`line 2: the link to ${name}`);
  if (existsSync(join(out, name, 'control.html')) && !written.includes(`href="${encodeURI(name)}/control.html"`)) {
    missing.push(`line 2: the link to ${name}'s control page`);
  }
}
if (missing.length > 0) {
  console.error(`assemble-site: the landing page is missing ${missing.join('; ')}`);
  process.exit(1);
}
// GitHub Pages would otherwise run Jekyll over the files.
writeFileSync(join(out, '.nojekyll'), '');

console.log(`assemble-site: ${built.join(', ')} -> _site/`);
