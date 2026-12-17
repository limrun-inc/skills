---
name: limrun-macos
description: "Create and drive Limrun macOS instances (full macOS virtual machines in the cloud) with `lim macos` or the SDKs: run shell commands, sync folders and push or pull files, open SSH, install Mac apps, list, launch and stop apps, grant apps privacy permissions such as Accessibility and Screen Recording, read app logs, check app CPU and memory, screenshot, click, type and scroll on the desktop, read the accessibility element tree and act on elements, windows and menu bar items by selector, record the screen or speaker, forward ports into the VM, reach local services through a tunnel, trust a CA, keep the disk between instances with snapshots, and show or embed the desktop in a browser. Use when the user wants a cloud Mac, a macOS VM or desktop, to run something on a remote Mac, test a Mac app's UI, or embed a macOS desktop stream in their own web app. To build an iOS or Mac app, use limrun-xcode (it installs Mac builds on an attached macOS instance); to run an iOS app, use limrun-ios-simulator."
user-invocable: true
---

# Limrun macOS instances

A macOS instance is a full macOS virtual machine in the cloud. Its ID looks
like `macos_<region>_<id>`. You can run commands and apps in it, drive its
desktop, record it, and keep its disk between instances, and the user can see
and control the desktop in a browser.

Never use the local Mac or local macOS tools for this; work on the instance.
Move files with `lim macos sync`, `push-file` and `pull` ("Files" below).
Install a Mac app with `lim macos install`, or build it on an attached Xcode
instance ("Install and run your Mac app" below). To build iOS apps, use
**limrun-xcode**; to run them, use **limrun-ios-simulator**.

## Auth and CLI

Install if needed: `npm install --global lim`. These commands need `lim`
0.66.0 or later; run
`npm install --global lim@latest` if a `lim macos` subcommand is unknown. Auth
is `lim login` or `LIM_API_KEY` (it may already be set in the user's
environment even when `.env` and the shell do not show it; check before asking
for it). If a flag errors or you need one not shown here, check
`lim macos <subcommand> --help` instead of guessing. `lim macos ax` needs a
newer `lim`; if it is unknown, update to the latest.

Commands that act on one instance default to the last macOS instance created
in the current workspace. `get` and `delete` take the ID as an argument; the
others take `--id <ID>`.

