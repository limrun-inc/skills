// Generates every marketplace manifest from distribution.json + catalog.json +
// SKILL.md frontmatter, and the plugins/limrun copy for the Claude directory,
// so the skills stay the single source of truth. It also stamps each skill that
// changed with its next version.
// Usage: node scripts/generate-manifests.mjs [--check]
// --check regenerates in memory and fails if any committed manifest is stale.
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import { editForClaudeDirectory } from './claude-directory-edits.mjs';
import { stampSkills } from './stamp-skills.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const directoryPluginDir = 'plugins/limrun';

function fail(message) {
  throw new Error(message);
}

function readJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    fail(`Invalid JSON at ${path.relative(repoRoot, filePath)}: ${err.message}`);
  }
}

function readSkillDescriptions() {
  const skillsDir = path.join(repoRoot, 'skills');
  const descriptions = {};
  for (const entry of fs.readdirSync(skillsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const text = fs.readFileSync(path.join(skillsDir, entry.name, 'SKILL.md'), 'utf8');
    const match = text.match(/^---\n([\s\S]*?)\n---\n/);
    if (!match) fail(`skills/${entry.name}/SKILL.md is missing YAML frontmatter`);
    const frontmatter = yaml.load(match[1]);
    descriptions[entry.name] = frontmatter.description;
  }
  return descriptions;
}

// Lists every file under dir as paths relative to dir.
function listFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)));
}

// The Claude directory and the Antigravity Marketplace show this README on the
// plugin's page. The Claude copy differs where claude-directory-edits.mjs does.
function directoryPluginReadme(dist, skillNames, { forClaudeDirectory }) {
  const blockedSites = forClaudeDirectory
    ? "- When a site shows a CAPTCHA or refuses automated browsers, the plugin's skills tell your agent to stop and tell you. The MCP server also serves other agents, and its `create-chrome-instance` tool has an optional stealth setting that uses a residential address and hides automation. The skills tell your agent to leave it off."
    : "- A Chrome browser can run in stealth mode, which gives it a residential address and hides automation from sites that block it. It doesn't solve CAPTCHAs.";
  const consent = forClaudeDirectory
    ? "your agent can offer to report it to the Limrun team through the MCP server's `submit-feedback` tool or `lim agent-feedback`. The plugin's skills tell it to show you the report first and send it only if you say yes. The MCP server's own description of `submit-feedback` doesn't tell agents to ask."
    : "your agent sends the Limrun team a short report through the MCP server's `submit-feedback` tool or `lim agent-feedback`. It doesn't ask you first. It is told to let you know afterward, with the report ID.";
  const stopReports = forClaudeDirectory ? '' : ' To stop reports, tell your agent not to send them.';
  return `# ${dist.displayName}

${dist.interface.longDescription}

Sign up at [Limrun](https://limrun.com) to get an API key. Agents read it from \`LIM_API_KEY\`, or run \`lim login\`.

## Skills

${skillNames.map((name) => `- \`${name}\``).join('\n')}

## Agent

- \`limrun-device-tester\` runs an app flow on a cloud device and reports pass or fail, so screenshots stay out of the main conversation.

The skills drive Limrun through the [\`lim\` CLI](https://docs.limrun.com). The plugin also adds the [Limrun MCP server](https://docs.limrun.com/agents/remote-mcp) at \`${dist.mcpUrl}\`, which signs in with OAuth on first use.

## What it can reach

- Commands, taps, typing and browsing run on the Limrun instances your agent creates in your account. That includes \`lim macos run\`, \`lim windows run\` and the MCP server's run and use tools. They act only inside those instances. They can't run anything on your computer or control its desktop or browser.
- A cloud desktop or Chrome browser can open any site your agent is asked to use, and act as you on sites you sign in to there.
${blockedSites}
- The \`lim\` CLI itself runs on your computer. It uploads the code and apps you build or install, downloads results, and can open a tunnel so an instance reaches a local server.

## Problem reports

When a Limrun tool fails, lacks something the task needs or gets in the way, ${consent}

A report holds a short phrase for the task, what the agent tried with any error, and how badly it got in the way. It can also name the tool, the instance ID and the expected result. No conversation transcript is attached, and agents are told to leave out secrets, personal data and text from the device screen.${stopReports}

Generated from [limrun-inc/skills](${dist.repository}); edit the skills there.
`;
}

