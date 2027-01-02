![Limrun agent skills](https://raw.githubusercontent.com/limrun-inc/skills/main/.github/cover.png)

# Enable cloud agents to build mobile apps

These skills let your coding agent use remote services like Xcode, iOS Simulator and Android Emulator
without any change in its own environment. The repo also packages them, together with the
[Limrun MCP server](https://docs.limrun.com/agents/remote-mcp), as a plugin for every major
agent platform.

Sign up at [Limrun](https://limrun.com) and run `lim login` locally. For CI/CD, use [workload identity](https://docs.limrun.com/access/workload-identity-federation) to give jobs short-lived access without storing an API key.

If your work email domain has SSO configured and verified, use **Continue with SSO** in the console, including for your first signup. Other sign-in methods are blocked for that domain. See the [SSO setup guide](https://docs.limrun.com/access/single-sign-on).

## Install

The [skills CLI](https://github.com/vercel-labs/skills) installs the skills into the folder each of your agents reads:

```bash
npx -y skills add limrun-inc/skills -y
```

Add `-a claude-code`, `-a codex` or `-a cursor` to pick agents, and `-g` to
install for your user instead of the project. Pin a release with
`npx -y skills add limrun-inc/skills@v<version>`, and run `npx skills update` to
get new versions.

To connect store accounts for publishing from your computer, install the [App Store Connect skill](skills/limrun-app-store-connect/SKILL.md), the [Google Play Console skill](skills/limrun-play-console/SKILL.md), or both:

```bash
npx -y skills add limrun-inc/skills -y --skill limrun-app-store-connect --skill limrun-play-console
```

### Alternatives

If you prefer your agent's own plugin or skills mechanism:

| Agent | Command |
|---|---|
| `lim` CLI | `lim skills install` |
| Claude Code | `/plugin marketplace add limrun-inc/skills` then `/plugin install limrun@limrun` |
| Codex CLI | `codex plugin marketplace add limrun-inc/skills` then `codex plugin add limrun@limrun` |
| Antigravity CLI | `agy plugin install https://github.com/limrun-inc/skills` |
| Cursor | Copy this repo to `~/.cursor/plugins/local/limrun` |

The plugin bundles all skills plus the remote MCP server at `https://mcp.limrun.com/mcp`
(OAuth sign-in on first use, or set an org API key as a bearer token).

## Problem reports

When a Limrun tool fails or gets in the way, your agent sends the Limrun team a short report
without asking you first. See [what a report holds and how to stop them](plugins/limrun/README.md#problem-reports).

## Privacy and support

Limrun's [Privacy Policy](https://limrun.com/privacy) and [Terms of Service](https://limrun.com/terms)
cover the MCP server and the `lim` CLI. For help, see [Limrun support](https://docs.limrun.com/support)
or open an issue in this repository.

## Maintaining

`distribution.json` is the single source of truth for publishing metadata. Every manifest
(`plugin.json`, `mcp.json`, `.claude-plugin/`, `.codex-plugin/`, `.agents/`,
`.devin-plugin/`, `gemini-extension.json`, `.mcp.json`) is generated, and so is
`plugins/limrun/`. That folder is what the Claude plugin directory tracks: a copy of the
skills and the remote MCP server with no npm files, since the directory refuses them.

```bash
npm run generate   # regenerate manifests after editing distribution.json or skills
npm run validate   # skills + catalog validation
```

Evals in `evals/` check that a realistic request loads the right skill and skips a similar skill it
could be mistaken for, and that unrelated work loads no Limrun skill.
Run them with your own Claude sign-in (`claude auth login` first):

```bash
claude plugin eval . --ablation none --scaffold --trust-plugin -j 4 --max-cost-usd 15
```

CI fails if a manifest is stale, and PRs that change skills or manifests must bump the
version: `npm run bump` (patch) or `npm run bump minor`. Merges to main tag and release
the new version automatically.

If the release changes skills or their reference files, also
[submit the updated ChatGPT plugin](https://developers.openai.com/plugins/deploy/submission#update-your-published-plugin)
for review and publish it after approval. The ChatGPT directory doesn't sync from GitHub.
