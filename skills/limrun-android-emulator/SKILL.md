---
name: limrun-android-emulator
description: "Drive an app on a Limrun cloud Android emulator: install an APK, launch and terminate apps with crash reports, tap, type, read the UI tree, screenshot, record video, inject microphone audio, shape bandwidth, read app logs, check CPU and memory, estimate battery use, run shell commands, transfer files, tunnel and inspect the app's network traffic with HAR capture, reach a private network, route traffic through a proxy and trust its CA, block domains, and use adb over the CLI's tunnel. Use after a build (from limrun-gradle or any builder) when the user wants to see, test, or interact with their app on an emulator, or says 'show me a screenshot', 'tap', 'run it on the emulator', 'check logcat', 'how much CPU or memory does my app use', 'how much battery does my app drain', 'record a video', 'inspect network traffic', 'route all traffic through my proxy', 'block this site', or 'reach my local server from the emulator'. To build the APK or AAB first, use limrun-gradle."
user-invocable: true
effort: high
---

# Limrun Android Emulator

Interact with an app running on a Limrun cloud Android emulator, from any
environment (Linux, Windows, macOS, VM, container). This skill is
build-agnostic: it assumes the APK was already built, usually by
**limrun-gradle**. Keep build concerns in that skill; this one is about
driving the running emulator.

Never use a local emulator, a local Android SDK, or Android Studio.

To disconnect the emulator from its build sandbox and stop automatic installation, run
`lim gradle detach-emulator --id <gradle-instance-id>`. Both instances,
installed apps, and retained builds remain available. Repeated detach requests succeed.


## Auth and CLI