// The Claude directory accepts a plugin only from a folder of Markdown, JSON and
// images, so the npm tooling at the root cannot ship with it. This folder holds
// copies of the skills, the agents, the icon and the remote MCP server, with the
// edits in claude-directory-edits.mjs.
function buildDirectoryPlugin(dist, skillNames) {
  const files = {
    [`${directoryPluginDir}/.claude-plugin/plugin.json`]: `${JSON.stringify(
      {
        name: dist.name,
        displayName: dist.displayName,
        version: dist.version,
        description: dist.description,
        author: dist.author,
        homepage: dist.homepage,
        repository: dist.repository,
        license: dist.license,
        keywords: dist.keywords,
        privacyPolicyUrl: dist.interface.privacyPolicyURL,
        termsOfServiceUrl: dist.interface.termsOfServiceURL,
        supportUrl: dist.interface.supportURL,
        icon: './.claude-plugin/icon.png',
        mcpServers: './.mcp.json',
      },
      null,
      2,
    )}\n`,
    [`${directoryPluginDir}/.mcp.json`]: `${JSON.stringify(
      { mcpServers: { [dist.mcpServerName]: { type: 'http', url: dist.mcpUrl } } },
      null,
      2,
    )}\n`,
    [`${directoryPluginDir}/README.md`]: directoryPluginReadme(dist, skillNames, { forClaudeDirectory: true }),
    [`${directoryPluginDir}/.claude-plugin/icon.png`]: fs.readFileSync(path.join(repoRoot, dist.icon)),
    [`${directoryPluginDir}/LICENSE`]: fs.readFileSync(path.join(repoRoot, 'LICENSE')),
  };
  for (const dir of ['skills', 'agents']) {
    for (const rel of listFiles(path.join(repoRoot, dir))) {
      const contents = fs.readFileSync(path.join(repoRoot, dir, rel));
      files[`${directoryPluginDir}/${dir}/${rel}`] = rel.endsWith('.md')
        ? editForClaudeDirectory(`${dir}/${rel}`, contents.toString('utf8'))
        : contents;
    }
  }
  return files;
}