To hand one instance to another agent without an API key, give it the
instance's `status.apiUrl` and `status.token` (from `lim macos create --json`).
It runs `lim macos set-instance --api-url <url> --token <token>`, or exports
`LIM_MACOS_INSTANCE_URL` and `LIM_MACOS_INSTANCE_TOKEN`, and later `lim macos`
commands target that instance. The token controls the instance, so treat it
as a secret. Needs `lim` 0.69.0 or later.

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
lim macos create --inactivity-timeout 30m
```

Create waits until the instance is ready, then prints the instance ID, the
console URL (`<console>/stream/<id>`), and the region. Share the console URL
with the user as a Markdown link, such as `[macOS desktop](<console-url>)`;
that page shows the desktop and lets them control it.

Timeouts default to the organization's macOS defaults, and the default
inactivity timeout is only a few minutes. For any session longer than that,
pass `--inactivity-timeout` (and `--hard-timeout` if the default hard limit is
too short). Both take durations like `10m` or `3h`.

Other flags:

- `--jurisdiction us|eu|as`: create in that jurisdiction. Creation fails when
  no region there has capacity.
- `--display-name <name>`: name shown in listings and the console.
- `--label key=value`: repeatable metadata label.
- `--reuse-if-exists`: return an existing instance with matching labels
  instead of creating a new one. Its permissions stay unchanged.
- `--permission <permission>`: repeatable permission for the instance, such as
  an asset grant.
- `--enable-identity-token`: see [Reach the user's cloud](#reach-the-users-cloud).
- `--snapshot-key`, `--snapshot-restore-keys`, `--snapshot-exclude-paths`: see [Keep the disk](#keep-the-disk-between-instances).
- `--tunnel <name>`, `--tunnel-header 'Name: value'`: attach a private tunnel
  (created in the console under Network and run with `lim tunnel run`) before
  the instance becomes ready; headers go on every inspected request.
  Limrun stores `--tunnel-header` values with the instance, and captures show
  every added header's value as `[redacted]`. For a credential, use
  `--tunnel-header-from-secret 'Name=name/<secret>'`, which reads the value
  from an organization secret so Limrun doesn't store it. The CLI grants the
  instance read on the secret.
- `--egress-domain <domain>`, `--egress-header 'Name: value'`,
  `--egress-header-from-secret 'Name=name/<secret>'`: inject headers (plus
  `Limrun-Instance-Id`) into the VM's outbound HTTP(S) requests to these
  domains, with no tunnel. Limrun never stores the values: secret headers are
  read by the instance itself (use them for API keys), and plain values stay
  in its memory. Create sends the set once the instance is ready, before it
  installs or launches anything; requests sent earlier lack the headers. It
  retries passing failures; if the set still fails, it deletes the instance
  (unless `--reuse-if-exists` returned an existing one). The instance is
  labeled `egress-headers=<digest>`, so `--reuse-if-exists` only returns one
  with the same egress settings. Repeat each flag, up
  to 64 domains and 16 headers in all. Header rules match `--tunnel-header`. A
  domain is an exact name or `*.example.com`, which covers subdomains but not
  `example.com`. A bare `*` isn't supported. Apps that pin certificates or
  ship their own trust store can't reach these domains. A tunnel covering the
  same domain takes precedence, and network captures don't record this
  traffic. Server certificates must chain to a public root. For a private CA,
  run `lim macos ca add ./private-ca.pem` before the app connects, and both the
  guest and header injection trust it. SDK: put `secret:<ref>:read` in
  `spec.role.permissions` for each secret and pass
  `spec.egress.headers: { domains, values, fromSecret }` to create, which sets
  them on the instance before it returns, with the same retry and delete rules
  (Go: `Spec.Egress.Headers` with `Domains`, `Values`, `FromSecret`). To change
  them later, call `guest.setEgressHeaders({ domains, values, fromSecret })`
  (Go: `SetEgressHeaders`); each call replaces the whole set. Raw API: create
  without them, then `PUT {status.apiUrl}/egress-headers` with `status.token`
  as the bearer token and `{ domains, headers, headersFromSecret }`. The first
  set can take over a minute.
  ```bash
  lim macos create --egress-domain api.example.com \
    --egress-header-from-secret 'Authorization=name/api-key' \
    --egress-header 'X-Run-Id: run-4812'
  ```
- `--install <path>`, `--install-url <url>`, `--install-asset <name>`: install
  Mac apps once the instance is ready, after any snapshot restore; see
  [Install and run your Mac app](#install-and-run-your-mac-app). Each flag
  repeats. `--launch-mode` opens them; `--asset-ttl` sets the expiry of
  `--install` uploads.
- `--proxy <name>`: send the domains of a proxy saved with `lim proxy create`
  through it for the instance's whole life; everything else leaves as usual.
  A proxy saved with `--all-traffic` carries every TCP connection to a public
  address. `--residential-proxy` instead sends that traffic through a
  residential proxy Limrun runs, so sites see a residential address; Limrun
  enables it per organization and refuses the create elsewhere. With either,
  UDP other than DNS is dropped, DNS still leaves from Limrun, the Mac has no
  IPv6, and connections fail when the proxy fails. An instance takes one of
  `--tunnel`, `--proxy` and `--residential-proxy`. `--proxy` needs `lim`
  0.80.0 or later, `--residential-proxy` 0.83.0; see `lim proxy create --help`.
- `--no-open`: don't open the console URL in a browser when the instance is
  ready.
- `--record`, `--events`, `--app-logs <bundle-id>`, `--perf`, `--persist-ttl 24h`:
  start persisted captures when ready; see [Record](#record-and-capture).
- `--json`: print the instance record plus `consoleUrl`.

```bash
MAC_ID=$(lim macos create --inactivity-timeout 30m --json | jq -r .metadata.id)
```

## Run commands

```bash
lim macos run -- sw_vers
lim macos run --cwd Projects/app --env APP_ENV=staging -- ./setup.sh
lim macos run --timeout 7200 -- 'long-job && echo done'
```

Runs as the guest user `limrun` in its login session with a login shell;
`sudo` needs no password. Output streams back and the remote exit code becomes
the exit code. `--cwd` is relative to the home directory; the default timeout
is 3600 seconds (max 21600). `exec` is an alias. Don't use `Desktop`,
`Documents` or `Downloads` as `--cwd`: macOS shows a permission prompt and the
command hangs on it.

To give every later `run` the same variables, set them once instead of
repeating `--env`. A command's own `--env` entry for the same name wins; values
stay in the guest agent's memory and only names come back, so tokens are fine:

```bash
lim macos setenv APP_ENV=staging API_TOKEN="$API_TOKEN"
lim macos setenv --unset APP_ENV   # --clear removes all
lim macos setenv                   # lists the names
```

For an interactive shell:

```bash
lim macos ssh 2222        # backgrounds a forward and prints its PID
ssh -p 2222 limrun@localhost
```

It uses the first of `~/.ssh/id_ed25519.pub`, `id_ecdsa.pub`, `id_rsa.pub`
(or creates a key in `~/.lim/ssh`) unless you pass `--public-key`. Stop the
forward with `kill <pid>`; `--no-detach` keeps it in the foreground.

## Read a secret inside the instance

Grant only the secret the command needs. With `lim` 0.78.4 or later installed
in the guest, save the value to a new private file so it stays out of logs.

```bash
lim macos create --permission 'secret:name/packages/npm-token:read'
lim macos run -- lim secret read packages/npm-token --output npm-token
```

The guest uses its instance role without a login. An explicit `--api-key` or
`LIM_API_KEY` inside the guest overrides that role. Remove the file after use.

## Reach the user's cloud

To reach the user's AWS, Google Cloud or Azure without a stored key, create the
instance with `--enable-identity-token` (it can't be added later), then
point the cloud SDK at its token. The instance fills in the quoted reference:

```bash
lim macos setenv AWS_ROLE_ARN=arn:aws:iam::ACCOUNT_ID:role/ROLE_NAME AWS_WEB_IDENTITY_TOKEN_FILE='$LIMRUN_IDENTITY_TOKEN_FILE'
```

Setup: [Identity tokens](https://docs.limrun.com/access/identity-tokens).

## Files

```bash
lim macos sync ./MyApp                          # -> ~/MyApp; later syncs send only changes
lim macos sync ./MyApp --watch                  # keep syncing each change
lim macos sync ./MyApp --destination Projects/MyApp
lim macos run --cwd MyApp -- swift build
lim macos push-file ./fixture.json Desktop/fixture.json
lim macos ls MyApp
lim macos pull MyApp/.build/release ./release   # folders unpack locally
lim macos delete-file Desktop/fixture.json
```

Guest paths are absolute or relative to the guest user's home. `sync` honors
the folder's `.gitignore` files and removes guest files the local folder no
longer has, but leaves files created in the guest folder (build output) alone.
Synced files belong to `limrun` and a disk snapshot keeps them. Use `sync` for
folders and `push-file` for single files.

## Drive the desktop

Coordinates are pixels of `lim macos screenshot`, from the top-left corner.
Take a screenshot first, and again after each action to check the result.

```bash
lim macos screenshot screen.jpg
lim macos tap 640 360              # --right for a context menu
lim macos type "hello" --enter     # US layout, into the focused field
lim macos press-key q --modifier command
lim macos scroll down --amount 600 --coordinate 640,400
lim macos drag --from 200,300 --to 600,300 --duration 500   # alias: swipe
```

`press-key` takes a letter or digit, `enter`, `tab`, `space`, `backspace`,
`forwarddelete`, `escape`, arrow keys, `home`, `end`, `pageup`, `pagedown`,
`f1`-`f12`, with repeatable `--modifier shift|control|option|command`. Click a
text field before `type`. To find things by name instead of by pixel, use the
element tree ("Act on elements" below).

To type a password or token stored as a Limrun secret:

```bash
lim macos type -- "$(lim secret read app/password)"
```

Keep the quotes and the `--`: without `--`, a value starting with `-` fails
as an unknown flag and the error prints the value. `$(...)` drops trailing
newlines. Never echo the value or type it into a shell in the guest.

When macOS asks for a password (an administrator's to install a package, run a
script with administrator privileges or change a privacy setting, or the
keychain's to read a saved item), drive the guest up to the prompt and run
`lim macos accept-auth-dialog`. The instance types `limrun`/`limrun` into the
prompt in front, presses Return and waits for the prompt to close. It fails
when no prompt is on the screen or the prompt refuses the password. Take a
screenshot afterwards and carry on.

## Act on elements

`lim macos ax` reads the frontmost app's accessibility tree and acts on its
elements by selector, as on iOS. Prefer it over coordinates: it doesn't depend
on layout, and most actions don't move the mouse.

```bash
lim macos ax tree --json > tree.json          # --visible-only for a smaller tree
lim macos ax focused                          # where typed text goes
lim macos ax tap --type Button --ax-label "Save"   # scrolls into view, clicks; --activate ax: no mouse
lim macos ax set-value "user@example.com" --ax-unique-id emailField   # no key events
lim macos ax set-value "notes" --focused
lim macos ax set-value 75 --type Slider       # a number for a slider or stepper
lim macos ax increment --type Slider          # also decrement
```

The tree starts at any system prompt in front of the app. Each element has
`type` (the role without `AX`, such as `Button`, `TextField`, `Row`, `Window`),
`AXLabel`, `title`, `AXValue`, `AXUniqueId` when the app sets one, `enabled`,
`actions`, and a `frame` in screenshot pixels. Selector flags are
`--ax-unique-id`, `--ax-label`, `--ax-label-contains`, `--type`, `--title`,
`--title-contains` and `--ax-value`, which also matches a number or
`true`/`false` as the tree shows it. Every flag given must match, and exactly
one element must match; otherwise the command fails with `element_not_found`
or `ambiguous_selector`. Copy values from the tree; the tree can be large, so
search it with `jq` or `grep`.

`actions` lists what an element supports. Run standard actions with
`ax action` (`press`, `increment`, `decrement`, `confirm`, `cancel`, `raise`,
`showMenu`, `pick`, `scrollToVisible`, `showAlternateUI`, `showDefaultUI`) and
app-defined ones with `ax custom-action`. An action the element doesn't list
fails with `action_failed`:

```bash
lim macos ax action showMenu --type Row --ax-label-contains "Invoice"
lim macos ax custom-action Archive --type Row --ax-label-contains "Invoice"
lim macos ax focus --ax-unique-id emailField
lim macos ax select --type Row --ax-label "Documents"    # --deselect clears it
lim macos ax expand --type Row --ax-label "Documents"    # also collapse
```

Text ranges count UTF-16 code units. Without selector flags these act on the
focused element:

```bash
lim macos ax find-text "invoice" --ignore-case   # location, length and frame of each match
lim macos ax select-text 12 7
lim macos ax replace-text "receipt"
```

Menus, windows, and waiting:

```bash
lim macos ax menu                                # the frontmost app's menu bar, with shortcuts
lim macos ax menu File --list                    # --bundle-id <id> for another running app
lim macos ax menu File "Export as PDF..."        # presses it without opening the menus
lim macos ax window-frame 0,25,1280,775 --type Window
lim macos ax window-state fullScreen --type Window   # minimized, fullScreen or normal
lim macos ax wait-for --type Sheet --timeout 20  # --gone waits until nothing matches
```

Use `ax menu` for menu bar commands rather than clicking through menus. Use
`ax wait-for` instead of `sleep` after an action that opens a window or sheet;
it fails with `timeout` (default 10 s, max 60 s).
An element missing from the tree (some custom-drawn views) still needs
`lim macos tap` at coordinates from a screenshot.

## Apps and logs

```bash
lim macos list-apps                              # bundle IDs, names, PIDs of running apps
lim macos launch-app com.apple.TextEdit          # bundle ID, name or .app path
lim macos launch-app com.example.app --env API_URL=https://staging.example.com --arg -v --mode RelaunchIfRunning
lim macos terminate-app com.example.app          # SIGTERM, then SIGKILL after 5s
lim macos app-log com.example.app --tail 200
lim macos app-log com.example.app --follow
```

`launch-app` on a running app only brings it to the front and ignores
`--arg`/`--env`; pass `--mode RelaunchIfRunning` to apply them. `app-log`
prints the app's unified-log messages and, only for apps started with
`launch-app`, its stdout and stderr. Find a bundle ID with `list-apps`.

```bash
lim macos perf                                   # latest CPU, memory, threads per app
lim macos perf --app com.example.app --since 2m
lim macos perf --follow
```

`perf` reads samples the VM keeps for ten minutes (one per app per second), so
it answers at once. CPU counts one busy core as 100%.

## Privacy permissions

An app that needs Accessibility, Screen Recording or another permission from
Privacy & Security in System Settings can get it without clicking through
System Settings:

```bash
lim macos grant com.example.App accessibility screen-recording
lim macos grant Terminal full-disk-access
lim macos grant /usr/local/bin/agent all
lim macos revoke com.example.App screen-recording
```

Name the app by bundle ID, app name, `.app` path, or the absolute path of an
executable. Permissions are `accessibility`, `screen-recording`,
`input-monitoring`, `post-events`, `full-disk-access`, `developer-tools` and
`remote-desktop`, or `all`. All the permissions in one command change together,
and the output names the bundle ID or path macOS recorded. Camera, microphone
and other permissions macOS keeps per user aren't covered: answer their prompts
on the screen with `lim macos tap` or `ax tap`. Grant before the app asks, so
no prompt appears; an app that already checked may need a relaunch
(`launch-app --mode RelaunchIfRunning`). Needs `lim` 0.72.1 or later.

## iOS simulators in the VM

An iOS simulator booted in the VM, with `xcrun simctl`, Xcode or
Simulator.app, can be driven with `lim ios` commands, as an iOS instance is:

```bash
lim macos run -- xcrun simctl boot "iPhone 17 Pro"
lim macos simulators                             # UDID, name, runtime, booting or booted
lim macos simulators use "iPhone 17 Pro"         # name or UDID; lim ios commands now target it
lim ios screenshot simulator.png
lim ios list-apps
```

A simulator is listed as booted once it can stream and take commands, which
can be tens of seconds after `simctl boot` returns; `use` refuses one still
booting.
Commands reach it through the macOS instance, so they stop working when the
simulator shuts down or the instance stops. Use **limrun-ios-simulator** for
the `lim ios` commands themselves.

## Record and capture

```bash
lim macos record start                 # prints a recording ID
lim macos record stop -o demo.mp4      # stops the latest active recording
lim macos record start run-1 --quality 8 --no-audio
lim macos speaker start
lim macos speaker stop -o speaker.wav  # 48 kHz mono WAV
```

Screen recordings include the speaker as audio unless `--no-audio`. Up to
eight screen and eight speaker recordings can run at once. `record stop
--presigned-url <url>` also uploads the MP4 there. Attach recordings, not
screenshots, when showing anything that moves.

Persisted captures outlive the instance (default `72h`, set `--persist-ttl`):

```bash
lim macos create --record --events --app-logs com.example.app --perf --persist-ttl 24h
lim macos record start --persist
lim macos recordings     # also: events, app-logs, perf-captures
```

With `--json`, each listed capture has a short-lived download URL.

## Networking

```bash
lim macos forward 3000              # localhost:3000 -> port 3000 in the VM
lim macos forward 8080:3000
lim macos tunnel --selector localhost:8000 --selector "*.corp.example" --detach
lim macos tunnel status
lim macos tunnel stop
lim macos ca add ./proxy-ca.pem
```

- `forward` reaches a server inside the VM. The server must listen on
  `127.0.0.1`, `::1` or all interfaces. It backgrounds and prints a PID; TCP only.
- `tunnel` lets code in the VM reach services on this machine: `localhost:port`
  and `IPv4:port` selectors keep their addresses in the VM, domain selectors are
  dialed from here. HTTP(S) is inspected by default (`--no-inspect` relays
  untouched; `--har <path>` saves traffic). The first inspected tunnel shows a
  trust dialog on the screen for a few seconds. Start the tunnel before the app
  connects; earlier connections keep their route.
- `ca add` trusts a PEM CA system-wide; macOS's confirmation dialog is answered
  automatically and shows briefly.

## Keep the disk between instances

```bash
lim macos create --snapshot-key my-mac                     # restore my-mac if saved, save on exit
lim macos create --snapshot-key mac/feature --snapshot-restore-keys "mac/feature,mac/main"
lim macos create --snapshot-key my-mac --snapshot-exclude-paths "~/**/node_modules,~/MyApp/.env"
lim macos create --snapshot-key my-mac --snapshot-encryption-key "$KEY"   # or LIM_SNAPSHOT_ENCRYPTION_KEY
lim macos delete --wait-snapshot                           # wait until the save publishes
lim macos snapshot list --prefix mac/
lim macos snapshot get my-mac
lim macos snapshot delete my-mac
```

A snapshot keeps every file the VM changed (home directory, installed apps and
tools). Restore keys are tried in order, exact name first, then the newest name
with that prefix; a snapshot from another macOS build is skipped. If nothing
restores, the instance starts clean and `create` prints why. The CLI grants
the instance the asset permissions it needs. `--snapshot-exclude-paths` leaves
files or folders out of the save (absolute or home-relative; `*`, `?`, `[...]`
within a segment, `**` for any depth; case-insensitive); a restore leaves those
paths as the new instance has them. `--snapshot-encryption-key` is a base64 key
of 32 bytes, such as `openssl rand -base64 32`; Limrun keeps no copy, so the
same key must come with every restore of that snapshot, and a lost key makes it
unreadable. A restore without the key or with another one fails (`key_missing`,
`key_mismatch`), and the instance then skips its save, so the encrypted
snapshot stays as it was. Encryption needs `lim` 0.79.0 or later.

## List, get, and delete

```bash
lim macos list                       # ready instances only
lim macos list --all                 # every state
lim macos list --label-selector env=dev
lim macos get [ID]                   # details and console URL
lim macos delete [ID]
```

Deleting discards the instance's disk unless it has a snapshot key, so delete
only when the user is done, and confirm first if they may have unsaved work on
the desktop.

## Install and run your Mac app

To install a Mac app you already have, a `.app` folder or a tar.gz or zip of
one:

```bash
lim macos install ./build/Hello.app                     # uploads it to asset storage first
lim macos install https://example.com/Hello.app.zip --md5 <digest>
lim macos install --asset-name preview/my-app/pr-12-macos --launch-mode ForegroundIfRunning
```

The app goes into the guest's `~/Applications` and prints its bundle ID. It
stays closed unless you pass `--launch-mode ForegroundIfRunning` or
`RelaunchIfRunning`, so you can open it with `launch-app --env` or `--arg`
instead. A local upload has no expiry unless you pass `--asset-ttl 24h`.
`lim xcode build --sdk macosx --upload <name>` publishes an asset this takes.
Needs `lim` 0.67.0 or later.

To build and run the user's app from source, attach the macOS instance to an
Xcode sandbox. Every successful `lim xcode build --sdk macosx` then installs
the app in the instance's `~/Applications` and launches it, sending only the
files that changed:

```bash
lim xcode create                            # if there is no Xcode sandbox yet
lim xcode attach-macos [macos-instance-id]  # defaults to the last one created here
lim xcode build . --sdk macosx
```

The build workflow, its options, and its limits are covered by
**`limrun-xcode`** ("Run a Mac app on a macOS instance").

## SDKs

TypeScript (`@limrun/api` 0.80.0+) uses `client.macosInstances` with `create`,
`list`, `get`, `update`, and `delete`, and `createClient({ instance })` for a
guest client:

```ts
import Limrun from '@limrun/api';

