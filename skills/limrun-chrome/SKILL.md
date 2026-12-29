---
name: limrun-chrome
description: "Create and drive Limrun Chrome instances (one Chrome browser on Linux in the cloud) with `lim chrome` or the SDKs: create a browser, get its Chrome DevTools Protocol (CDP) URL and token, connect Playwright or another CDP client to run a scripted flow, take screenshots, open URLs, click, type, scroll and record the browser from the CLI, set its screen size, locale, time zone and extensions, push and pull files, keep a logged-in profile between instances, run it in stealth mode for sites that block bots, route it through a proxy, block domains, or reach a dev server on this machine, read its console and capture its network traffic as HAR, hand it to a sandboxed agent, show it in a web app, and delete it. Use when the user wants a cloud browser, a remote Chrome, a browser for an agent, to run Playwright or browser automation against a browser that is not on this machine, or to let someone watch a browser a script drives, or to read a page's console errors or network requests."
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

With the Limrun MCP server connected, `create-chrome-instance` creates a
browser, `chrome-open-url`, `chrome-page-text`, `chrome-tabs`,
`chrome-screenshot` and `chrome-use` drive it by instance ID, and
`delete-instance` ends it.

## Stealth mode

Many sites block browsers that connect from a datacenter or that a script
drives. Stealth mode hides both. Use it from the start for search engines,
shops, travel and social sites, and whenever a page answers with a CAPTCHA, an
access-denied page, or nothing at all once it has finished loading. A running
browser can't switch to it: create a new one and delete the old one.

```bash
lim chrome create --stealth --inactivity-timeout 30m
lim chrome create --stealth --proxy-country DE --inactivity-timeout 30m
```

In the SDKs it is `spec: { stealth: true, proxyCountry: 'DE' }`, or
`Stealth: true` in Go. It gives the browser a residential address, the time
zone and language of that address's country (`US` by default; also `DE`, `NL`,
`FI` and `SG`), and hides Playwright and Puppeteer from pages. `--timezone` and
`--locale` override its choice. It takes no `--proxy` or `--tunnel`. If the
CLI doesn't know `--stealth`, run `npm install --global lim@latest`.

A script on a stealth browser gets no console messages or page errors,
Playwright's `page.setContent` times out, and `exposeFunction` and
`routeWebSocket` fail. Don't run a console capture either: pages can notice it.

With the MCP server, pass `stealth: true`, or `proxyCountry: "DE"`, to
`create-chrome-instance`.

Stealth mode doesn't solve CAPTCHAs. If a site still asks for one, tell the
user instead of retrying. Leave it off for sites that don't block the browser
and for large downloads: residential traffic is slower and limited per
organization. If create says the residential proxy is not enabled for the
organization, create the browser without `--stealth` and say so.

## Auth and CLI

Install if needed: `npm install --global lim`. `create`, `list`, `get` and
`delete` need `lim` 0.82.0 or later, `set-instance` and the screen and
recording commands 0.86.0, and files, session setup, saved
profiles, proxies, tunnels, console and HAR 0.87.0. Run
`npm install --global lim@latest` if `lim chrome` or a subcommand is unknown.
Auth is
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
labels instead of creating one), `--enable-identity-token` (short-lived
identity tokens for the user's own cloud), `--no-open` (don't open the console
URL in a local browser when the instance is ready), and `--json` for the
instance record plus `cdpUrl`.

To change the browser from its 1280x800, `en-US`, UTC start, pass
`--screen 1920x1080` (even sides, 320 to 3840), `--locale de-DE` and
`--timezone Europe/Berlin`. To load extensions, pass a zip of an unpacked
Manifest V3 extension with repeatable `--install-extension ./ext.zip`, or
`--install-extension-asset <name>` or `--install-extension-url <url>`. Zip the
folder that holds `manifest.json`; the CLI refuses a folder. Create waits until
the browser runs with all of them, and fails with the reason when an extension
does not load.

To keep a login between instances, pass `--snapshot-key <key>`. Before the
instance turns ready it restores the browser profile saved under the key, and
on delete it saves the profile there again: cookies, site storage, saved
logins, service workers and preferences, but not the cache, history or tabs.
`--snapshot-restore-keys a,b/` restores from those keys instead, tried in
order: exact name first, then the newest name that starts with it. A profile
saved by a newer Chrome is skipped for the next key, and no match starts the
browser with an empty profile. The CLI adds the asset permissions the role
needs.

