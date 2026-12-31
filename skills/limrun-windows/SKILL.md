---
name: limrun-windows
description: "Create and drive Limrun Windows instances (full Windows virtual machines in the cloud) with `lim windows` or the SDKs: run PowerShell commands, sync folders and push or pull files, open SSH, forward ports into the VM, install apps from installers, app folders or uploaded assets, list, launch and stop apps, screenshot, record, click, type and scroll on the desktop, read the UI Automation element tree and act on elements, windows and menu bar items by selector, trust a CA, keep the disk between instances with snapshots, and show or embed the desktop in a browser. Use when the user wants a cloud Windows machine, a Windows VM or desktop, to run something on Windows, or to test a Windows app's UI."
user-invocable: true
---

# Limrun Windows instances

A Windows instance is a full Windows virtual machine in the cloud, logged on
as the user `limrun`. Its ID looks like `windows_<region>_<id>`. You can run
commands and apps in it and drive its desktop, and the user can see and
control the desktop in a browser.

Never use the local machine for this; work on the instance. Move files with
`lim windows sync`, `push-file` and `pull` ("Files" below).

## Auth and CLI

Install if needed: `npm install --global lim`. These commands need `lim`
0.84.0 or later; run `npm install --global lim@latest` if a `lim windows`
subcommand is unknown. Auth is `lim login` or `LIM_API_KEY` (it may already be
set in the user's environment even when `.env` and the shell do not show it;
check before asking for it). If a flag errors or you need one not shown here,
check `lim windows <subcommand> --help` instead of guessing.

Commands that act on one instance default to the last Windows instance created
in the current workspace. `get` and `delete` take the ID as an argument; the
others take `--id <ID>`.

Windows is enabled per organization. When `create` answers that Windows is not
enabled, tell the user; there is no workaround.

## Label the instances you create

The console's [Usage](https://console.limrun.com/usage) page splits usage by label, so labels
show the user what each instance was for. Follow the project's own labels when it has them.
Otherwise choose labels that fit the task, and keep one key for one meaning:

