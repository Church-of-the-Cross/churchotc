// Takes the 2026 Christmas content off the site for good, starting at
// midnight on December 26, 2026 in Evergreen (Mountain time).
// Run by .github/workflows/remove-christmas.yml.
//
// It edits both branches: main (the source) and gh-pages (the live site),
// because the normal publish step never deletes files from the live site.
// Before that date it only rehearses: it makes the edits and checks it is
// allowed to push, but changes nothing. In other years it does nothing.
// It is safe to run more than once.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const OVER = Date.parse('2026-12-26T00:00:00-07:00');
const now = process.env.PRETEND_NOW ? Date.parse(process.env.PRETEND_NOW) : Date.now();
const rehearsal = now < OVER;

// Keeps the ad's QR code and old links working: they open the home page
const REDIRECT = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Church of the Cross | Evergreen, CO</title>
  <link rel="canonical" href="https://www.churchotc.com/">
  <meta http-equiv="refresh" content="0; url=./">
</head>
<body>
  <p><a href="./">Go to the Church of the Cross home page</a></p>
</body>
</html>
`;

function git(dir, ...args) {
  return execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function removeChristmas(dir) {
  const edit = (name, change) => {
    const file = join(dir, name);
    if (!existsSync(file)) return;
    const before = readFileSync(file, 'utf8');
    const after = change(before);
    if (after !== before) writeFileSync(file, after);
  };

  edit('christmas.html', (s) => (s.includes('id="christmas-form"') ? REDIRECT : s));
  for (const name of ['christmas-eve.ics', 'js/christmas.js']) rmSync(join(dir, name), { force: true });

  for (const name of readdirSync(dir).filter((f) => f.endsWith('.html'))) {
    edit(name, (s) => s
      // The red bar at the top of every page
      .replace(/[ \t]*<div class="christmas-eve-banner"[^>]*>[\s\S]*?<\/div>[ \t]*\r?\n/g, '')
      // The Christmas Eve section on the home page
      .replace(/[ \t]*(?:<!-- Christmas Eve[^>]*-->\s*)?<section class="[^"]*christmas-eve-section[\s\S]*?<\/section>[ \t]*\r?\n(?:[ \t]*\r?\n)?/g, ''));
  }
  for (const name of ['sitemap.xml', 'llms.txt']) edit(name, (s) => s.replace(/^.*\/christmas\b.*\r?\n/gm, ''));
  // The script that hides Christmas content must go too, or it would hide next year's
  edit('js/main.js', (s) => s
    .replace(/\r?\n\/\* -+\r?\n   CHRISTMAS TAKE-DOWN[\s\S]*?END CHRISTMAS TAKE-DOWN \*\/\r?\n/, '')
    .replace(/^.*js\/christmas\.js.*\r?\n/m, ''));

  // Anything a visitor or search engine could still see
  return [...readdirSync(dir).filter((f) => /\.(html|txt|xml)$/.test(f)), 'js/main.js']
    .filter((f) => existsSync(join(dir, f)) && /christmas|xmas/i.test(readFileSync(join(dir, f), 'utf8')));
}

function takeDown(branch) {
  for (let attempt = 1; ; attempt++) {
    const dir = mkdtempSync(join(tmpdir(), 'christmas-'));
    try {
      git('.', 'fetch', '--depth=1', 'origin', branch);
      git('.', 'worktree', 'add', '--force', '--detach', dir, 'FETCH_HEAD');
      const leftOver = removeChristmas(dir);
      const changes = git(dir, 'status', '--porcelain');
      if (changes) {
        git(dir, 'add', '-A');
        git(dir, '-c', 'user.name=github-actions[bot]', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com',
          'commit', '-m', 'Remove the 2026 Christmas content');
        git(dir, 'push', ...(rehearsal ? ['--dry-run'] : []), 'origin', `HEAD:refs/heads/${branch}`);
        console.log(`${branch}: ${rehearsal ? 'rehearsed only, nothing changed' : 'Christmas content removed'}\n${changes}`);
      } else {
        console.log(`${branch}: nothing left to remove`);
      }
      return leftOver.map((f) => `${branch}: ${f}`);
    } catch (err) {
      // Usually someone else published at the same moment: start again from their version
      if (attempt === 5) throw err;
      console.log(`${branch}: attempt ${attempt} failed, trying again\n${err.stderr || err.message}`);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, attempt * 5000);
    } finally {
      try { git('.', 'worktree', 'remove', '--force', dir); } catch { /* it was never created */ }
      rmSync(dir, { recursive: true, force: true });
    }
  }
}

if (new Date(now).getUTCFullYear() !== 2026) {
  console.log('This was only for Christmas 2026. Nothing to do.');
} else {
  const leftOver = [...takeDown('main'), ...takeDown('gh-pages')];
  if (leftOver.length) {
    console.log(`Christmas is still mentioned in:\n  ${leftOver.join('\n  ')}`);
    process.exitCode = 1; // GitHub emails about failed runs
  }
}