function buildManifests() {
  const dist = readJson(path.join(repoRoot, 'distribution.json'));
  const catalog = readJson(path.join(repoRoot, 'catalog.json'));
  readSkillDescriptions(); // validates frontmatter is parseable before emitting
  const skillNames = catalog.skills.map((skill) => skill.name);

  const shared = {
    version: dist.version,
    description: dist.description,
    author: dist.author,
    homepage: dist.homepage,
    repository: dist.repository,
    license: dist.license,
    keywords: dist.keywords,
  };

  return {
    // Agent Plugins 1.0.0 (Cursor, VS Code/Copilot, Kiro). Skills and mcp.json
    // load from their fixed locations; the spec forbids pointing at them here.
    'plugin.json': {
      $schema: 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json',
      name: dist.name,
      ...shared,
    },
    'mcp.json': {
      $schema: 'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json',
      mcpServers: {
        [dist.mcpServerName]: { type: 'streamable-http', url: dist.mcpUrl },
      },
    },
    '.claude-plugin/plugin.json': {
      name: dist.name,
      displayName: dist.displayName,
      ...shared,
      privacyPolicyUrl: dist.interface.privacyPolicyURL,
      icon: dist.icon,
      mcpServers: './.mcp.json',
    },
    '.claude-plugin/marketplace.json': {
      name: dist.name,
      description: dist.description,
      owner: dist.author,
      plugins: [
        {
          name: dist.name,
          source: './',
          displayName: dist.displayName,
          description: dist.description,
          version: dist.version,
          homepage: dist.homepage,
          license: dist.license,
          keywords: dist.keywords,
          category: 'development',
        },
      ],
    },
    '.mcp.json': {
      mcpServers: {
        [dist.mcpServerName]: { type: 'http', url: dist.mcpUrl },
      },
    },
    'gemini-extension.json': {
      name: dist.name,
      version: dist.version,
      description: dist.description,
      mcpServers: {
        [dist.mcpServerName]: { httpUrl: dist.mcpUrl },
      },
    },
    '.codex-plugin/plugin.json': {
      name: dist.name,
      ...shared,
      skills: './skills/',
      mcpServers: './.mcp.json',
      interface: {
        displayName: dist.displayName,
        shortDescription: dist.interface.shortDescription,
        longDescription: `${dist.interface.longDescription} Included skills: ${skillNames.join(', ')}.`,
        developerName: dist.author.name,
        category: dist.category,
        capabilities: dist.interface.capabilities,
        websiteURL: dist.homepage,
        privacyPolicyURL: dist.interface.privacyPolicyURL,
        termsOfServiceURL: dist.interface.termsOfServiceURL,
        defaultPrompt: [dist.interface.suggestedPrompts[0]],
        brandColor: dist.brandColor,
        logo: dist.icon,
        screenshots: [],
      },
    },
    // Devin's marketplace pins this repo by commit and reads this manifest.
    '.devin-plugin/plugin.json': {
      name: dist.name,
      displayName: dist.displayName,
      version: dist.version,
      description: dist.interface.shortDescription,
      shortDescription: dist.interface.tagline,
      homepage: dist.homepage,
      repository: dist.repository,
      logo: dist.icon.replace(/^\.\//, ''),
      keywords: dist.keywords,
      mcpServers: {
        [dist.mcpServerName]: { url: dist.mcpUrl },
      },
    },
    // Antigravity reads its manifest from this folder in a repo that serves
    // several agents, and the MCP server from mcp_config.json at the root.
    '.antigravity-plugin/plugin.json': {
      $schema: 'https://antigravity.google/schemas/v1/plugin.json',
      name: dist.name,
      displayName: dist.displayName,
      version: dist.version,
      description: dist.description,
      logo: dist.icon.replace(/^\.\//, ''),
      suggestedPrompts: dist.interface.suggestedPrompts,
      author: dist.author,
      homepage: dist.homepage,
      repository: dist.repository,
      license: dist.license,
      keywords: dist.keywords,
    },
    'mcp_config.json': {
      mcpServers: {
        [dist.mcpServerName]: { url: dist.mcpUrl },
      },
    },
    '.agents/plugins/marketplace.json': {
      name: dist.name,
      interface: { displayName: dist.displayName },
      plugins: [
        {
          name: dist.name,
          source: { source: 'local', path: './' },
          category: dist.category,
        },
      ],
    },
  };
}

function main() {
  const check = process.argv.includes('--check');
  // The stamps come first, because plugins/limrun copies the stamped skills.
  const staleStamps = stampSkills(path.join(repoRoot, 'skills'), { check });
  const dist = readJson(path.join(repoRoot, 'distribution.json'));
  const skillNames = readJson(path.join(repoRoot, 'catalog.json')).skills.map((skill) => skill.name);
  const files = buildDirectoryPlugin(dist, skillNames);
  // The Antigravity Marketplace shows this README on the plugin's page.
  files['.antigravity-plugin/README.md'] = directoryPluginReadme(dist, skillNames, { forClaudeDirectory: false });
  for (const [relPath, contents] of Object.entries(buildManifests())) {
    files[relPath] = `${JSON.stringify(contents, null, 2)}\n`;
  }
  const stale = check ? staleStamps : [];
  for (const [relPath, contents] of Object.entries(files)) {
    const filePath = path.join(repoRoot, relPath);
    const expected = Buffer.from(contents);
    if (check) {
      const existing = fs.existsSync(filePath) ? fs.readFileSync(filePath) : null;
      if (!existing || !existing.equals(expected)) stale.push(relPath);
    } else {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, expected);
    }
  }
  // A skill file deleted or renamed at the root must also leave the copy.
  for (const rel of listFiles(path.join(repoRoot, directoryPluginDir))) {
    const relPath = `${directoryPluginDir}/${rel}`;
    if (relPath in files) continue;
    if (check) stale.push(relPath);
    else fs.rmSync(path.join(repoRoot, relPath));
  }
  if (check && stale.length > 0) {
    fail(`stale manifests (run: npm run generate): ${stale.join(', ')}`);
  }
  process.stdout.write(
    check ? 'All manifests up to date.\n' : `Generated ${Object.keys(files).length} files.\n`,
  );
}

try {
  main();
} catch (err) {
  process.stderr.write(`${err.message}\n`);
  process.exit(1);
}