```bash
lim windows create --label repo=notes-app --label purpose=installer-test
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

## Create

```bash
lim windows create --inactivity-timeout 30m
```

Create waits until the instance is ready, then prints the instance ID, the
console URL (`<console>/stream/<id>`), and the region. Share the console URL
with the user as a Markdown link, such as `[Windows desktop](<console-url>)`;
that page shows the desktop and lets them control it.

Timeouts default to the organization's Windows defaults, and the default
inactivity timeout is only a few minutes. For any session longer than that,
pass `--inactivity-timeout` (and `--hard-timeout` if the default hard limit is
too short). Both take durations like `10m` or `3h`. Other flags:
`--jurisdiction us|eu`, `--name team/preview`, `--display-name`, repeatable
`--label key=value`, repeatable `--permission` for the instance's role,
`--enable-identity-token` (see [Reach the user's cloud](#reach-the-users-cloud)), the snapshot flags (see
[Keep the disk](#keep-the-disk-between-instances)), `--reuse-if-exists` (returns a running instance with the
same `--name` or labels instead of creating one), and `--json` for the instance record plus `consoleUrl`
(the region is `spec.region`).

```bash
WIN_ID=$(lim windows create --inactivity-timeout 30m --json | jq -r .metadata.id)
```

## Choose a proxy at creation

Use `lim windows create --proxy managed` for a residential exit when the
organization has access. Add `--proxy-country DE` only for a managed exit
when the user requests Germany. Omit the country for a nearby exit.
A saved proxy named `managed` takes precedence. In that case use
`--residential-proxy` for Limrun's exit.

For the user's provider, choose a name from `lim proxy list` and pass
`--proxy NAME`. The saved domains determine which sites use the proxy.

Managed and saved `--all-traffic` proxies carry TCP to public IPv4
addresses. DNS still leaves from Limrun. Other UDP and IPv6 are unavailable.

The proxy choice stays fixed for the instance. For per-instance sessions,
use `{instance}` in the session part of the username secret if the provider
supports it. If create returns `ProxyFailed`, read `error.message` in
`--json` output or run `lim windows get ID` if you have an ID. Check the
saved credentials and whether the provider allows `CONNECT limrun.com:443`.
Never print secret values or silently retry without the requested proxy.

## Run commands

```bash
lim windows run -- Get-ComputerInfo
lim windows run -- 'Get-Process | Sort-Object CPU -Descending | Select-Object -First 5'
lim windows run --cwd 'C:\work\app' --env APP_ENV=staging -- dotnet build
lim windows run --timeout 7200 -- '.\long-job.ps1'
lim windows run -- 'cmd /c dir /b'
```

Each command line runs in PowerShell as `limrun` with administrator rights.
Output streams back, Ctrl-C ends the remote command, and the remote exit code
becomes the exit code: PowerShell exits with the code of the last native
command it ran. The words after `--` are joined into one command line, so
quote a command that has its own quotes, pipes or `;` as one argument. Run
`cmd` commands through `cmd /c`. `--cwd` is absolute or relative to the
profile folder (`C:\Users\limrun`); the default timeout is 3600 seconds (max
21600). `exec` is an alias.

For an interactive PowerShell over SSH:

```bash
lim windows ssh 2222        # backgrounds a forward, prints its PID and the ssh command
```

Connect with the ssh command it prints, such as `ssh -p 2222 limrun@localhost`;
it adds `-i <key>` when the key is not one ssh tries by default. It uses the
first of `~/.ssh/id_ed25519.pub`, `id_ecdsa.pub`, `id_rsa.pub`
(or creates a key in `~/.lim/ssh`) unless you pass `--public-key`. Stop the
forward with `kill <pid>`; `--no-detach` keeps it in the foreground.

## Reach the user's cloud

To reach the user's AWS, Google Cloud or Azure without a stored key, create the
instance with `--enable-identity-token` (it can't be added later), then
point the cloud SDK at its token. The instance fills in the quoted reference:

```bash
lim windows setenv AWS_ROLE_ARN=arn:aws:iam::ACCOUNT_ID:role/ROLE_NAME AWS_WEB_IDENTITY_TOKEN_FILE='$LIMRUN_IDENTITY_TOKEN_FILE'
```

Setup: [Identity tokens](https://docs.limrun.com/access/identity-tokens).

## Files

```bash
lim windows sync ./MyApp                                   # -> ~\MyApp; later syncs send only changes
lim windows sync ./MyApp --watch                           # keep syncing each change
lim windows sync ./MyApp --destination 'C:\work\MyApp'
lim windows run --cwd MyApp -- dotnet build
lim windows push-file ./config.json 'Desktop\config.json'
lim windows ls 'C:\work'
lim windows pull 'C:\work\MyApp\bin' .                    # folders unpack locally, here as ./bin
lim windows delete-file 'Desktop\config.json'
```

Guest paths are absolute, such as `C:\work\app`, or relative to the profile
folder, as `~\app` or `app`. Keep Windows paths in single quotes: an unquoted
backslash disappears in bash and zsh. The guest refuses a path that starts
with `\` or `/`, or names a drive without a folder such as `D:app`. `sync`
honors the folder's `.gitignore` files and removes guest files the local
folder no longer has, but leaves files created in the guest folder (build
output) alone. Use `sync` for folders and `push-file` for single files. Files
made in the guest exist only there: `pull` what the user needs before deleting
the instance.

## Drive the desktop

Coordinates are pixels of `lim windows screenshot`, from the top-left corner.
Take a screenshot first, and again after each action to check the result.

```bash
lim windows screenshot screen.jpg
lim windows tap 640 360              # --right for a context menu
lim windows type "hello"             # US layout, into the focused field
lim windows press-key s --modifier control
lim windows press-key r --modifier meta   # the Windows key
lim windows scroll down --amount 600 --coordinate 640,400
lim windows drag --from 200,300 --to 600,300 --duration 500   # alias: swipe
lim windows record start             # prints the recording ID
lim windows record stop -o run.mp4   # stops the latest recording and downloads it
lim windows record start --persist   # also kept in Limrun storage, after the instance ends too
lim windows recordings               # persisted recordings with download URLs
```

`press-key` takes a letter or digit, `enter`, `tab`, `space`, `backspace`,
`forwarddelete`, `escape`, arrow keys, `home`, `end`, `pageup`, `pagedown`,
`f1`-`f12`, with repeatable `--modifier shift|control|alt|meta`. `meta` is the
Windows key, except with C, V, X, A or Z, where it sends Control. A newline in
the typed text presses Enter. Keyboard focus may stay where it was when an app
opens, so click the text field or run `lim windows ax focus` before `type`,
and check with `lim windows ax focused`. To find things by name instead of by
pixel, use the element tree ("Act on elements" below).

To type a password or token stored as a Limrun secret:

```bash
lim windows type -- "$(lim secret read app/password)"
```

Keep the quotes and the `--`. Never echo the value or type it into a shell in
the guest.

## Act on elements

`lim windows ax` reads the windows in front through Windows UI Automation and
acts on their elements by selector. Prefer it over coordinates: it doesn't
depend on layout, and most actions don't move the mouse.

```bash
lim windows ax tree --json > tree.json          # --visible-only for a smaller tree
lim windows ax focused                          # where typed text goes; --json wraps it as {element, instanceId}
lim windows ax tap --control-type Button --name "Save"   # scrolls into view, clicks; --activate ax: no mouse
lim windows ax set-value "user@example.com" --automation-id emailField   # no key events
lim windows ax set-value "notes" --focused
lim windows ax set-value 75 --control-type Slider   # a number for a slider or spinner
lim windows ax increment --control-type Slider      # also decrement
```

The tree holds menus and dialogs above the window in front, the window in
front and the windows that own it, then minimized app windows. Elevated
windows are in it too. Elements carry UI Automation's own property names, as
Inspect.exe shows them: `ControlType` (such as `Button`, `Edit`, `Document`,
`ListItem`, `MenuItem`, `Window`), `Name` (a window's Name is its title),
`AutomationId` (when the app sets one; not always unique), `ClassName`,
`Value` (a text field's text, left out for a password field), `RangeValue`,
`ToggleState` (`On`, `Off`, `Indeterminate`), `ExpandCollapseState`,
`WindowVisualState` (`Normal`, `Maximized`, `Minimized`), `IsEnabled`,
`HasKeyboardFocus`, `IsSelected` and `ProcessId`, plus Limrun's `actions`,
`children` and a `frame` in screenshot pixels. Selector flags are
`--automation-id`, `--name`, `--name-contains`, `--control-type` (ignoring
case), `--class-name` and `--value`, which matches the text or a `RangeValue`
as text, such as `50`. Every flag given must match, and exactly one element
must match; otherwise the command fails with `element_not_found` or
`ambiguous_selector`. `ax wait-for` alone accepts several matches and prints
the first. A window's Name includes the app's name and may leave out a file's
extension, such as `notes - Notepad` for `notes.txt`, so select windows with
`--control-type Window --name-contains`. Copy values from the tree; the tree
can be large, so search it with `jq` or `grep`.

`actions` lists what an element supports. Run them with `ax action` (`press`,
`increment`, `decrement`, `raise`, `showMenu`, `scrollToVisible`); only
`showMenu` moves the mouse, with a right click at the element's center:

```bash
lim windows ax action press --control-type Button --name "OK"
lim windows ax action showMenu --control-type ListItem --name-contains "Invoice"
lim windows ax focus --automation-id emailField
lim windows ax select --control-type TabItem --name "Details"    # --deselect clears it
lim windows ax expand --control-type TreeItem --name "Documents" # also collapse
```

Text ranges count UTF-16 code units. Text fields and documents take these even
when their `actions` lists only `setValue`. Without selector flags they act on
the focused element; password fields refuse `find-text` and `replace-text`:

```bash
lim windows ax find-text "invoice" --ignore-case   # location, length and frame of each match
lim windows ax select-text 12 7
lim windows ax replace-text "receipt"
```

Menus, windows, and waiting:

```bash
lim windows ax menu                                  # the menu bar of the window in front
lim windows ax menu File --list                      # --app <name> for another running app
lim windows ax menu Format "Word Wrap"               # opens each menu and presses the item
lim windows ax window-frame 0,0,1280,760 --control-type Window --name-contains Notepad
lim windows ax window-state maximized --control-type Window --name-contains Notepad   # minimized, maximized or normal
lim windows ax wait-for --control-type Window --name "Save As" --timeout 20  # --gone waits until nothing matches
```

Use `ax menu` for menu bar commands rather than clicking through menus.
Windows builds a submenu only while it is open, so listing menus opens each
one briefly on the screen. In a file dialog, such as Save As, type the full path into the file name box:
the dialog may start in another folder. Apps with a ribbon or a command bar (Office, many
newer apps) have no menu bar; use their buttons in the tree. Use `ax wait-for`
instead of `sleep` after an action that opens a window or dialog; it fails
with `timeout` (default 10 s, max 60 s). `window-frame` needs a window that
is not maximized. While a UAC prompt or the lock screen holds the screen, the
ax commands fail with `unavailable`. An element missing from the tree (some
custom-drawn views) still needs `lim windows tap` at coordinates from a
screenshot.

## Apps

```bash
lim windows list-apps                                # IDs and names of launchable apps, PIDs of running ones
lim windows launch-app notepad                       # name, list-apps ID, executable path or AppUserModelID
lim windows launch-app 'C:\Tools\app.exe' --arg --verbose --env API_URL=https://staging.example.com --mode RelaunchIfRunning
lim windows terminate-app notepad                    # closes windows, kills what is left after 5 s
lim windows install ./dist/MyApp --launch-mode ForegroundIfRunning   # an app's folder
lim windows install ./MyAppSetup.msi
lim windows install --asset-name builds/my-app
lim windows install https://example.com/app.msi
lim windows run -- 'winget install --id Git.Git -e --accept-source-agreements --accept-package-agreements'
```

`launch-app` on a running app only brings it to the front and ignores
`--arg`/`--env`; pass `--mode RelaunchIfRunning` to apply them. `install`
takes an `.msi` or `.exe` installer, a portable `.exe`, or an app's folder or a
zip or tar.gz of it, as a local path, an asset name or a URL; local files are
uploaded as assets first. The instance runs an installer with administrator
rights: an `.msi`, or an NSIS, Inno Setup, WiX Burn or Squirrel `.exe`,
silently; an InstallShield, Advanced Installer or 7-Zip `.exe`, or one named
like setup or install, as is, so use one that installs without a prompt. Any
other `.exe` is a portable app. It unpacks an app's folder, or copies a
portable `.exe`, into `%LOCALAPPDATA%\Programs` and adds it to the Start menu,
replacing a copy an earlier install put there. An electron-builder portable app
is an installer in disguise and hangs, so pass its unpacked folder or a zip of
it instead. `install` prints the ID of the app it added.
`winget` also works from `run`.

## Networking

```bash
lim windows forward 3000              # localhost:3000 -> port 3000 in the VM
lim windows forward 8080:3000
lim windows ca add ./proxy-ca.pem
```

`forward` reaches a server inside the VM. The server must listen on
`127.0.0.1`, `::1` or all interfaces. It backgrounds and prints a PID; TCP
only. `ca add` trusts a PEM CA machine-wide.

## Keep the disk between instances

```bash
lim windows create --snapshot-key my-pc                    # restore my-pc if saved, save on exit
lim windows create --snapshot-key pc/feature --snapshot-restore-keys "pc/feature,pc/main"
lim windows create --snapshot-key my-pc --snapshot-exclude-paths '~\**\node_modules,C:\work\app\.env'
lim windows create --snapshot-key my-pc --snapshot-encryption-key "$KEY"   # or LIM_SNAPSHOT_ENCRYPTION_KEY
lim windows delete --wait-snapshot                         # wait until the save publishes
lim windows snapshot list --prefix pc/
lim windows snapshot get my-pc
lim windows snapshot delete my-pc
```

A snapshot keeps what the VM changed: installed apps and tools, services,
scheduled tasks, machine certificates, environment variables, and the user's
files and settings. Store apps aren't kept. Restore keys are tried in order,
exact name first, then the newest name with that prefix; a snapshot saved on
another Windows build or image lineage is skipped. If nothing restores, the
instance starts clean and `create` prints why. The restore ends with the user
signed out and back in, which the desktop stream doesn't show. The CLI grants
the instance the asset permissions it needs.

`--snapshot-exclude-paths` leaves files or folders out of the save: absolute
on `C:` or relative to the user's profile with `~`; `*`, `?`, `[...]` within a
segment, `**` for any depth; case-insensitive. `--snapshot-encryption-key` is a
base64 key of 32 bytes, such as `openssl rand -base64 32`; Limrun keeps no copy,
so the same key must come with every restore of that snapshot, and a lost key
makes it unreadable. A restore without the key or with another one fails
(`key_missing`, `key_mismatch`), and the instance then skips its save, so the
encrypted snapshot stays as it was.

Snapshots need `lim` 0.79.0 or later.

## List, get, and delete

```bash
lim windows list                       # ready instances only
lim windows list --all                 # every state
lim windows list --label-selector env=dev
lim windows get [ID]                   # details and console URL
lim windows delete [ID]
```

Deleting discards the instance's disk unless it has a snapshot key, so delete
only when the user is done, and confirm first if they may have unsaved work on
the desktop.

## SDKs

TypeScript (`@limrun/api` 0.94.0+) uses `client.windowsInstances` with
`create`, `list`, `get`, `update`, and `delete`, and
`createClient({ instance })` for a guest client:

```ts
import Limrun from '@limrun/api';

