![Limrun agent skills](https://raw.githubusercontent.com/limrun-inc/skills/main/.github/cover.png)

# Enable cloud agents to build mobile apps

These skills let your coding agent use remote services like Xcode, iOS Simulator and Android Emulator
without any change in its own environment. The repo also packages them, together with the
[Limrun MCP server](https://docs.limrun.com/agents/remote-mcp), as a plugin for every major
agent platform.

Sign up at [Limrun](https://limrun.com) to get a `LIM_API_KEY`.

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

CI fails if a manifest is stale, and PRs that change skills or manifests must bump the
version: `npm run bump` (patch) or `npm run bump minor`. Merges to main tag and release
the new version automatically.

## Instance webhooks

Use [instance webhooks](https://docs.limrun.com/docs/reference/webhooks) to receive `instance.created`, `instance.ready`, and `instance.terminated` notifications for iOS, Android, Xcode, and Gradle instances. The payload's `product` is `ios`, `android`, `xcode`, or `gradle`; Xcode instance IDs keep the `sandbox_` prefix. An organization admin configures one URL in **Console → Settings → Webhooks** before creating instances. The optional Authorization field supplies the full header value required by the receiver, such as `Bearer your-token`. Saved values are never returned; a blank field keeps the value only when the URL is unchanged. Changing the URL clears it unless a replacement is supplied. API keys, members, viewers, and instance tokens cannot manage webhook settings. Use HTTPS on port 443 with a public ASCII DNS hostname and a valid TLS certificate. Embedded credentials, URL fragments, and private or special-use destinations are rejected. Redirects are not followed. Save the returned signing secret, verify each request's HMAC signature, and deduplicate by event ID. Ordinary saves preserve the signing secret. Changing the URL or selecting **Rotate secret** replaces it; update the receiver with the new value. **Send test event** sends one signed `webhook.ping` to the saved endpoint and shows the result. Pings contain no instance data or tokens and make one attempt with a 20-second timeout. **Delete webhook** removes the configuration after confirmation. Delivery is best effort with up to five attempts and exponential backoff. Retries keep the same event ID and payload and do not survive service restarts. Notifications can be lost or arrive out of order; use the instance API when you need to confirm its current state. There is no replay API.

Admins can enable **Include instance details and access token in ready events**, or set `includeInstance: true` through the configuration API. The default is off, and changing the webhook URL requires a new opt-in. Ready events then contain `instance` in the public instance response shape. For iOS and Android, create with `wait=false` and use `event.instance.status.endpointWebSocketUrl` and `event.instance.status.token` as the `RemoteControl` props after your backend verifies the webhook and forwards it to an authorized browser. Xcode and Gradle provide `status.apiUrl` and `status.token`. The token grants control of that instance only. Treat it as a credential and exclude payloads from logs; deleting the webhook does not revoke tokens already delivered. Creation and termination payloads stay unchanged.
