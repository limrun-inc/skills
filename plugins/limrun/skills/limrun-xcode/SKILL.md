---
name: limrun-xcode
description: "Build an iOS / Apple app on remote Xcode with `lim xcode build` instead of local xcodebuild, run project commands with `lim xcode run`, or run its XCTest suites with `lim xcode test`, from any environment (Linux, Windows, macOS, VM, container). Use for non-Bazel projects (an `.xcodeproj` / `.xcworkspace`, an XcodeGen `project.yml` with a gitignored project, React Native / Expo native build) when the user wants to build, compile, run code generation or Make targets, test, inspect build logs, reload, produce a preview build, reach private Git servers or package mirrors through a private tunnel, or ship a signed device IPA, or to build a Mac app and run it on a Limrun macOS instance. To run, tap, screenshot, or otherwise interact with the result on a simulator, use limrun-ios-simulator. For Bazel workspaces, use limrun-bazel."
user-invocable: true
effort: high
---

# Remote Xcode build

Build Apple projects on Limrun's remote Xcode, from any environment (Linux,
Windows, macOS, VM, container). `lim xcode build` syncs your sources to a remote
Xcode instance, builds there, and (when a simulator is attached) installs and
relaunches the app. This workflow builds on the remote instance; local Xcode, local simulators,
and local build tools are not part of it. A finished run has the app running
and verified on a Limrun simulator.

For driving the app once it's running (tap, type, element tree, screenshot,
record), use the **`limrun-ios-simulator`** skill. For Bazel workspaces, use
**`limrun-bazel`** instead of this skill.

## Auth and CLI

