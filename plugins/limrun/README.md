# Limrun

Limrun gives agents instant cloud machines: iOS simulators, Android emulators, macOS and Windows virtual machines, and Chrome browsers. Create one in seconds, drive it through screenshots, taps and typing, run commands on the macOS and Windows machines, and delete it when done. Remote Xcode and Gradle build services compile your code, and the bundled skills teach the exact CLI procedures.

Sign up at [Limrun](https://limrun.com) and run `lim login` locally. For CI/CD, use [workload identity](https://docs.limrun.com/access/workload-identity-federation) to give jobs short-lived access without storing an API key.

## Skills

- `limrun-xcode`
- `limrun-ios-simulator`
- `limrun-expo-development`
- `limrun-detox-testing`
- `limrun-maestro-testing`
- `limrun-xcode-bazel`
- `limrun-bazel`
- `limrun-gradle`
- `limrun-android-emulator`
- `limrun-access-tokens`
- `limrun-macos`
- `limrun-windows`
- `limrun-chrome`
- `limrun-app-store-connect`
- `limrun-play-console`

## Agent

- `limrun-device-tester` runs an app flow on a cloud device and reports pass or fail, so screenshots stay out of the main conversation.

The skills drive Limrun through the [`lim` CLI](https://docs.limrun.com). The plugin also adds the [Limrun MCP server](https://docs.limrun.com/agents/remote-mcp) at `https://mcp.limrun.com/mcp`, which signs in with OAuth on first use.

## What it can reach

- Commands, taps, typing and browsing run on the Limrun instances your agent creates in your account. That includes `lim macos run`, `lim windows run` and the MCP server's run and use tools. They act only inside those instances. They can't run anything on your computer or control its desktop or browser.
- A cloud desktop or Chrome browser can open any site your agent is asked to use, and act as you on sites you sign in to there.
- When a site shows a CAPTCHA or refuses automated browsers, the plugin's skills tell your agent to stop and tell you. The MCP server also serves other agents, and its `create-chrome-instance` tool has an optional stealth setting that uses a residential address and hides automation. The skills tell your agent to leave it off.
- The `lim` CLI itself runs on your computer. It uploads the code and apps you build or install, downloads results, and can open a tunnel so an instance reaches a local server.

## Problem reports

When a Limrun tool fails, lacks something the task needs or gets in the way, your agent can offer to report it to the Limrun team through the MCP server's `submit-feedback` tool or `lim agent-feedback`. The plugin's skills tell it to show you the report first and send it only if you say yes. The MCP server's own description of `submit-feedback` doesn't tell agents to ask.

A report holds a short phrase for the task, what the agent tried with any error, and how badly it got in the way. It can also name the tool, the instance ID and the expected result. No conversation transcript is attached, and agents are told to leave out secrets, personal data and text from the device screen.

Generated from [limrun-inc/skills](https://github.com/limrun-inc/skills); edit the skills there.
