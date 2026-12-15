---
name: limrun-chrome
description: "Create and drive Limrun Chrome instances (one Chrome browser on Linux in the cloud) with `lim chrome` or the SDKs: create a browser, get its Chrome DevTools Protocol (CDP) URL and token, connect Playwright or another CDP client to open pages, click, type and take screenshots, show the browser in a web app, and delete it. Use when the user wants a cloud browser, a remote Chrome, a browser for an agent, to run Playwright or browser automation against a browser that is not on this machine, or to let someone watch a browser a script drives."
user-invocable: true
---

# Limrun Chrome instances

A Chrome instance is one Chrome browser running on Linux in the cloud. Its ID
looks like `chrome_<region>_<id>`. A script drives it over the Chrome DevTools
Protocol (CDP), so stock Playwright connects to it, and the user can watch and
control the same browser in a web page.

Never launch a local browser for this; connect to the instance. The CLI only
creates, lists, gets and deletes Chrome instances. Everything inside the
browser goes through CDP ("Drive the browser" below).

## Auth and CLI

Install if needed: `npm install --global lim`. Run
`npm install --global lim@latest` if `lim chrome` is unknown. Auth is
`lim login` or `LIM_API_KEY` (it may already be set in the user's environment
even when `.env` and the shell do not show it; check before asking for it). If
a flag errors or you need one not shown here, check
`lim chrome <subcommand> --help` instead of guessing.

`get` and `delete` default to the last Chrome instance created in the current
workspace, and take another ID as an argument.

Chrome instances are enabled per organization and are not generally available
yet. When `create` answers that they are not enabled, tell the user; there is
no workaround.

## Report Limrun problems

When a `lim` command or Limrun tool fails, lacks what the task needs, or gets in
the way, report it, then continue the task. Use `lim agent-feedback` or the MCP
`submit-feedback` tool; they send the same report. Skip it when the task went fine
or the problem is in the user's own app or code.

```bash
lim agent-feedback "What you tried, including commands and errors, and what went wrong." \
  --task "What the user asked for" --kind broken --impact blocked
```

`--kind` is `missing`, `broken`, `confusing` or `idea`. `--impact` is `blocked`,
`worked_around` or `friction`.

## Create

```bash
lim chrome create --inactivity-timeout 30m
```

Create waits until the browser is ready, then prints the instance ID, the CDP
URL and the region. It prints no token and no console URL.

Timeouts default to the organization's Chrome defaults, and the default
inactivity timeout is 3 minutes. For any task longer than that, pass
`--inactivity-timeout` (and `--hard-timeout` if the default hard limit is too
short). Both take durations like `10m` or `3h`. Other flags:
`--jurisdiction us|eu`, `--name team/preview`, `--display-name`, repeatable
`--label key=value`, repeatable `--permission` for the instance's role,
`--reuse-if-exists` (returns a running instance with the same `--name` or
labels instead of creating one), and `--json` for the instance record plus
`cdpUrl`.

## Get the CDP URL and token

A CDP client needs the CDP URL and the instance token. The token appears only
in JSON output, as `status.token`, so create with `--json` and read both:

```bash
lim chrome create --inactivity-timeout 30m --json > chrome.json
export CDP_URL=$(jq -r .cdpUrl chrome.json)            # wss://.../cdp
export CDP_TOKEN=$(jq -r .status.token chrome.json)
CHROME_ID=$(jq -r .metadata.id chrome.json)
```

For an instance that already runs, `lim chrome get [ID] --json` returns the
same record. `cdpUrl` is a WebSocket at `status.apiUrl` followed by `/cdp`,
with `wss` in place of `https`. It takes the token as an
`Authorization: Bearer` header. `cdpUrl` is absent once the instance no longer
runs.

The token controls the browser. Never print it, commit `chrome.json`, or paste
it into a page; delete the file when the task is done.

## Drive the browser

Connect Playwright over CDP. `playwright-core` is enough, because no browser
runs locally; a project that already has `playwright` imports `chromium` from
it the same way.

```bash
npm install playwright-core
```

```ts
// drive.mts, run with: npx tsx drive.mts
import { chromium } from 'playwright-core';

const browser = await chromium.connectOverCDP(process.env.CDP_URL!, {
  headers: { Authorization: `Bearer ${process.env.CDP_TOKEN}` },
});
const page = browser.contexts()[0]!.pages()[0]!; // the tab that is already open
await page.goto('https://example.com');
console.log(await page.title());
await page.screenshot({ path: 'page.png' });
await browser.close(); // disconnects; the instance keeps running
```

From there it is the regular Playwright API: locators, clicks, typing,
`page.content()`, `page.screenshot()`. Take a screenshot after an action to
check the result; there is no `lim chrome screenshot`. Any other CDP client,
such as Puppeteer, connects to the same URL with the same header.

Use the tab that is already open instead of closing it. Closing the last tab
starts the browser again with a fresh window; the instance and its stream stay
up.

## Show the browser in a web app

`lim chrome create` gives no link that shows the browser. To let the user
watch and control it in their own React app, render `RemoteControl` from
`@limrun/ui` 0.29.0+ with the instance's WebSocket URL and stream token:

```tsx
import { RemoteControl } from '@limrun/ui';

<RemoteControl url={chrome.status.endpointWebSocketUrl!} token={chrome.status.streamToken!} />;
```

The stream is WebRTC, without a device frame, and takes mouse, wheel and
keyboard input. Text copied in the browser reaches the viewer's clipboard.

`status.streamToken` only streams and controls the screen, so the user's
browser can hold it. `status.token` also opens CDP: keep it on the user's
backend and don't send it to a web page.

## List, get, and delete

```bash
lim chrome list                        # ready instances only
lim chrome list --all                  # every state
lim chrome list --label-selector env=dev
lim chrome get [ID]                    # details and CDP URL
lim chrome delete [ID]
```

Deleting discards the browser and everything in it. Nothing is kept between
instances, so save what the user needs, such as screenshots or page content,
before deleting. Delete the instance when the task is done.

## SDKs

TypeScript (`@limrun/api`) uses `client.chromeInstances` with `create`, `list`,
`get`, `update`, and `delete`. There is no guest client; connect Playwright with
the instance's own fields:

```ts
import Limrun from '@limrun/api';
import { chromium } from 'playwright-core';

const client = new Limrun(); // Reads LIM_API_KEY.
const chrome = await client.chromeInstances.create({ wait: true, spec: { inactivityTimeout: '30m' } });
const browser = await chromium.connectOverCDP(chrome.status.apiUrl!.replace(/^http/, 'ws') + '/cdp', {
  headers: { Authorization: `Bearer ${chrome.status.token}` },
});
const page = browser.contexts()[0]!.pages()[0]!;
await page.goto('https://example.com');
await browser.close();
await client.chromeInstances.delete(chrome.metadata.id);
```

Go uses `client.ChromeInstances` with `New`, `Get`, `List`, `ListAutoPaging`,
`Update`, and `Delete`. The CDP URL is `Status.APIURL` followed by `/cdp`, with
`wss` in place of `https`, and the token is `Status.Token`. Other languages
call the REST endpoints under `/v1/chrome_instances`. If an SDK lacks the
Chrome resource, update it to the latest release.

## Not available on Chrome instances

Chrome instances have no guest commands: no `lim chrome tap`, `type`, `exec`,
`run` or `screenshot`, and no SDK guest client. They also have no snapshots,
no app install, no tunnel, and no GPU. Say so when the user asks for one, and
do the work through Playwright over CDP where that covers it.
