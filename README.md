![Limrun agent skills](https://raw.githubusercontent.com/limrun-inc/skills/main/.github/cover.png)

# Enable cloud agents to build mobile apps

These skills let your coding agent use remote services like XCode, iOS Simulator and Android Emulator
without any change in its own environment. The repo also packages them, together with the
[Limrun MCP server](https://docs.limrun.com/agents/remote-mcp), as a plugin for every major
agent platform.

Sign up at [Limrun](https://lim.run) to get a `LIM_API_KEY`.

If your work email domain has SSO configured and verified, use **Continue with SSO** in the console, including for your first signup. Other sign-in methods are blocked for that domain. See the [SSO setup guide](https://docs.limrun.com/access/single-sign-on).

For SCIM-managed organizations, the provider controls membership while organization settings select console-managed or provider-managed roles. Group-to-role rules belong in the provider; Limrun does not synchronize groups. Invitations and manual membership changes cannot bypass SCIM, and console role edits are blocked when the provider manages roles. See [SCIM provisioning](https://docs.limrun.com/docs/reference/single-sign-on/scim).

## Install

The `lim` CLI installs the skills into whichever agent you use and keeps them updated:

```bash
lim skills install
```

To connect store accounts for publishing from your computer, install the [App Store Connect skill](skills/limrun-app-store-connect/SKILL.md), the [Google Play Console skill](skills/limrun-play-console/SKILL.md), or both:

```bash
lim skills install --skills limrun-app-store-connect --skills limrun-play-console
```

### Alternatives

If you prefer your agent's own plugin or skills mechanism:

| Agent | Command |
|---|---|
| skills CLI (any agent) | `npx skills add limrun-inc/skills` |
| Claude Code | `/plugin marketplace add limrun-inc/skills` then `/plugin install limrun@limrun` |
| Codex CLI | `codex plugin marketplace add limrun-inc/skills` then `codex plugin install limrun` |
| Gemini CLI | `gemini extensions install https://github.com/limrun-inc/skills` |
| Cursor | Copy this repo to `~/.cursor/plugins/local/limrun` |

The plugin bundles all skills plus the remote MCP server at `https://mcp.limrun.com/mcp`
(OAuth sign-in on first use, or set an org API key as a bearer token).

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

CI fails if a manifest is stale, and PRs that change skills or manifests must bump the
version: `npm run bump` (patch) or `npm run bump minor`. Merges to main tag and release
the new version automatically.