Install if needed: `npm install --global lim`. Auth is `lim login` or
`LIM_API_KEY` (it may already be set in the user's environment even when `.env` and the shell do not show it; check before asking for it). The CLI is the source of truth:
the commands in this skill are verified, but if a flag errors or you need one
not shown here, check `lim android <subcommand> --help` instead of guessing.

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

`lim android create --json` returns the instance resource even with the default
background ADB tunnel. Use `--no-connect` to skip the tunnel, not to fix JSON.
Read the instance ID from `.metadata.id`.

## Label the instances you create

The console's [Usage](https://console.limrun.com/usage) page splits usage by label, so labels
show the user what each instance was for. Follow the project's own labels when it has them.
Otherwise choose labels that fit the task, and keep one key for one meaning:

```bash
lim android create --label repo=shop-app --label purpose=checkout-test
```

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

- [Network and traffic](references/network.md): Shape bandwidth, tunnel app traffic, reach private services, proxy or block traffic, and trust a CA certificate.
- [Device tools](references/device.md): App performance and janky frames, memory reports and heap dumps, battery estimate, full logcat and interactive adb, and simulating the microphone.

## Choose a proxy at creation

Use `lim android create --proxy managed` for a residential exit when the
organization has access. Add `--proxy-country DE` only for a managed exit
when the user requests Germany. Omit the country for a nearby exit.
A saved proxy named `managed` takes precedence. In that case use
`--residential-proxy` for Limrun's exit.

For the user's provider, choose a name from `lim proxy list` and pass
`--proxy NAME`. The saved domains determine which sites use the proxy.
Choose either a proxy or a private tunnel for an instance.

Managed and saved `--all-traffic` proxies carry TCP to public IPv4
addresses. DNS still leaves from Limrun. Other UDP and IPv6 are unavailable.

The proxy choice stays fixed for the instance. For per-instance sessions,
use `{instance}` in the session part of the username secret if the provider
supports it. If create returns `ProxyFailed`, read `error.message` in
`--json` output or run `lim android get ID` if you have an ID. Check the
saved credentials and whether the provider allows `CONNECT limrun.com:443`.
Never print secret values or silently retry without the requested proxy.

## Installing an app

You can build with Limrun's remote Gradle service and have the APK installed
on a fresh emulator automatically, or install a pre-built local APK or a URL.
`lim android create` starts an ADB tunnel by default. Pass `--no-connect`
unless you need adb right away. Pass `--no-open` to skip opening the Console URL.

### Build and install

For APKs built with **limrun-gradle**, prefer attaching the emulator to the
Gradle sandbox. After the first transfer, rebuilds reuse the previous APK and
send a binary patch when smaller. Small rebuilds can be much faster than uploading
the full APK to Asset Storage and downloading it to the emulator each time.

Build once, create an emulator if needed, then attach it. Attachment installs the
latest retained APK, and later successful APK builds install automatically:

```bash
lim gradle build .
lim android create --no-open --no-connect --label purpose=<task>
lim gradle attach-emulator <android-instance-id> --id <gradle-instance-id>
```

Reuse an existing emulator when one is already running. Use Asset Storage when
you need a reusable APK for other instances.

Create blocks until the instance is ready to drive; no boot wait is needed.
Share the Console URL from create output as `[Live emulator](<console-url>)`
and mention that it requires sign-in. Creation opens the Console URL by
default. Pass `--no-open` when you have no browser to show the user. With
`--json`, creation returns `consoleUrl` without opening a browser. Signed
stream URLs are omitted.

Signed links open the shared device workspace without login. Full instance tokens
show Inspect, Connect, and the logs, events, and network inspector. Stream-only
tokens show the screen and input controls without those tools. Stop and app
selection require the authenticated console.

Useful create flags: `--reuse-if-exists` (reuse a running instance with the
same labels), `--rm` (delete when the CLI exits), `--jurisdiction us|eu|as`
(where the instance runs; don't use `--region`, it is deprecated),
`--inactivity-timeout` / `--hard-timeout`, `--display-name`, and `--label k=v`
(find labeled instances later with `lim android list --label-selector k=v`).

### Install app from local

Create a new emulator, then install a local file or a URL:

```bash
lim android create --no-open --no-connect --label purpose=<task>
lim android install ./app-debug.apk
lim android install --asset-name releases/app.apk
lim android install https://example.com/app.apk
```

Run `lim android install ./app-debug.apk --json` for the final result on stdout.
Local installs show progress automatically in an interactive terminal.
In scripts, CI or JSON mode, add `--progress` to follow updates on stderr.
`--quiet` suppresses progress. At 100%, storage has accepted the upload.
Wait for exit code 0 before launching the app.

A local path is uploaded to Limrun Asset Storage first; a URL is fetched by
the instance itself, which is much faster for large APKs than uploading from
your machine. Local uploads and `--asset-name` install by name after the CLI
adds a missing asset read grant to the instance role. Existing grants are
preserved; the caller must be allowed to delegate the updated role.
`install` waits for the instance to report the installation result. Newly installed apps land in the
app drawer, not the home screen, so don't look for their icon; just launch
the app with `lim android launch-app <package> --detach` (without `--detach`
it blocks watching the app until it exits), or confirm with
`lim android adb-shell -- sh -c "pm list packages | grep <name>"`.

Every time you need to install a new version of the APK, sync it instead of
reinstalling:

```bash
lim android sync ./app-debug.apk
```

It sends only a delta against the APK already on the instance, then
reinstalls. `--watch` keeps re-syncing on file changes, and
`--launch-mode ForegroundIfRunning|RelaunchIfRunning` controls what happens to
the running app after each install.

## Targeting the right instance

Most `lim android` commands default to the last created instance and resolve
the "current" one from the **git repo / worktree** of your cwd. In a different
directory (or outside any git repo) a command can report that no recent
instance was found even though one is running. The reliable recipe:

```bash
lim android list                          # shows all instances and their IDs
lim android element-tree --id <that-id>   # pass --id to EVERY lim android command
```

Once you have the ID (format `android_<region>_<ulid>`), pass
`--id <android-instance-id>` to all `lim android` calls for the rest of the
session. Alternatively, `git init` the project so the workspace resolves on
its own. When controlling multiple instances, always pass `--id`.

## Launching the app

Launch and stop installed apps by package name:

```bash
lim android launch-app com.example.app --detach                  # launch and return
lim android launch-app com.example.app                           # launch and watch until it exits
lim android launch-app com.example.app --mode RelaunchIfRunning  # restart for a clean state
lim android terminate-app com.example.app                        # stop it, e.g. to reset app state
```

Without `--detach`, `launch-app` blocks watching the app: when it crashes,
ANRs, or is stopped, the command prints the exit reason, crash details with
the stack trace, and a recent app log tail, then returns. That report is the
way to see why an app died without adb. While the app runs, `lim` 0.88.0 or later
also prints each time the main thread hangs for 1 second or more, with its stack
and CPU time. Read the stack for the app's own frames: they name the line that
blocks, or the lock the thread waits for. CPU close to the hang's length means
the app kept its main thread busy, near zero means it waited. In TypeScript,
`launchApp` and `monitorApp` take `onHang`. For logs while the app is running,
use `lim android app-log` (below). There is no `list-apps`; discover package
names with `lim android adb-shell -- pm list packages`, or take the
application ID from the build.

## App logs

One app's logs need no tunnel:

```bash
lim android app-log com.example.app --tail 100   # recent lines (app must be running)
lim android app-log com.example.app --follow     # stream live lines until Ctrl+C; don't stream into context
```

## Shell and files

One-shot shell commands and file transfer need no tunnel either:

```bash
lim android adb-shell -- pm list packages -3                     # like adb shell; args go after --
lim android adb-shell -- sh -c "dumpsys battery | grep level"    # pipes need an explicit shell
lim android push-file ./fixture.json /sdcard/Download/fixture.json
lim android pull-file /sdcard/Download/out.json ./out.json
```

They run with the same permissions the adb shell user has, and `adb-shell`
exits with the command's exit code.

## Testing changes

When emulator interaction is part of the task, test new or changed
functionality with the interaction commands after each install or sync. Focus
on what changed, plus a quick smoke test of core flows. Start by reading the
element tree to see what's on screen before acting:

```bash
lim android element-tree
```

The output is the raw UIAutomator XML hierarchy on a single line, so a plain
grep echoes the whole document. Split it into one node per line first, then
grep for the `text`, `resource-id`, `content-desc`, or `bounds` you need
rather than dumping the whole tree into context:

```bash
lim android element-tree | sed 's/></>\n</g' | grep -i "save"
```

## Interacting with the app

Prefer tapping by resource id, then by visible text or content description,
then coordinates as a last resort:

```bash
lim android tap-element --resource-id com.example.app:id/startButton
lim android tap-element --text "Save"
lim android tap-element --content-desc "Open menu"
lim android tap 360 800
```

Selector values match **exactly**, not by substring: `--text "Save"` does not
match a "Save draft" button. Copy the value verbatim from `element-tree`. A
selector that matches nothing fails in a couple of seconds with
`No element found for selector`. Other selectors: `--class-name`,
`--package-name`, `--index`, `--clickable`, `--enabled`, `--focused`, and
`--bounds-contains-x/y`; combine them to narrow a match. On web pages in the
browser, resource ids are the page's own DOM ids (like `searchIcon`) and are
often empty; select by `--text` plus `--class-name` there, or fall back to
coordinates from the node's `bounds`. To inspect matches without tapping, use
`find-element` with the same selectors:

```bash
lim android find-element --text "Save"   # table of matches with bounds
```

For text input, target the field directly; no prior focus tap is needed.
`type` takes the same selectors as `tap-element` (`--class-name
android.widget.EditText --focused` works for a field with no resource id):

```bash
lim android type "hello world" --resource-id com.example.app:id/searchBox
lim android type "hello" --x 360 --y 400   # by coordinate
lim android press-key enter
lim android press-key backspace            # --modifier shift/control/alt/command to combine
```

For scrolling and navigation:

```bash
lim android scroll down --amount 600
lim android scroll up --amount 300
lim android press-key back
lim android press-key home
lim android open-url "https://example.com"   # opens in the default browser; also fires deep links
```

After every interaction, re-run `element-tree` to confirm the UI transitioned.
No sleep is needed between a tap and `element-tree`; the tap blocks until
done. A page load after `open-url` is asynchronous though: re-run
`element-tree` until the node you expect appears. A present but childless
`android.webkit.WebView` means the page is still loading, not a broken tree.

```bash
lim android element-tree
```

### When the element tree is empty

Some React Native and Expo apps expose no accessibility nodes at all, which
leaves `element-tree`, `tap-element`, and `find-element` blind (system dialogs
still expose nodes). Fall back to driving by pixels: take a screenshot, read
the coordinates of the target, and use `tap x y` / `type --x --y`. Screenshot
pixels map 1:1 to tap coordinates, so a button centered at (360, 1322) in the
image is tapped with `lim android tap 360 1322`. Re-screenshot after each
action to confirm the result.

## Screenshots and video

Screenshot takes a **positional path** (not `-o`):

```bash
lim android screenshot screenshot.png
lim android screenshot screenshot.png --id <android-instance-id>
```

Use the element tree for functional assertions (element existence, text, state
changes) and screenshots only for visual properties. For anything involving
motion (animations, gameplay, streaming UI), prefer video:

```bash
lim android record start                     # non-blocking
lim android record stop -o /tmp/recording.mp4
```

`record stop` accepts `--quality 5-10`. Recorded frames are half the
screenshot resolution, so read tap coordinates from screenshots, never from
video frames. For UI changes, include a demo video in the pull request so the
user can see it.

## Preview URL for humans

Upload the APK to Limrun Asset Storage and return a preview URL for the user
to open and test the app manually in the browser:

```bash
export ASSET_NAME=myapp.apk   # can be any name
lim asset push ./app-debug.apk -n ${ASSET_NAME}

echo "https://console.limrun.com/stream?asset=${ASSET_NAME}&platform=android"
```

Opening the link in the Limrun console provisions an emulator and starts
streaming while the console installs the APK. An `Installing <asset name>`
overlay stays visible during installation. Add `openUrl` to open a URL or app deep link after launch, for
example `&openUrl=myapp%3A%2F%2Fcheckout`. Use
`URLSearchParams.set("openUrl", url)` to encode the full URL and its query string.
The stream stays visible while the app installs, launches, and opens the URL.
The overlay disappears when the preview is ready.

## Cleanup

When the work is completed, you can delete the emulator. `delete` takes a
**positional** ID (`--id` is not a valid flag here, unlike other commands):

```bash
lim android delete <android-instance-id>
```

## Gotchas

- **Ship one ABI, not a mix.** Emulators are x86_64 hosts that report
  `x86_64,arm64-v8a` and run arm64 native libraries through translation. An
  APK with only `arm64-v8a` libs installs and runs; x86_64 libs run natively
  and fastest. An APK that mixes ABIs, some vendor SDK libs arm64-only and the
  rest x86_64, installs as x86_64 and then crashes with `UnsatisfiedLinkError`
  when the arm64-only code first loads. `armeabi-v7a`-only APKs are rejected
  with `INSTALL_FAILED_NO_MATCHING_ABIS`, and apps that exec their own bundled
  ARM command-line binaries are not supported under translation.
- **Selectors match exactly.** `tap-element --text` and `find-element --text`
  need the full, exact string from `element-tree`; substrings match nothing.
- **Verify the installed app.** Use `find-element` or `pm list packages` to
  confirm the package name before launching. Prefer `install <URL>` or `create --install-asset` over raw
  `adb install`: a big APK over `adb install` streams with zero progress
  output and looks hung for minutes, and killing it mid-stream corrupts the
  install.
- **The ADB tunnel is session-bound.** It dies with the shell that started it
  while the instance keeps running; reconnect with `lim android connect` and
  re-read the port, it changes every time.
- **Failed create pipes can still leak an instance.** If a `create` invocation
  errors client-side (broken pipe, JSON parse), check `lim android list`; the
  instance may exist anyway and should be deleted.
- **Empty element tree usually means a React Native app**, not a broken
  instance. See "When the element tree is empty" above.
- **`element-tree` can be large.** Pipe through `grep` to extract what you
  need rather than dumping the whole tree into context.
- **Instance resolution can miss in a non-git dir.** See "Targeting the right
  instance" above; pass `--id` when in doubt.
- **Build errors are the build skill's job.** If the APK isn't building, the
  failure is upstream; go back to **limrun-gradle**.

## Use a stored credential

Bind a secret by name to a single shell command. Use `set` to reuse the binding
on this instance and `--unset` to remove it.

```bash
lim android adb-shell --env-from-secret API_TOKEN=testing/api-token -- sh -c 'test -n "$API_TOKEN"'
lim android set env-from-secret API_TOKEN=testing/api-token
lim android set env-from-secret --unset API_TOKEN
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
lim android create --record --app-logs com.example.app --events --persist-ttl 24h
lim android record start --persist --persist-ttl 24h
```

`--record` persists the full session video, `--app-logs <packageName>` a
timestamped JSONL logcat capture of that app, and `--events` a JSONL log of
coalesced user actions (taps, drags, commands). Captures run until stopped or
the instance terminates. List them any time, even after termination; `--json`
includes a short-lived `downloadUrl` per entry:

```bash
lim android recordings --id <instance-ID> --json
lim android app-logs --id <instance-ID> --json
lim android events --id <instance-ID> --json
```