`--proxy <name>` sends the browser's requests for that saved proxy's domains
through it (`lim proxy create` saves one, `lim proxy list` shows them).
`--proxy managed`, or `--residential-proxy`, uses the residential proxy Limrun
runs, where Limrun enabled it for the organization; `--proxy-country DE` picks
its exit country, and a country not offered there is refused. Without it,
Limrun picks the country nearest the instance and `lim chrome get` shows
which. The managed proxy, and a proxy saved with `--all-traffic`, carry every
request, and WebRTC then sends no UDP outside the proxy. The browser restarts
once before the instance turns ready. A request the proxy cannot carry fails;
nothing falls back to a direct connection. While a proxy is on, Playwright's `newContext({ proxy })` fails:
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

The proxy choice stays fixed for the instance. For per-instance sessions,
use `{instance}` in the session part of the username secret if the provider
supports it. If create returns `ProxyFailed`, read `error.message` in
`--json` output or run `lim chrome get ID` if you have an ID. Check the
saved credentials and whether the provider allows `CONNECT limrun.com:443`.
Never print secret values or silently retry without the requested proxy.

## Keep the browser away from sites

Block domains, for example so an agent that drives the browser cannot wander
off to social networks. Each entry is an exact name or a `*.` wildcard that
covers subdomains but not the name itself, so a whole site takes both entries.
Quote wildcards. Block from creation, so the first page is already blocked. If
the CLI doesn't know `--blocked-domain`, run `npm install --global lim@latest`:

```bash
lim chrome create --blocked-domain facebook.com --blocked-domain '*.facebook.com'
```

On a running instance, edit the blocklist one change at a time:

```bash
lim chrome blocklist add instagram.com '*.instagram.com'
lim chrome blocklist remove instagram.com   # '*.instagram.com' stays
lim chrome blocklist list
lim chrome blocklist clear                  # unblock everything
```

A blocked page shows "This page is blocked", and `page.goto` and
`lim chrome open-url` fail with `ERR_BLOCKED_BY_ADMINISTRATOR`. That is the
instance's blocklist, not a network problem: don't retry, and don't unblock a
site unless the user asks. What a page loads from a blocked name, such as
scripts, images and fetches, fails too. After a change on a running instance,
connections the browser already holds stay open until they close, and a page it
has cached can still show.

URLs, IP addresses, ports, and international names are refused; paths cannot
be blocked. Links to an IP address are not blocked, nor is WebRTC over UDP
unless the browser is in stealth mode or its proxy carries all traffic. A
blocked name wins over a tunnel and a proxy. While names are blocked,
Playwright's `newContext({ proxy })` fails.

## Reach a dev server on this machine

```bash
lim chrome tunnel --selector localhost:3000 --detach
lim chrome tunnel status
lim chrome tunnel stop
```

With the tunnel up, `http://localhost:3000` in the browser opens the server on
this machine. A domain selector such as `"*.corp.example"` sends those names
to this machine, which dials them, even when public DNS doesn't know them.
Repeat `--selector` for more. HTTP and HTTPS through the tunnel is inspected by
default, with a CA only this instance holds and its browser trusts, and the
tunnel prints one line per request. `--har <file>` writes the requests to a
HAR file, `--persist` keeps them as a session artifact (72 hours unless
`--ttl <seconds>`), and `--no-inspect` relays traffic untouched. Connections
the browser opened before the tunnel started keep their route until they
close. Tunnel traffic does not count as activity, so the inactivity timeout
still runs; pass `--reset-inactivity-timeout` when the tunnel alone should keep
the instance alive. An instance created with a proxy takes no tunnel.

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
`--presigned-url <url>` on `stop` also uploads the MP4 there. Chrome records
one recording at a time: `start` fails while one is running or finishing, and
a new one starts after the previous one stops. Persisted recordings outlive
the instance until their TTL expires.

## Files: uploads and downloads

Each instance has a folder, `/var/lib/limchrome/files`, holding `uploads` and
`downloads`. The browser saves every download in `downloads` under the file's
own name. Paths in the file commands are relative to the folder, or absolute
inside it. Everything in it goes away with the instance.

