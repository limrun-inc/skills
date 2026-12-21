---
name: limrun-ios-simulator
description: "Drive an app on a Limrun cloud iOS simulator: launch, tap, type, read the accessibility tree, screenshot, record video, read app logs and syslog, check CPU and memory, reach local servers or a private tunnel, route traffic through a proxy and trust its CA, block domains, mock the camera, set the clipboard and user defaults, post notifications, grant permissions without prompts, wipe the keychain, save simulator state, rotate, and run timed action chains. Use after any build when the user wants to see, test, or interact with their app on a simulator, or says 'launch on simulator', 'show me a screenshot', 'tap', 'run the UI test', 'record a video', 'read the logs', 'how much memory does it use', 'reach my local server from the simulator', 'route traffic through my proxy', 'mock the camera', 'grant camera access', 'simulate Face ID', 'change the language', or 'rotate to landscape'. To build the app first, use limrun-bazel (Bazel workspaces) or limrun-xcode (xcodebuild projects)."
user-invocable: true
effort: high
---

# Limrun iOS Simulator

Interact with an app running on a Limrun cloud iOS simulator, from any
environment (Linux, Windows, macOS, VM, container). This skill is build-agnostic:
it assumes the app was already built and installed by a build skill
(`limrun-bazel` for Bazel, `limrun-xcode` for xcodebuild). Keep build
concerns in those skills; this one is about driving the running simulator.

Never use local Xcode, local simulators, or local macOS tools.

To disconnect the simulator from its build sandbox and stop automatic installation, run
`lim xcode detach-simulator --id <xcode-instance-id>`. Both instances,
installed apps, and retained builds remain available. Repeated detach requests succeed.


## Auth and CLI