Install if needed: `npm install --global lim`. Auth is `lim login` or
`LIM_API_KEY` (it may already be set in the user's environment even when `.env` and the shell do not show it; check before asking for it). The CLI is the source of truth:
the commands in this skill are verified, but if a flag errors or you need one
not shown here, check `--help` instead of guessing:

```bash
lim xcode --help
lim xcode build --help
lim xcode run --help
```

## Automation output

Use `--json` on commands that advertise it. Non-streaming commands emit one JSON value;
streams and watch modes emit newline-delimited JSON. Diagnostics go to stderr.
Check the process exit status even when stdout contains JSON. Preserve response
field names and types, and tolerate additional fields. See the
[CLI JSON contract](https://github.com/limrun-inc/typescript-sdk/blob/main/packages/cli/JSON_OUTPUT.md).

`lim xcode build --json` streams NDJSON: `{type:"stdout",line}` and
`{type:"stderr",line}` events, then one `{type:"result",instanceId,...}`
event carrying the SDK execution result. Select `.type == "result"` to read
`exitCode`, `status`, and optional `timedOut`/`incomplete` fields. A timeout can
leave remote work running. CLI diagnostics stay on stderr. Detached builds
still return one acknowledgement object.
`run`, `tools`, and mise `use` include captured `stdout` and `stderr`.

## Label the instances you create

The console's [Usage](https://console.limrun.com/usage) page splits usage by label, so labels
show the user what each instance was for. Follow the project's own labels when it has them.
Otherwise choose labels that fit the task, and keep one key for one meaning:

```bash
lim xcode create --label repo=shop-app --label issue=142
lim xcode build . --no-create
```

`build`, `sync` and `run` create an unlabeled sandbox when the workspace has none, and they have no
flag for instance labels. When there is no sandbox yet, run `lim xcode create` with labels
first (add `--ios` for `--ios` builds). Pass `--tunnel`, `--inactivity-timeout` and permission flags to that `create`. Then
pass `--no-create` to later commands, so they fail instead of starting an unlabeled sandbox. When a
sandbox already exists, keep using it.

## Report Limrun problems

When a `lim` command or Limrun tool fails, lacks what the task needs, or gets in
the way, offer to report it to Limrun. Send only after the user has seen the text
and said yes; if they can't answer, don't send. Describe the fault in your own
words, and leave out the user's messages, secrets and personal data. Then continue
the task. Skip it when the problem is in the user's own app or code.

```bash
lim agent-feedback "What you tried, any error, and what went wrong." \
  --task "Short name for the task" --kind broken --impact blocked
```

The MCP `submit-feedback` tool sends the same report. `--kind` is `missing`,
`broken`, `confusing` or `idea`. `--impact` is `blocked`, `worked_around` or
`friction`.

## More procedures

Read the matching file when the task needs it:

- [Signing and upload](references/signing-and-upload.md): Signed device builds (IPA) and uploads to App Store Connect.
- [Tests](references/tests.md): Run XCTest suites.
- [Project setup](references/project-setup.md): Disk snapshots, private dependency credentials, developer tool versions, downloading sandbox files and XcodeGen projects.

## Build

Use `lim xcode build . --clean` to recompile from a clean build folder on
a warm sandbox, for example to collect compiler warnings.

Instead of `xcodebuild`, build with:

```bash
lim xcode build .
```

This creates or reuses the remembered Xcode target, syncs the current directory,
and streams the build logs through stdout and stderr.

Use `--scheme` and `--workspace` if the project has multiple schemes or uses a
workspace file:

```bash
lim xcode build . --scheme MyApp --workspace MyApp.xcworkspace
```

Use `--configuration Debug` or `--configuration Release` for a specific Xcode
configuration. If omitted, Limrun uses limbuild's project-type default: `Debug`
for native Xcode builds, `Release` for React Native / Expo builds.

```bash
lim xcode build . --configuration Debug
```

For Expo SDK 57 and later, add `--expo-no-clean` to pass `--no-clean` to
prebuild and preserve the existing `ios/` directory. This flag does not force
prebuild to run; combine it with `--expo-force-prebuild` when needed.
Omitting the flag keeps the installed Expo CLI's default.

## Recover from a failed build

Read the final command's diagnostics and check its exit code. The CLI can
suggest fixes on stderr. A hint does not change the exit status or JSON output.
Use the flag that matches the error. For example, if the build can't find
a required file ignored by Git, pass `--include` with a pattern relative to
the sync root.

For a tool version mismatch, list available versions, then select the one
used by the project. To keep the choice for new sandboxes, pin it in
`mise.limrun.toml`.

```bash
lim xcode run -- mise ls-remote pnpm
lim xcode use pnpm@10.13.1
lim xcode tools install
```

Use `lim xcode build . --env APP_ENV=staging` for one build or
`lim xcode setenv APP_ENV=staging` to keep the setting on the same sandbox.

### Detached builds and logs

Use `--detach` to return once the build is accepted; a webhook is optional.
`logs` reads the latest build without an exec ID, including persisted logs after
instance deletion; add `--follow` to wait for completion.

```bash
lim xcode build . --detach
lim xcode logs
lim xcode logs --follow
```

### Pick the Xcode version

A sandbox builds with its node's default Xcode (27.1 today). The fleet carries
the released (GA) Xcodes it supports plus one beta while Apple seeds one: today
26.4, 27.0 and 27.1, all GA. Two selectors cover them:

- A bare major (`27`) binds the newest GA release of that major, never a beta,
  and follows Apple's point releases on its own. Use it for App Store builds.
- A major.minor (`27.1`) pins that exact version. This is how you pick a beta.

Set a preference once for the workspace; every later build, test, RBE session
and new sandbox follows it, and the flag overrides it for one command:

```bash
lim xcode version list      # Select is the value to type, Channel is ga or beta; * marks the one in use
lim xcode use xcode@27      # prefer the Xcode 27 GA for this workspace; switches the remembered sandbox now
lim xcode build .           # builds with 27
lim xcode version           # "27.1 (27A9275)" shows the sandbox's current Xcode
lim xcode version set 26.4  # pin 26.4 instead, for a project not ready for Xcode 27
lim xcode build . --xcode-version 26   # one-off override, not remembered
lim xcode version unset     # forget the preference; the sandbox goes back to the node default
```

Combine Xcode and mise selections with `lim xcode use xcode@27 node@24`.

For scripting, `lim xcode version list --quiet` prints one selector per line
(`26`, `27`, `27.1`) and `--json` returns `{ installed, bound, preferred }`
(`installed[].channel` is `ga` or `beta`). The table marks the Xcode in use
with `*`. `lim xcode version set` does not record a version the node lacks (the
error lists the available ones) but keeps it when the sandbox is merely busy.

When the sandbox is on another Xcode than the workspace prefers, the next
build says so and switches it first. Switching invalidates the build cache made
with the other version (the next build starts cold) and is refused while a build,
sync or `lim xcode rbe` stack is running. With persistent disk snapshots
(`--snapshot-key`), use a separate key per Xcode lane, for example `myapp-27` and
`myapp-27.1`: archives are stored per key and a restore under a different Xcode
is wiped.

A major.minor pin lasts until the fleet retires that version; then
`lim xcode build` fails with the daemon's message and a hint to run
`lim xcode version set 27` or `lim xcode version unset`. When a beta becomes GA
it replaces the beta under the same major.minor selector (one cold build); the
bare major follows the newest released Xcode of its major, so it moves to 27.1
as soon as 27.1 is GA on the node.

App Store uploads from a beta Xcode are rejected by Apple, so keep
`--upload-to-appstore` on a bare-major pin (`27`, not `27.1`). Gate on
`channel`, not `betaSeed`: Apple's 27.1 seed ships without a seed number.

`--dev-server-url` is only supported with `--configuration Debug` for React
Native / Expo builds. It's a post-install launch URL: limbuild validates it is a
parseable absolute URL, then opens it unchanged after installing on the attached
simulator. Framework-specific skills construct the correct URL.

```bash
lim xcode build . --configuration Debug --dev-server-url '<absolute-url>'
```

If the app launches without using the expected URL, open it explicitly to
separate build/install issues from URL routing:

```bash
lim ios open-url --id <ios-instance-id> '<absolute-url>'
```

## Private networks

When Swift packages, pods, or other dependencies are reachable only inside the
user's network or VPN, name a private tunnel. An organization admin creates it in
the console under Network, and `lim tunnel run` keeps its connector running on a
machine inside that network:

```bash
lim xcode build . --tunnel corp-network
```

`lim xcode create`, `build`, `test`, `sync`, and `run` accept `--tunnel`; it
cannot be combined with `--id`. The sandbox becomes ready once the tunnel
attaches, and `build`, `test`, `sync`, and `run` reuse the last sandbox only when
it names the same tunnel. Builds and commands reach the tunnel's hosts through an
HTTP proxy in `HTTP_PROXY` and `HTTPS_PROXY`, which Swift packages cloned with
git, CocoaPods, curl, npm, and git over HTTPS use. A proxy the build sets itself
through `--env` takes precedence. These never reach the tunnel:

- Swift package binary targets and registries, which download through URLSession.
- Git over SSH and other connections that ignore proxy settings.
- `localhost:<port>` selectors; use a domain selector for the service instead.
- The simulator that `--ios` attaches; create it with `lim ios create --tunnel`.

On Xcode 26 and earlier, add `-scmProvider system` to an `xcodebuild` started
with `lim xcode run` so it clones Swift packages with git.

## Run project commands

Use `lim xcode run [relative-cwd] -- <command>` when the repository needs a
remote macOS command before or outside `xcodebuild`. The CLI syncs the current
directory first. The working directory is relative to that synced root and
defaults to `.`:

```bash
lim xcode run -- make api
lim xcode run apps/api -- make generate
```

Pass environment variables before the delimiter. Use `--no-sync` only when the
same instance already has the source state you need:

```bash
lim xcode run --env API_ENV=development -- npm run generate
lim xcode run --no-sync -- make api
```

To give every later `run`, `build` and `test` the same variables, set them once
on the sandbox instead of repeating `--env`. A command's own `--env` entry for
the same name wins; values stay in the sandbox's memory and only names come
back, so tokens are fine:

```bash
lim xcode setenv NPM_TOKEN="$NPM_TOKEN" API_ENV=development
lim xcode setenv --unset API_ENV   # --clear removes all
lim xcode setenv                   # lists the names
```

Wait for sync to succeed before executing. If you get `workspace sync is still in progress`, retry after sync succeeds.

The sandbox includes Node, Ruby, CMake, Mint, mise, and Homebrew. Tool installs
made with mise, Mint, or Homebrew stay in the instance's sandbox home and
remain available on later commands on that instance:

```bash
lim xcode run -- 'mise trust && mise install'
lim xcode run -- 'mint install apollographql/apollo-ios-cli'
lim xcode run -- brew install tree
```

Commands are one-shot and non-interactive. There is no TTY or stdin channel.

Use the remote `$TMPDIR` for temporary files instead of `/tmp` or `/private/tmp`.

## Reach the user's cloud

To reach the user's AWS, Google Cloud or Azure without a stored key, create the
sandbox with `--enable-identity-token` (it can't be added later), then
point the cloud SDK at its token. The sandbox fills in the quoted reference:

```bash
lim xcode setenv AWS_ROLE_ARN=arn:aws:iam::ACCOUNT_ID:role/ROLE_NAME AWS_WEB_IDENTITY_TOKEN_FILE='$LIMRUN_IDENTITY_TOKEN_FILE'
```

Setup: [Identity tokens](https://docs.limrun.com/access/identity-tokens).

## Run on a simulator

When the user needs to run or interact with the app, prefer attaching a simulator
to the Xcode sandbox for rebuilds. After the first transfer, rebuilds skip unchanged
files and send binary patches when smaller. Small rebuilds can be much faster than
uploading the full app to Asset Storage and downloading it to the simulator each time.
Check the existing attachment before creating a simulator:

```bash
lim xcode get             # is a simulator already attached?
lim ios create --attach --label purpose=<task>   # attach one (installs the last build immediately)
```

Creation prints a Console URL and opens it by default. Use `--no-open` to skip
browser opening, or `--json` to receive the URL as `consoleUrl`. Share it as
`[Live simulator](<console-url>)` and mention that it requires sign-in.

When a simulator is attached, every successful `lim xcode build` automatically
reinstalls and relaunches the app, no separate install step. To tap, type, read
the element tree, screenshot, or record, switch to **`limrun-ios-simulator`**.

To debug the installed build, run `lim ios lldb --bundle-id <bundle-id> -- --batch -o "<command>"`.
Its debug symbols load automatically, so breakpoints by file and line and
`frame variable` work without a `.dSYM`. See **`limrun-ios-simulator`** for the
LLDB workflow.

To disconnect the simulator from its build sandbox and stop automatic installation, run
`lim xcode detach-simulator --id <xcode-instance-id>`. Both instances,
installed apps, and retained builds remain available. Repeated detach requests succeed.

## Run a Mac app on a macOS instance

For a Mac app (a macOS target), attach a macOS instance instead of a simulator
and build with `--sdk macosx`. Every successful build then installs the app in
the macOS instance's `~/Applications` and launches it, sending only the files
that changed since the previous build. Attaching installs nothing by itself; the
next build is the first one installed. **`limrun-macos`** covers the `lim macos`
commands.

This needs `lim` 0.65.3 or later (`@limrun/api` 0.79.4 for `attachMacOS`;
hot reload needs `lim` 0.66.0 or `@limrun/api` 0.80.0); run
`npm install --global lim@latest` if `attach-macos` is unknown.

```bash
lim macos create --inactivity-timeout 30m   # a macOS instance to run the app on
lim xcode create                            # if there is no Xcode sandbox yet
lim xcode attach-macos [macos-instance-id]  # defaults to the last one created here
lim xcode build . --sdk macosx
```

Share the macOS instance's console URL (`lim macos get`) as a Markdown link so
the user can use the app. While a macOS instance is attached and no simulator
is, `macosx` is the default SDK. Follow the app's log with
`lim macos app-log <bundle-id> --follow`, and screenshot or click it with the
`lim macos` desktop commands.

To show Swift edits in the running Mac app without losing its state, build
with `--hot-reload` every time (Debug only):

```bash
lim xcode build . --sdk macosx --hot-reload
```

When a later hot reload build changed only Swift code, the running app shows
the edit as the build ends; any other change reinstalls and relaunches it, and
the build output says which.

A `macosx` build is signed to run locally, which sets these limits:

- Capabilities that need a provisioning profile, such as iCloud and push, are
  unavailable to the app.
- Signing flags, `--upload-to-appstore` and `--ios` are rejected with it.
- `lim xcode test` runs on simulators only.

To stop installing on the macOS instance, run
`lim xcode detach-macos --id <xcode-instance-id>`. Both instances and the
installed app remain.

## Preview builds

For repeatable previews on pull requests, prefer the packaged
[iOS preview action](https://github.com/limrun-inc/ios-preview-action).
It builds and uploads the app, updates the PR preview comment, and cleans up the
builder; see the repository for inputs and workflow examples.

Only create a reusable preview asset when the user asks for a preview build or
when you're opening a PR. Build and upload:

```bash
ASSET_NAME="<bundle id / pr number / or any session identifier>.zip"
lim xcode build . --upload ${ASSET_NAME}
# Debug preview build:
lim xcode build . --configuration Debug --upload ${ASSET_NAME}
```

Build uploads default to a 14-day TTL: each build pushes the asset's expiry
to 14 days from that upload. Pass `--upload-ttl` with a Go duration (e.g.
`720h`; `1d` is invalid) to change it.

Then construct the preview link and include it in your last message (and in the
PR, if you're opening one):

```
https://console.limrun.com/stream?asset=${ASSET_NAME}&platform=ios
```

## Gotchas

- **Build errors are part of the job.** If a build fails, read the error output, fix the code, and rebuild before reporting back.
- **A project mise file installs tools the build never uses.** The first
  build or run in a sandbox runs `mise install` for every `[tools]` entry in the
  synced mise files, so a monorepo's root `mise.toml` full of databases and
  cloud CLIs slows it down or fails it. Keep using the project file when it
  works. If it doesn't, add a `mise.limrun.toml` beside it listing only the
  build's tools (for example node and pnpm); in that directory Limrun reads it
  instead of the other mise files.
- **The embedded Xcode sandbox is gone.** The API rejects an iOS create with
  `spec.sandbox.xcode.enabled` (`400 The embedded Xcode sandbox
  (spec.sandbox.xcode) was removed`), and the TypeScript SDK (0.54.0+) and
  `lim` (0.35.0+) no longer offer it. If an old `lim` sent the request,
  upgrade it. Other symptoms: `'sandbox' does not exist in type 'Spec'` on
  `iosInstances.create`, `Property 'sandbox' does not exist on type 'Status'`
  where code reads `status.sandbox.xcode.url`, or `Expected an Xcode instance
  (sandbox_...), got ios_...` from a `lim xcode` command. Create the Xcode
  sandbox on its own and attach the simulator: `lim ios create --xcode`, or
  `lim xcode create --attach --simulator-id <ios-instance-id>` for an existing
  simulator; in the SDK, `xcodeInstances.create` then `attachNewSimulator()` or
  `attachSimulator(iosInstance)` on its client. Pass the Xcode ID (`xcode_` or `sandbox_`) to
  `lim xcode` commands and the `ios_` ID to `lim ios` commands. Details:
  https://docs.limrun.com/ios/build-with-xcode#move-off-the-embedded-xcode-sandbox
- **Instance ID for `lim ios` commands.** They resolve the current instance
  from the git worktree of your cwd and can fail with `No instance ID provided
  and no recent ios instance found`. Get the ID from `lim xcode get` and pass
  `--id <ios-instance-id>`; full recipe in limrun-ios-simulator's "Targeting
  the right instance" section.
- **Bundle ID discovery.** If you don't know the bundle ID, check the Xcode
  project files or run `lim ios list-apps` after a successful build.
- **Auth errors** on an authenticated command mean the session expired or
  `LIM_API_KEY` is wrong; `lim login` on the user's machine renews the session.
- **Build settings override Limrun's defaults.** `--build-setting KEY=VALUE`
  accepts any environment-style key and replaces the managed value with the
  same key. Device builds already use standard architectures (an embedded
  watch app keeps `arm64_32`) and disable coverage instrumentation, so App
  Store uploads need no extra settings.
- **Artifact not found after a successful build.** The server resolves the
  built .app on its own, including when the scheme name differs from the
  product name (scheme "MyApp Dev" building MyApp-dev.app). If an upload
  still fails with `built artifact not found`, pass the full bundle filename
  explicitly with `--artifact-name MyApp-dev.app` (including the .app
  extension); the server then takes that name from the build products
  verbatim.
- **Keep synced files small.** A single ~2MB+ file can fail the client-side
  sync with ENOMEM before the build starts; compress large assets.
- **Symlinks sync when relative and in-root.** A symlink whose target is an
  absolute path is skipped with a warning; recreate it with a relative target
  if the build needs it. A relative link escaping the synced folder fails the
  sync; `--ignore` it or sync from the repo root that contains the target.
- **Signing failures are loud and specific.** `Unknown issuer hash` means the
  p12 lacks its CA chain, so re-export it with the chain; `code signature
  verification failed` means the platform's post-sign check rejected the
  artifact, which is not a code problem, so retry or report it.

## Scoped workload uploads

For `lim xcode build . --upload releases/app.zip`, the CLI requests
`create`, `upload` and `update` for that exact asset name. On an existing
sandbox it preserves the other permissions. The caller must be able to
update the instance and delegate the resulting role. Reuse by label alone
doesn't grant access.

In the SDK, set `spec.role.permissions` to include
`asset:name/releases/app.zip:create`, `asset:name/releases/app.zip:upload`
and `asset:name/releases/app.zip:update`. Set the upload target to
`name/releases/app.zip`. Uploading to an existing asset ID needs no create grant.
Updating expiry and metadata needs `update`. Downloading needs `read`.
An explicit upload token takes precedence and a denial stops the upload.

Use literal names. In a permission, `*` and `?` match across slashes and colons.
Delegating a pattern requires the standalone asset wildcard for that action.
The CLI rejects pattern characters in automatic grants.

Xcode reads metadata from the app bundle. Supply missing fields with
`--upload-option`, for example
`lim xcode build . --upload releases/app.zip --upload-option deeplink=myapp`.
The option also accepts `displayName`, `bundleIdentifier`, `shortVersion`
and `buildVersion`. Bundle values take precedence. Use the same option with
`lim asset push` for an existing archive.