```bash
lim chrome push-file ./invoice.pdf uploads/invoice.pdf   # prints /var/lib/limchrome/files/uploads/invoice.pdf
lim chrome ls downloads
lim chrome pull downloads/report.csv                      # a folder comes down whole
lim chrome delete-file downloads/report.csv               # uploads/ and downloads/ themselves stay
```

To fill a page's `<input type="file">`, Playwright's `setInputFiles` with a
local path works for files under 50 MB and needs no upload. For a larger file
or another CDP client, `push-file` it and pass the printed path to
`DOM.setFileInputFiles`.

For a download, Playwright's `download` event fires, but `download.path()` and
`download.saveAs()` fail because the file stays in the instance. Take
`download.suggestedFilename()` and `lim chrome pull downloads/<name>`.

Uploads may fill 7 GiB of the folder; past that the upload fails with `413`
and files must be deleted first.

## Console and network

Read what the pages log and request. Pages can notice a capture, so the
browser runs without one until a command starts it, and each command stops
its capture when it exits.

```bash
lim chrome console-log                   # last 100 lines the open pages kept, then exits
lim chrome console-log -n 20             # last 20
lim chrome console-log --follow          # keeps printing until Ctrl-C
lim chrome har --har ./capture.har       # one line per request until Ctrl-C, then the HAR
lim chrome har --persist --ttl 86400     # keeps the HAR as a session artifact; --ttl in seconds, default 72h, at most 30 days
lim chrome console-logs                  # persisted console captures; --json adds download URLs
```

Each console line starts with its level, such as `[error]`, and covers every
page, frame and worker, uncaught errors, and the browser's own messages,
such as a blocked request. `har` reads requests from the browser itself, so
HTTPS needs no certificate. `--har-body-limit` caps the bytes kept of each
body (10 MiB by default); a response body larger than that is left out and
marked `responseBodyTruncated`. Without `--har` or `--persist`, no bodies are
kept. `har` and `console-log --follow` block until interrupted, so run them in
the background while driving the browser, then stop them with SIGINT.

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

Deleting discards the browser and everything in it, apart from the profile of
an instance created with `--snapshot-key`. Save what the user needs, such as
screenshots or page content, before deleting. Delete the instance when the
task is done. `lim chrome delete --wait-snapshot` waits until the profile is
saved and prints each phase; the browser is closed while it saves.
`lim chrome snapshot list [--prefix <p>]`, `snapshot get <key>` and
`snapshot delete <key>` manage saved profiles. Deleting a profile is
permanent, and a running instance with that key saves it again when it ends.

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
lists persisted recordings. `startAppLogCapture({ persist })`,
`streamAppLogCapture({ onLine })` and `stopAppLogCapture()` capture the
console; `startNetworkCapture({ persist, bodyLimit })`,
`streamNetworkCapture({ onEvent })` and `stopNetworkCapture()` capture HAR
entries, which arrive as `complete` events. `listAppLogs(id)` and
`listNetworkLogs(id)` on `client.chromeInstances` list persisted captures. The same client has `pushFile(localPath, remotePath)`,
`pull(remotePath, localPath?)`, `listFiles(path?)`, and `deleteFile(path)` for
the instance's files.

Go uses `client.ChromeInstances` with `New`, `Get`, `List`, `ListAutoPaging`,
`Update`, and `Delete`. The CDP URL is `Status.APIURL` followed by `/cdp`, with
`wss` in place of `https`, and the token is `Status.Token`.
`client.ChromeInstances.CreateClient(instance)` (or `chrome.NewClient(apiURL,
token)` from the `chrome` package) returns a client with `Screenshot`, `Tap`,
`TypeText`, `PressKey`, `Scroll`, `Drag`, `StartRecording`, `StopRecording`,
`OpenURL`, `PushFile`, `Pull`, `ListFiles`, `DeleteFile`, and the
`StartAppLogCapture` and `StartNetworkCapture` families; call `Close()`
when done. `client.ChromeInstances.ListRecordings`, `ListAppLogs` and
`ListNetworkLogs` list persisted captures. Other languages call the REST endpoints under
`/v1/chrome_instances`. If an SDK lacks the Chrome resource or
`createClient`, update it to the latest release.

## Not available on Chrome instances

Chrome instances have no shell (`lim chrome run` or `exec`), no folder sync,
no element tree, no sound in recordings, no app install, and no GPU. Say so
when the user asks for one, and do the
work through Playwright over CDP where that covers it.