Install if needed: `npm install --global lim`. Auth is `lim login` or
`LIM_API_KEY` (it may already be set in the user's environment even when `.env` and the shell do not show it; check before asking for it). The CLI is the source of truth:
the commands in this skill are verified, but if a flag errors or you need one
not shown here, check `lim ios <subcommand> --help` instead of guessing.

Element commands live under `lim ios ax`: `tree`, `focused`, `tap`,
`set-value`, `increment`, `decrement`, `action`, `custom-action`,
`scroll-page` and `wait-for`. If `lim ios ax` is unknown, run `npm install --global lim@latest`.
The old names `element-tree`, `focused-element`, `tap-element` and `set-text`
still work.

## Automation output

Use `--json` on commands that advertise it. Finite commands emit one JSON value;
streams and watch modes emit newline-delimited JSON. Diagnostics go to stderr.
Check the process exit status even when stdout contains JSON. Preserve response
field names and types, and tolerate additional fields. See the
[CLI JSON contract](https://github.com/limrun-inc/typescript-sdk/blob/main/packages/cli/JSON_OUTPUT.md).
Device action results include `ok`, the resolved `instanceId`, and action details,
such as `x`/`y` for taps and app identifiers for launch/terminate. Text entry
reports `textLength` without echoing input. Optional selectors and display
overrides appear when supplied.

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

## More procedures

Read the matching file when the task needs it:

- [Network and traffic](references/network.md): Reach local or private services, proxy or block traffic, and trust a CA certificate.
- [Device state](references/device-state.md): App container files, camera, clipboard, user defaults, Darwin notifications, privacy permissions, keychain, keeping state between simulators, orientation and hardware keys.
- [Debugging](references/debugging.md): App performance, call stack samples, memory reports, and LLDB.
- [iPhone Duo](references/iphone-duo.md): Fold an iPhone Duo and check layouts on its screens.

## Choose the device model and iOS version

`lim ios create` takes `--model iphone|iphone-se|iphone-17e|iphone-16-pro-max|iphone-duo|ipad|ipad-pro-13|watch`
(default `iphone`, an iPhone 16 Pro) and `--os-version 17|18|26|27`. For smaller
screens, `iphone-se` is an iPhone SE (3rd generation) and `iphone-17e` an
iPhone 17e. For iOS 27 App Store screenshots, use `iphone-16-pro-max` for
6.9 inches or `ipad-pro-13` for 13 inches. Both run only iOS 27. The default
iPhone runs all four versions, as an iPhone 15 Pro on 17; iPad runs 26 and 27; iPhone SE,
iPhone 17e and iPhone Duo run 27; Apple Watch runs 26. The default is 26, or 27
on the models that run only 27.

```bash
lim ios create --model ipad --os-version 27
```

## Installing an app bundle

You can either use Limrun remote Bazel or Xcode services to build the app bundle and have
it installed to the simulator automatically or you can sync a pre-built local `.ipa`
file or `.app` folder to the simulator. The main requirement is that it must be
built for simulator.

### Build and install

Prefer attaching the simulator to its build sandbox for repeated builds. After
the first transfer, rebuilds skip unchanged files and send binary patches when
smaller. Small rebuilds can be much faster than uploading the full app to Asset
Storage and downloading it to the simulator each time.

A build skill usually attaches the simulator for you (`lim xcode rbe --ios`, or
`lim xcode build .` then attach). Check what's already there:

```bash
lim xcode get      # is a simulator attached to the current build target?
lim ios list       # all running iOS instances
```

If none is attached, create one. It installs the last build immediately, so you
don't need to rebuild:

```bash
lim ios create --attach
```

Share the Console URL from create output as a Markdown link, such as
`[Live simulator](<console-url>)`, and mention that it requires sign-in.
Creation opens the Console URL by default. Use `--no-open` when you have no
browser to show the user. With `--json`, creation returns `consoleUrl` without
opening a browser. Signed stream URLs are omitted, but `status.token` and
`status.streamToken` are not, so keep the JSON out of logs and messages.

Signed links open the shared device workspace without login. Full instance tokens
show Inspect, Connect, and the logs, events, and network inspector. Stream-only
tokens show the screen and input controls without those tools. Stop and app
selection require the authenticated console.

### Install app from local

Create a new simulator:

```bash
lim ios create
```

Share the Console URL as `[Live simulator](<console-url>)` and mention that
it requires sign-in.

You can then run the following command to upload a bundle from local:

```bash
lim ios sync <path to .ipa file or .app folder>
```

You can run the same command every time you need to install a new version of the
bundle. It will patch with the difference and reload it in the simulator.

Run `lim ios install ./MyApp.app.zip --json` for the final result on stdout.
Local installs show progress automatically in an interactive terminal.
In scripts, CI or JSON mode, add `--progress` to follow updates on stderr.
`--quiet` suppresses progress. At 100%, storage has accepted the upload.
Wait for exit code 0 before launching the app.

### Install by asset name

Run `lim ios install --asset-name releases/app.zip`. The CLI adds missing
read permission for the named asset to the simulator role and keeps existing
permissions. Catalog assets under `appstore/` require an explicit `asset:*:read`
grant. Use a local archive or a trusted download URL if that grant is too broad.

## Targeting the right instance

Most `lim ios` commands default to the last created instance and resolve the
"current" one from the **git repo / worktree** of your cwd. So even when a
simulator is attached and `lim xcode get` shows it, a `lim ios` command can still
report `No instance ID provided and no recent ios instance found`, because your
cwd isn't the git worktree where the instance was created (or isn't a git repo at
all). This bites most often right after `lim xcode rbe --ios` in a fresh project.

The reliable recipe when that happens:

```bash
lim xcode get                          # shows the attached simulator's ID
lim ios ax tree --id <that-id>         # pass --id to EVERY lim ios command
```

`lim xcode get` is the dependable source for the attached simulator's ID
(`lim ios list` also works). Once you have it, pass `--id <ios-instance-id>` to
all `lim ios` calls for the rest of the session (screenshot, tap, type,
ax tree, record). Alternatively, `git init` the project so the workspace
resolves on its own. When controlling multiple instances, always pass `--id`.

## Accessing HTTP servers inside the simulator

To connect a local tool to an HTTP server running inside the simulator, use
`lim ios forward <local-port>:<remote-port>` and keep it running. The tool connects to `http://127.0.0.1:<local-port>`; the CLI handles
Limrun authentication. See [port forwarding](https://docs.limrun.com/ios/run-simulator#access-a-server-inside-the-simulator)
for server requirements and examples.

## Launching the app

The build skills reinstall and relaunch the app after every successful build,
so you usually don't need to launch it yourself. When the app is closed (a
fresh attach to an old build, or after a terminate), launch it by bundle ID:

```bash
lim ios launch-app <bundle-id>                            # foregrounds it if already running
lim ios launch-app <bundle-id> --mode RelaunchIfRunning   # restart for a clean state
lim ios launch-app <bundle-id> --env API_URL=https://api.example.com --env FEATURE_FLAG=1
lim ios terminate-app <bundle-id>                         # stop it, e.g. to reset app state
```

If you don't know the bundle ID, run `lim ios list-apps`.
The PID column identifies apps running at query time. `lim ios list-apps --json`
and TypeScript `listApps()` include `pid` only for running apps, including
background apps. A PID does not indicate that the app is responsive.

`--env KEY=VALUE` is repeatable and restarts the app so the variables take effect.
An explicit `--mode ForegroundIfRunning` with variables is rejected. Use `KEY=`
for an empty value; the last occurrence of a key wins. Managed Detox launches
can combine `--runtime detox` with `--env`.

`launch-app` streams the app's logs and returns when the app exits or the
command is interrupted. Pass `--detach` to launch and return immediately.
When the app ends, `launch-app` prints the exit reason (`crash`, `exit`, or
`terminated`). After a crash it adds the exception and signal, the crash
message (for example a Swift `Fatal error` line or an uncaught exception's
reason), and the crashed thread's frames with the app's own function names.
That report is the way to see why an app died; frames carry no file and line,
which need the build's dSYM (`atos -l <load address>` with the address from
the report's `Binary Images` lines).

A React Native or Expo red error screen is not an exit: the app process keeps
running, so nothing is reported. In the TypeScript SDK, `launchApp`'s
`onExit(logs, info)` gets the same report, and
`monitorApp(bundleId, { onExit })` reports every exit of an app you did not
launch, for example one opened with `lim ios open-url` or relaunched by a test
runner, until `stop()`. `watchApp`, which reports only the next exit, is
deprecated.

While the app runs, `launch-app` also prints each main-thread hang: a hang
starts once the main thread hasn't answered for 1 second, and each report
gives its age, the thread's state and CPU time, and the top of its stack.
`running` with CPU time close to the age means the app kept its main thread
busy; `waiting` with little CPU time means it waited, and the top frame shows
on what. The hang's end gives its length. Hangs explain an app that freezes
or automation calls that stall, since reading the screen waits for the main
thread. In the TypeScript SDK, `launchApp`'s `onHang` gets the same reports,
and `monitorApp(bundleId, { onHang })` reports every hang of the app, across
relaunches, until `stop()`.

## App logs

App logs cover an installed app however it was opened, including a tap or
`lim ios open-url`, so there is no need to relaunch it to read them. Log
commands print recent lines and exit. Pass `--follow` only to keep streaming
until interrupted.

```bash
lim ios launch-app <bundle-id> --detach   # launch and return, no log stream
lim ios app-log <bundle-id>               # last 100 lines, then exit
lim ios app-log <bundle-id> --tail 100    # last N lines
lim ios app-log <bundle-id> --follow      # stream until interrupted
lim ios syslog                            # up to 100 captured syslog lines, then exit
lim ios syslog --follow                   # stream simulator syslog
```

If an app dies at launch and its logs show nothing, launch it with
`lim ios launch-app <bundle-id>`. When the app ends before its code runs, for
example because dyld cannot load one of its frameworks, that launch prints
dyld's reason. An app opened by a tap or `lim ios open-url` cannot report it.

Syslog snapshots read the buffer filled by the current or an earlier syslog
stream. An empty buffer returns no lines. Snapshot reads need a runtime with
`syslogTail` support.

## Testing changes

When simulator interaction is part of the task, test new or changed
functionality with the interaction commands after each build. Focus on what
changed, plus a quick smoke test of core flows. Start by reading the element
tree to see what's on screen before acting:

```bash
lim ios ax tree
```

## Interacting with the app

Tap and scroll in the app’s interface orientation. Use coordinates from the
element tree directly, including when the app requests landscape orientation.

Prefer tapping by accessibility id, then by label, then coordinates as a last
resort:

```bash
lim ios ax tap --ax-unique-id startButton
lim ios ax tap --ax-label "Save"
lim ios tap 201 450
```

`ax tap` taps with a real synthesized touch. Elements the accessibility
tree can see are scrolled into view automatically. A selector that matches
nothing in the tree fails in about a second; iOS creates list rows lazily, so
a below-the-fold row often isn't in the tree at all. For those, pass
`--scroll-search`: the CLI pages the screen (a few pages down, then up)
retrying the tap until the row materializes, which can take ~10s. Pass
`--activate ax` to use an accessibility press instead of a touch (no
scrolling, works on elements without a usable frame).

**Toolbar / nav-bar items usually can't be tapped by id.** SwiftUI collapses
toolbar children into a single nav-bar group, and those items report
`AXUniqueId: null` even when you set `.accessibilityIdentifier(...)` (regular
content `Button`s do expose it). So `ax tap --ax-unique-id` finds nothing
for a nav-bar button. Set an `.accessibilityLabel` / `.accessibilityIdentifier`
anyway for documentation, but to actually tap it, read its `AXFrame` from the
element tree and tap the center by coordinate:

```bash
lim ios ax tree --id <id> | grep -i -A6 -B2 moon        # find the item's AXFrame
lim ios tap <x> <y> --id <id>                           # tap the frame's center
```

For text input, focus a field first (tap it), then type:

```bash
lim ios type "hello world"     # real key events; errors if no field is focused
lim ios type "hi" --no-require-focus  # skip the focus check: for fields focused by coordinate taps when the accessibility focus scan is unreliable
lim ios press-key backspace
lim ios press-key @            # shifted symbols work directly
```

`type` presses real keys, so text delegates fire and the field's own keyboard
behavior applies (a default text field autocapitalizes the first letter, for
example). To set a value verbatim with no keyboard behavior, use `ax set-value`.
It may not fire SwiftUI or React Native state updates (see Gotchas), so prefer
`type` for fields that drive other UI:

```bash
lim ios ax set-value "P@ssw0rd!" --focused              # into the focused field
lim ios ax set-value "hello" --ax-unique-id emailField  # by selector
```

For scrolling and drags:

```bash
lim ios scroll down --amount 300                       # from the screen center
lim ios scroll down --amount 300 --coordinate 200,400  # from a specific point
lim ios swipe --from 200,600 --to 200,200              # explicit drag; --duration 800 for a slower, precise one
```

Accessibility actions act on an element by the same selector flags, without a
touch:

```bash
lim ios ax action cancel --ax-label "Edit Profile"     # escape: dismisses a sheet or modal, or goes back
lim ios ax action scrollToVisible --ax-label "Terms"   # also press, increment, decrement
lim ios ax increment --type Slider                     # also decrement
lim ios ax tap --ax-unique-id qty-Increment            # a SwiftUI Stepper is two buttons: <id>-Increment and <id>-Decrement
lim ios ax custom-action Delete --ax-label "Invoice 42"
lim ios ax scroll-page down --type Table               # one page: up, down, left or right
lim ios ax wait-for --ax-label "Saved" --timeout 20    # --gone waits until nothing matches
```

`custom-action` takes a name from the element's `custom_actions` in the tree,
such as a list row's swipe actions (`Delete`, `Archive`), so no swipe is
needed. An action the element doesn't support fails with `action_failed`;
`wait-for` fails with `timeout` (default 10 s, max 60 s). Use `wait-for`
instead of `sleep` after a tap that loads or navigates.

After every interaction, re-run `ax tree` to confirm the UI transitioned.
No sleep is needed between a tap and `ax tree`; the tap blocks until done.

```bash
lim ios ax tree
```

Chain multiple actions with precise timing via `perform`:

```bash
lim ios perform --action type=tap,x=100,y=200 --action "type=typeText,text=Hello World"
lim ios perform --action type=wait,durationMs=1000 --action type=pressKey,key=enter
lim ios perform --file ./actions.yaml
```

Run `lim ios perform --help` for the full action grammar.

## Screenshots and video

Screenshot takes a **positional path** (not `-o`):

```bash
lim ios screenshot screenshot.png
lim ios screenshot screenshot.png --id <ios-instance-id>
lim ios screenshot app-store.png --format png --size full --id <ios-instance-id>
```

Use `--format png --size full` for a full-resolution PNG without alpha, including screenshots intended for store uploads. Combine it with `--display inner` or `--display outer` on Duo. The SDK equivalent is `client.screenshot({ format: 'png', size: 'full' })`; it returns base64 PNG data and pixel dimensions. `--format` accepts `jpeg` or `png` and defaults to `jpeg`. `--size` accepts `scaled` or `full` and defaults to `scaled`. Choose them independently. `scaled` uses point dimensions; `full` preserves native pixel resolution. Tap coordinates remain in points, so use `tapWithScreenSize` for coordinates measured in a native screenshot.


Use the element tree for functional assertions (element existence, labels, state
changes) and screenshots only for visual properties. For anything involving
motion (animations, gameplay, streaming UI), prefer video:

```bash
lim ios record start                       # non-blocking
lim ios record stop -o /tmp/recording.mp4
```

For UI changes, include a demo video in the pull request so the user can see it.

## Preview URL for humans

Upload the `.ipa` file directly or targz archive of the `.app` folder
to Limrun Asset Storage and return a preview URL for the user to open it and
test the app manually in the browser.

Here is how to upload it:
```bash
export ASSET_NAME=myapp.tar.gz # can be any name
lim asset push ${ASSET_NAME}

echo "https://console.limrun.com/stream?asset=${ASSET_NAME}&platform=ios"
```

Once the command finishes, give the following URL to the user. It opens
Playground at `/stream` with the app and launch settings filled in and automatically selects
the organization that owns the linked apps. The user can edit the configuration
and click Start. The console checks app availability before creating the simulator, then installs and launches the apps in order. The stream stays visible during
installation, with the same Inspect, Connect, Stop, and inspector controls as
other Playground devices. Existing `/preview` links redirect to `/stream` with their settings preserved.

Keep the tab open until setup finishes. If installation, launch, or opening the URL
fails, Resume setup retries the unfinished step on the same device and skips apps
that already completed. After refreshing, the same tab offers Resume setup using
its saved progress. Closing the tab can discard that progress. Stop cancels the
remaining steps and terminates the device. Direct Playground launches behave the same way.

If the link restores a saved simulator snapshot, keep the tab open during restoration.
Refreshing before restoration completes requires stopping the device and reopening
the link. Once restoration finishes, app setup can resume without restoring again.

```
https://console.limrun.com/stream?asset=${ASSET_NAME}&platform=ios
```

The optional `model` parameter preselects `iphone`, `iphone-duo`, `ipad`, or
`watch`. For example, append `&model=iphone-duo` to preselect iPhone Duo.

For nonsecret iOS app configuration, append repeatable URL-encoded `env=KEY=VALUE`
parameters, for example `&env=FEATURE_FLAG%3D1&env=API_URL%3Dhttps%3A%2F%2Fapi.example.com`.
Use `URLSearchParams.append("env", "KEY=VALUE")` when constructing links. The app
receives these variables on its first launch. Values are visible in the link
and browser history.

Add `openUrl` to open a URL or app deep link after launch, for example
`&openUrl=myapp%3A%2F%2Fcheckout`. Use `URLSearchParams.set("openUrl", url)` to
encode the full URL and its query string. This works with or without `env`;
the stream stays visible while the app installs, launches, and opens the URL.
An `Installing <asset name>` overlay shows installation progress and disappears
when the preview is ready.


## Cleanup

When the work is completed, you can delete the iOS simulator.

```bash
lim ios delete
```

## Gotchas

- **Instance resolution can miss in a non-git dir.** See "Targeting the right
  instance" above; pass `--id` when in doubt.
- **`ax tree` can be large.** Pipe through `grep` / `jq` to extract what you
  need rather than dumping the whole tree into context.
- **`ax set-value` may not drive SwiftUI (or React Native) state.** The new
  value shows in `ax tree`, but bound UI doesn't update (a total doesn't
  change). Use `type` for text and `ax increment` / `ax decrement` for sliders.