const client = new Limrun(); // Reads LIM_API_KEY.
const win = await client.windowsInstances.create({ wait: true, spec: { inactivityTimeout: '30m' } });
const guest = await client.windowsInstances.createClient({ instance: win });
const { exitCode } = await guest.run('Get-ComputerInfo -Property OsName');
await guest.launchApp('notepad');
await guest.axWaitForElement({ ControlType: 'Window', NameContains: 'Notepad' });
await guest.setElementValue('hello', { ControlType: 'Document' });
await guest.axSelectMenuItem(['Format', 'Word Wrap']);
const shot = await guest.screenshot(); // JPEG Buffer
guest.disconnect();
await client.windowsInstances.delete(win.metadata.id);
```

The guest client also has `exec` (a buffered command, in PowerShell or
`cmd`), `sync`, `pushFile`, `pull`, `listFiles`, `deleteFile`, `enableSsh`,
`startPortForward`, `tap`, `typeText`, `pressKey`, `scroll`, `drag`,
`listApps`, `terminateApp`, `installApp` (a URL or `{ assetName }`) and
`installAppByName`, `startRecording` and `stopRecording` (0.100.0+), with
`persist` on `startRecording` and `client.windowsInstances.listRecordings(id)`
(0.102.0+),
`addCaCertificate`, and the element
methods `elementTree`, `focusedElement`, `tapElement`, `incrementElement`,
`decrementElement`, and `ax*` methods such as `axPress`, `axAction`,
`axFocus`, `axSelect`, `axSelectText`, `axReplaceText`, `axFindText`,
`axSetFrame`, `axSetWindowState`, `axListMenuItems` and `axWaitForElement`.
They take a `WindowsSelector` with the CLI's selector keys in UI Automation's
spelling: `AutomationId`, `Name`, `NameContains`, `ControlType`, `ClassName`
and `Value`.

`restoreSnapshot({ key, restoreKeys, excludePaths, encryptionKey, onProgress })`
(`@limrun/api` 0.97.0+) restores a snapshot once the instance is ready and sets
the key it saves under when deleted. Unlike the CLI, the SDK doesn't grant
the role: create the instance with `asset:name/<key>*:read` and
`asset:name/<key>:create`, `upload` and `update` in `spec.role.permissions`.

Go (v0.25.0+) uses `client.WindowsInstances` with `New`, `List`, `Get`,
`Update`, `Delete`, and `CreateClient(instance)`, which returns a
`windows.Client` with the same calls in Go style (`Run`, `Sync`, `PushFile`,
`Pull`, `Tap`, `TypeText`, `Screenshot`, `LaunchApp`, `ElementTree`,
`TapElement`, `AXAction`, `AXSelectMenuItem`, and so on), whose element
methods take a `windows.Selector` with the same keys, and
`RestoreSnapshot(ctx, windows.RestoreSnapshotOptions{...})` (v0.27.0+) for
snapshots, and `InstallAppByName`, `StartRecording` and `StopRecording`
(v0.31.0+), with `RecordingOptions.Persist` and
`client.WindowsInstances.ListRecordings` (v0.33.0+). Call `Close()` when done. Python has no Windows client; use the CLI.

## Show the desktop in a web app

To embed the desktop in the user's own React app, render `RemoteControl` from
`@limrun/ui` 0.23.0+ with the instance's WebSocket URL and stream token:

```tsx
import { RemoteControl } from '@limrun/ui';

<RemoteControl url={win.status.endpointWebSocketUrl!} token={win.status.streamToken!} />;
```

`status.streamToken` opens the stream with input, so the browser can see and
control the desktop, but it can't reach the instance API or change the
instance record. `status.token` is the control token: keep it on the user's
backend and don't send it to the browser.

## Not available on Windows yet

Sound in recordings and speaker recording, app logs, performance captures,
destination tunnels and egress headers, and audio input are macOS features
that Windows instances don't have yet. Say so when the user asks for one, and
offer screenshots or `lim windows run` output instead.
