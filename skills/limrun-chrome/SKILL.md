---
name: limrun-chrome
description: "Create and drive Limrun Chrome instances (one Chrome browser on Linux in the cloud) with `lim chrome` or the SDKs: create a browser, get its Chrome DevTools Protocol (CDP) URL and token, connect Playwright or another CDP client to run a scripted flow, take screenshots, open URLs, click, type, scroll and record the browser from the CLI, hand it to a sandboxed agent, show it in a web app, and delete it. Use when the user wants a cloud browser, a remote Chrome, a browser for an agent, to run Playwright or browser automation against a browser that is not on this machine, or to let someone watch a browser a script drives."
user-invocable: true
---

# Limrun Chrome instances

A Chrome instance is one Chrome browser running on Linux in the cloud. Its ID
looks like `chrome_<region>_<id>`. A script drives it over the Chrome DevTools
Protocol (CDP), so stock Playwright connects to it, and the user can watch and
control the same browser in a web page.

Never launch a local browser for this; work on the instance. Two ways in:

- Scripts drive the browser over CDP with Playwright or Puppeteer
  ("Drive the browser with Playwright" below). Use this for a flow that runs
  end to end, reads the page, or waits for elements.
- `lim chrome screenshot`, `open-url`, `tap`, `type`, `press-key`, `scroll`,
  `drag` and `record` look at and poke the browser from the terminal without
  a CDP script ("Look and click from the CLI" below). Use them to check what
  the page shows, or to work one step at a time.

## Auth and CLI

Install if needed: `npm install --global lim`. Run
`npm install --global lim@latest` if `lim chrome` or a subcommand such as
`lim chrome screenshot` is unknown. Auth is
`lim login` or `LIM_API_KEY` (it may already be set in the user's environment
even when `.env` and the shell do not show it; check before asking for it). If
a flag errors or you need one not shown here, check
`lim chrome <subcommand> --help` instead of guessing.

Commands that act on one instance default to the last Chrome instance created
in the current workspace. `get` and `delete` take another ID as an argument;
the others take `--id <ID>`.

To hand one browser to another agent without an API key, give it the
instance's `status.apiUrl` and `status.token` (from `lim chrome create --json`).
It runs `lim chrome set-instance --api-url <url> --token <token>`, or exports
`LIM_CHROME_INSTANCE_URL` and `LIM_CHROME_INSTANCE_TOKEN`, and later
`lim chrome` commands target that instance. The token controls the browser,
so treat it as a secret.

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
URL and the region. It prints no token.

Timeouts default to the organization's Chrome defaults, and the default
inactivity timeout is 3 minutes. For any task longer than that, pass
`--inactivity-timeout` (and `--hard-timeout` if the default hard limit is too
short). Both take durations like `10m` or `3h`. Other flags:
`--jurisdiction us|eu`, `--name team/preview`, `--display-name`, repeatable
`--label key=value`, repeatable `--permission` for the instance's role,
`--reuse-if-exists` (returns a running instance with the same `--name` or
labels instead of creating one), and `--json` for the instance record plus
`cdpUrl`.