- **The simulator's region may not match yours.** Numbers and currency follow
  the simulator's locale, so a total can read `US$ 33,80` instead of
  `$33.80`. Compare the digits, not the formatting.
- **Toolbar / nav-bar items aren't tappable by id.** See "Interacting with the
  app" above: read the `AXFrame` from `ax tree` and tap by coordinate.
- **Bundle ID discovery.** If you don't know the bundle ID, run
  `lim ios list-apps` after a successful install.
- **Build errors are the build skill's job.** If the app isn't installing, the
  failure is upstream; go back to `limrun-bazel` / `limrun-xcode`.

## Use a stored credential

Bind a secret by name to a single app launch. Use `set` to reuse the binding
on this instance and `--unset` to remove it.

```bash
lim ios launch-app com.example.app --env-from-secret API_TOKEN=testing/api-token
lim ios set env-from-secret API_TOKEN=testing/api-token
lim ios set env-from-secret --unset API_TOKEN
```

The workload needs read permission on the secret. The CLI delegates it when
authorized. With CLI 0.78.2 or later, create a new secret from a file with
`lim secret create testing/api-token --file ./token`. If the name already
exists, the CLI leaves its value unchanged. Avoid printing the environment.

## Persisted session captures

Captures can be persisted to Limrun storage so they survive instance
termination (default 3-day TTL, `--persist-ttl` up to 30 days). Start them at
create time, or persist an ad-hoc recording with `record start --persist`:

```bash
lim ios create --record --app-logs com.example.app --events --persist-ttl 24h
lim ios record start --persist --persist-ttl 24h
```

`--record` persists the full session video, `--app-logs <bundleId>` a
timestamped JSONL log of that app, and `--events` a JSONL log of coalesced
user actions (taps, drags, commands). Captures run until stopped or the
instance terminates. List them any time, even after termination; `--json`
includes a short-lived `downloadUrl` per entry:

```bash
lim ios recordings --id <instance-ID> --json
lim ios app-logs --id <instance-ID> --json
lim ios events --id <instance-ID> --json
```
