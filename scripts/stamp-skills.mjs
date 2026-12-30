// Stamps every SKILL.md with a version of its own and a digest of the skill's
// files. The version lets `lim skills sync` tell an old copy from a newer one,
// and the digest lets it tell a copy someone edited. The version rises only when
// that skill changes, so a release that changes one skill leaves the rest current.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const stampPattern = /^metadata:\n  version: "(\d+)"\n  digest: "([0-9a-f]+)"\n/m;

// Lists every file under dir as paths relative to dir.
export function listFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)));
}

// `lim` computes the same digest in packages/cli/src/lib/skill-stamp.ts of
// limrun-inc/lim, and its release fails when the two disagree. Line endings are
// normalized because Git can check the files out with CRLF on Windows. Hidden files
// are left out because systems add their own, such as .DS_Store.
function skillDigest(skillDir) {
  const hash = crypto.createHash('sha256');
  const files = listFiles(skillDir)
    .map((file) => file.split(path.sep).join('/'))
    .filter((file) => !/(^|\/)\./.test(file))
    .sort();
  for (const file of files) {
    let text = fs.readFileSync(path.join(skillDir, file), 'latin1').replaceAll('\r\n', '\n');
    if (file === 'SKILL.md') text = text.replace(stampPattern, '');
    hash.update(`${file}\n${text}\0`, 'latin1');
  }
  return hash.digest('hex').slice(0, 16);
}

export function readStamp(skillMd) {
  const match = skillMd.match(stampPattern);
  return match ? { version: Number(match[1]), digest: match[2] } : undefined;
}

// Returns the SKILL.md files whose stamp is stale, after rewriting them unless check is set.
export function stampSkills(skillsDir, { check }) {
  const stale = [];
  for (const entry of fs.readdirSync(skillsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const skillMdPath = path.join(skillsDir, entry.name, 'SKILL.md');
    const text = fs.readFileSync(skillMdPath, 'utf8');
    const stamp = readStamp(text);
    const digest = skillDigest(path.join(skillsDir, entry.name));
    if (stamp?.digest === digest) continue;
    stale.push(`skills/${entry.name}/SKILL.md`);
    if (check) continue;
    const next = `metadata:\n  version: "${(stamp?.version ?? 0) + 1}"\n  digest: "${digest}"\n`;
    fs.writeFileSync(
      skillMdPath,
      stamp ? text.replace(stampPattern, next) : text.replace(/^---\n([\s\S]*?)\n---\n/, (_, body) => `---\n${body}\n${next}---\n`),
    );
  }
  return stale;
}