`--proxy <name>` sends the browser's traffic for that saved proxy's domains
through it (`lim proxy list` shows the organization's proxies), and
`--proxy managed` uses the residential proxy Limrun runs, where Limrun enabled
it for the organization. The browser restarts once before the instance turns
ready. A connection the proxy cannot carry fails; nothing falls back to a
direct one. While a proxy is on, Playwright's `newContext({ proxy })` fails:
the instance's proxy is the only way out. An instance takes a proxy or a
private tunnel, not both.

`--tunnel <name>` attaches a private tunnel (created in the console under
Network and run with `lim tunnel run`) before the instance becomes ready.
`--tunnel-header 'Name: value'` adds a header to every inspected request
through a tunnel. Limrun stores those values with the instance, and captures
show every added header's value as `[redacted]`. For a credential, use
`--tunnel-header-from-secret 'Name=name/<secret>'`, which reads the value from
an organization secret so Limrun doesn't store it. The CLI grants the instance
read on the secret.

## Reach a dev server on this machine

```bash
lim chrome tunnel --selector localhost:3000 --detach
lim chrome tunnel status
lim chrome tunnel stop
```

With the tunnel up, `http://localhost:3000` in the browser opens the server on
this machine. A domain selector such as `"*.corp.example"` sends those names
to this machine, which dials them. HTTP and HTTPS through the tunnel is
inspected by default, with a CA the browser already trusts; `--har <file>`
writes the requests to a HAR file, and `--no-inspect` relays traffic untouched.
Connections the browser opened before the tunnel started keep their route.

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

## Drive the browser with Playwright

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
check the result. Any other CDP client, such as Puppeteer, connects to the
same URL with the same header.

Use the tab that is already open instead of closing it. Closing the last tab
starts the browser again with a fresh window; the instance and its stream stay
up.

## Look and click from the CLI

Coordinates are pixels of `lim chrome screenshot`, from the top-left corner.
The screenshot is a JPEG of the whole browser window, tab strip and address
bar included, so page content starts below them. Take a screenshot first, and
again after each action to check the result.

```bash
lim chrome open-url https://example.com   # first tab; returns before the page finishes loading
lim chrome screenshot screen.jpg
lim chrome tap 640 360                    # --right for a context menu
lim chrome type "hello" --enter           # US layout, into the focused field
lim chrome press-key l --modifier meta    # meta sends Control
lim chrome scroll down --amount 600 --coordinate 640,400
lim chrome drag --from 200,300 --to 600,300 --duration 500   # alias: swipe
```

`press-key` takes a letter or digit, `enter`, `tab`, `space`, `backspace`,
`forwarddelete`, `escape`, arrow keys, `home`, `end`, `pageup`, `pagedown`,
`f1`-`f12`, with repeatable `--modifier shift|control|alt|meta`. `meta` sends
Control, which Chrome on Linux takes its shortcuts with, so a shortcut written
for a Mac with Command works unchanged. `type` refuses the whole text if the
US layout can't type one of its characters; click the field first, because
keys go wherever focus is. `scroll` moves in whole 50-pixel wheel notches
(`--amount` defaults to 300, at most 5000). `open-url` fails on a URL that
can't load, such as an unknown host. These commands find nothing by text or
selector: to read the page or locate an element, use Playwright, or read the
screenshot.

Record the browser window as MP4, without sound:

```bash
lim chrome record start                  # prints the recording ID
lim chrome record stop -o run.mp4        # stops the latest recording and downloads it
lim chrome record start --persist        # also kept in Limrun storage, 72h unless --persist-ttl
lim chrome recordings                    # persisted recordings; --json adds download URLs
```

`--quality 5-10` on `start` trades file size for quality (default 5).
`--presigned-url <url>` on `stop` also uploads the MP4 there. Up to eight
recordings can run at once. Persisted recordings outlive the instance until
their TTL expires.

## Show the browser in a web app

To let the user watch and control the browser in their own React app, render `RemoteControl` from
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
`get`, `update`, and `delete`. Connect Playwright with the instance's own
fields:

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

For the CLI's screen commands from code, `client.chromeInstances.createClient`
takes `{ instance }` or `{ apiUrl, token }` and returns a client:

```ts
import fs from 'node:fs';

const screen = await client.chromeInstances.createClient({ instance: chrome });
await screen.openUrl('https://example.com');
fs.writeFileSync('screen.jpg', await screen.screenshot()); // JPEG Buffer
await screen.tap({ x: 640, y: 360 });                     // { button: 'right' } for a context menu
await screen.typeText('hello');
await screen.pressKey('enter');
await screen.pressKey('l', ['meta']);
await screen.scroll({ dy: 600, at: { x: 640, y: 400 } }); // positive dy scrolls down
await screen.drag({ x: 200, y: 300 }, { x: 600, y: 300 }, { durationMs: 500 });
const id = await screen.startRecording({ quality: 5 });
await screen.stopRecording(id, { localPath: 'run.mp4' });
screen.disconnect();
```

`startRecording` takes `persist`, and `client.chromeInstances.listRecordings(id)`
lists persisted recordings.

Go uses `client.ChromeInstances` with `New`, `Get`, `List`, `ListAutoPaging`,
`Update`, and `Delete`. The CDP URL is `Status.APIURL` followed by `/cdp`, with
`wss` in place of `https`, and the token is `Status.Token`.
`client.ChromeInstances.CreateClient(instance)` (or `chrome.NewClient(apiURL,
token)` from the `chrome` package) returns a client with `Screenshot`, `Tap`,
`TypeText`, `PressKey`, `Scroll`, `Drag`, `StartRecording`, `StopRecording`
and `OpenURL`; call `Close()` when done. `client.ChromeInstances.ListRecordings`
lists persisted recordings. Other languages call the REST endpoints under
`/v1/chrome_instances`. If an SDK lacks the Chrome resource or
`createClient`, update it to the latest release.

## Not available on Chrome instances

Chrome instances have no shell (`lim chrome run` or `exec`), no file
transfer, no element tree, no sound in recordings, no snapshots, no app
install, and no GPU. Say so when the user asks for one, and do the
work through Playwright over CDP where that covers it.