const client = new Limrun(); // Reads LIM_API_KEY.
const mac = await client.macosInstances.create({ wait: true, spec: { inactivityTimeout: '30m' } });
const guest = await client.macosInstances.createClient({ instance: mac });
const { exitCode } = await guest.run('sw_vers');
await guest.tap({ x: 640, y: 360 });
await guest.typeText('hello');
const shot = await guest.screenshot(); // JPEG Buffer
guest.disconnect();
await client.macosInstances.delete(mac.metadata.id);
```

The guest client also has `sync`, `pushFile`, `pull`, `listFiles`,
`deleteFile`, `listApps`, `installApp(url, { md5, launchMode })`,
`installAppByName(assetName, options)` (the instance's role needs read on
the asset), `setPermissions([{ permission, app,
allowed }])` (camelCase names such as `screenRecording`; `allowed: false`
revokes; `@limrun/api` 0.87.0 or later), `enableSsh`, `startPortForward`, `pressKey`,
`scroll`, `drag`, `launchApp`, `terminateApp`, `appLogTail`, `streamAppLog`,
`streamPerformance`, `startRecording`/`stopRecording`,
`startSpeakerRecording`/`stopSpeakerRecording`, `startTunnel`,
`addCaCertificate`, `listSimulators` and `simulatorConnection(udid)` (a
simulator's `apiUrl` and `token`, for `Ios.createInstanceClient`), and
`restoreSnapshot({ key, restoreKeys, excludePaths, encryptionKey, onProgress })`
(the instance's role then needs `asset:name/<key>*:read` and create, upload
and update on `asset:name/<key>`).

Element methods match the CLI: `elementTree`, `focusedElement`, `tapElement`,
`setElementValue`, `incrementElement`, `decrementElement`, and `ax*` methods
such as `axPress`, `axAction`, `axCustom`, `axFocus`, `axSelect`,
`axSelectText`, `axReplaceText`, `axFindText`, `axSetFrame`,
`axSetWindowState`, `axSelectMenuItem`, `axListMenuItems` and
`axWaitForElement`. They need a newer `@limrun/api` than 0.80.0; update to
the latest:

```ts
await guest.tapElement({ type: 'Button', AXLabel: 'Save' });
await guest.axSelectMenuItem(['File', 'Export as PDF…']);
await guest.axWaitForElement({ type: 'Sheet' }, { gone: true, timeoutMs: 20_000 });
```

Go (v0.15.0+) uses `client.MacosInstances` with `New`, `List`, `Get`,
`Update`, `Delete`, and `CreateClient(instance)`, which returns a
`macos.Client` with the same calls in Go style (`Run`, `Sync`, `PushFile`,
`Pull`, `Tap`, `TypeText`, `Screenshot`, `LaunchApp`, `InstallApp`,
`InstallAppByName` (v0.16.0+), `SetPermissions` (v0.20.0+), `RestoreSnapshot`,
`ElementTree`, `TapElement`, `AXAction`, `AXSelectMenuItem`, and so on; the
element methods need the latest release), except speaker recording and listing apps. Call `Close()` when done. Python has no macOS client; use the CLI.

## Show the desktop in a web app

To embed the desktop in the user's own React app, render `RemoteControl` from
`@limrun/ui` with the instance's WebSocket URL and stream token:

```tsx
import { RemoteControl } from '@limrun/ui';

<RemoteControl url={mac.status.endpointWebSocketUrl!} token={mac.status.streamToken!} />;
```

`@limrun/ui` 0.22.0+ draws the stream in a MacBook Pro frame with a 3D view;
`showFrame={false}` shows the screen alone. `speakerMuted={false}` plays the
VM's sound. `status.streamToken` opens the stream with input, so the browser
can see and control the desktop, but it can't reach the instance API or change
the instance record. `status.token` is the control token: keep it on the
user's backend and don't send it to the browser.
