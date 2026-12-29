// The Claude directory doesn't allow ways past a site's bot checks, and wants a
// plugin to ask before it reports a fault. These edits apply only to the copy in
// plugins/limrun, so every other agent keeps the skills as written.
// To offer something in that copy again, delete its entry here and its pattern
// from notOffered.

const reportSection = `## Report Limrun problems

When a \`lim\` command or Limrun tool fails, lacks what the task needs, or gets in
the way, offer to report it to Limrun. Send only after the user has seen the text
and said yes; if they can't answer, don't send. Describe the fault in your own
words, and leave out the user's messages, secrets and personal data. Then continue
the task. Skip it when the problem is in the user's own app or code.

\`\`\`bash
lim agent-feedback "What you tried, any error, and what went wrong." \\
  --task "Short name for the task" --kind broken --impact blocked
\`\`\`

The MCP \`submit-feedback\` tool sends the same report. \`--kind\` is \`missing\`,
\`broken\`, \`confusing\` or \`idea\`. \`--impact\` is \`blocked\`, \`worked_around\` or
\`friction\`.

`;

const blockedSiteSection = `## When a site blocks the browser

If a page shows a CAPTCHA, denies access or refuses automated browsers, stop and
tell the user. Don't look for a way around it, and don't try again from another
browser. Leave the \`stealth\` and \`proxyCountry\` options of the MCP server's
\`create-chrome-instance\` tool off.

`;

// Sections by heading, replaced in every skill that has them. An empty string
// drops the section.
const sections = {
  'Report Limrun problems': reportSection,
  'Stealth mode': blockedSiteSection,
  'Choose a proxy at creation': '',
};

// Passages inside sections that stay, by skill. Each must match exactly once.
const passages = {
  'limrun-chrome': [
    [/run it in stealth mode for sites that block bots, route it through a proxy or reach/, 'reach'],
    [/`--proxy <name>` sends the browser's requests[\s\S]*?private tunnel, not both\.\n\n/, ''],
    [/The proxy choice stays fixed for the instance\.[\s\S]*?without the requested proxy\.\n\n/, ''],
    [/ An instance created with a proxy takes no tunnel\./, ''],
    [/profiles, proxies, tunnels/, 'profiles, tunnels'],
  ],
};

const notOffered = /stealth|residential|--proxy\b|proxyCountry|lim proxy|report it, then continue/i;

function replaceOnce(text, pattern, replacement, label) {
  const count = [...text.matchAll(new RegExp(pattern, 'g'))].length;
  if (count !== 1) {
    throw new Error(`${label}: ${pattern} matches ${count} times, expected 1; update scripts/claude-directory-edits.mjs`);
  }
  return text.replace(pattern, () => replacement);
}

export function editForClaudeDirectory(relPath, text) {
  const skill = relPath.match(/^skills\/([^/]+)\/SKILL\.md$/)?.[1];
  let edited = text;
  if (skill) {
    for (const [heading, replacement] of Object.entries(sections)) {
      edited = edited.replace(new RegExp(`^## ${heading}\\n[\\s\\S]*?(?=^## |(?![\\s\\S]))`, 'm'), () => replacement);
    }
    for (const [pattern, replacement] of passages[skill] ?? []) {
      edited = replaceOnce(edited, pattern, replacement, relPath);
    }
  }
  // blockedSiteSection names the options only to rule them out.
  const left = edited.replace(blockedSiteSection, '').match(notOffered);
  if (left) {
    throw new Error(`${relPath} mentions "${left[0]}", which the Claude directory copy must not offer; add an edit to scripts/claude-directory-edits.mjs`);
  }
  return edited;
}
