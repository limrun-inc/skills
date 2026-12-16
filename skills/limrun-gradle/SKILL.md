---
name: limrun-gradle
description: "Build an Android app on a remote Gradle sandbox with `lim gradle build` instead of local Gradle or Android Studio, from any environment (Linux, Windows, macOS, VM, container). Use when the user wants to build an APK or AAB, sign a release with an upload key, prepare a Play Store publish, inspect build logs, reuse Gradle caches across sandboxes with disk snapshots, reach private repositories or build caches through a private tunnel, or select sandbox tools and run shell commands, for native Android projects, React Native, and Expo. To run, tap, screenshot, or otherwise interact with the built APK on an emulator, use limrun-android-emulator. For iOS builds, use limrun-xcode or limrun-expo-development."
user-invocable: true
effort: high
---

# Remote Gradle build

Build Android projects on Limrun's remote Gradle sandboxes, from any
environment (Linux, Windows, macOS, VM, container). `lim gradle build` syncs
your sources to a remote instance, runs the project's own Gradle wrapper
there, and streams the build output. This workflow builds on the remote instance; local Gradle, a local Android
SDK, and local emulators are not part of it. A finished run has the app
running on a Limrun emulator or the artifact delivered.

For iOS builds, use **`limrun-xcode`** instead of this skill. For the Expo
dev-client loop (Metro, hot reload) on either platform, use
**`limrun-expo-development`**; it comes back here for the Android Debug
build.

## Auth and CLI

Install if needed: `npm install --global lim`. Auth is `lim login` or
`LIM_API_KEY` (it may already be set in the user's environment even when `.env` and the shell do not show it; check before asking for it). The CLI is the source of truth:
the commands in this skill are verified, but if a flag errors or you need one
not shown here, check `--help` instead of guessing:

```bash
lim gradle --help
lim gradle build --help
```

To disconnect the emulator from its build sandbox and stop automatic installation, run
`lim gradle detach-emulator --id <gradle-instance-id>`. Both instances,
installed apps, and retained builds remain available. Repeated detach requests succeed.

## Automation output

Use `--json` on commands that advertise it. Non-streaming commands emit one JSON value;
streams and watch modes emit newline-delimited JSON. Diagnostics go to stderr.
Check the process exit status even when stdout contains JSON. Preserve response
field names and types, and tolerate additional fields. See the
[CLI JSON contract](https://github.com/limrun-inc/typescript-sdk/blob/main/packages/cli/JSON_OUTPUT.md).

`lim gradle build --json` streams NDJSON: `{type:"stdout",line}` and
`{type:"stderr",line}` events, then one `{type:"result",instanceId,...}`
event carrying the SDK execution result. Select `.type == "result"` to read
`exitCode`, `status`, and optional `timedOut`/`incomplete` fields. A timeout can
leave remote work running. CLI diagnostics stay on stderr. Detached builds
still return one acknowledgement object.
`run`, `tools`, and mise `use` include captured `stdout` and `stderr`.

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

## Build an APK

Instead of `./gradlew`, build with:

```bash
lim gradle build .
```

This creates or reuses the remembered Gradle instance, syncs the current
directory, and runs `assembleDebug` by default. Pick tasks explicitly with
`--task` (repeatable):

```bash
lim gradle build . --task :app:assembleRelease
```

Use `--project-path` when the Gradle root is nested and auto-discovery is
ambiguous (for example a bare React Native repo where Gradle lives in
`android/`; the server usually finds it on its own):

```bash
lim gradle build . --project-path android
```

Expo managed-workflow projects (no `android/` directory) are detected
automatically: the sandbox installs dependencies and runs `expo prebuild`
before Gradle. Setting `--expo-app-dir` (monorepos), `--expo-no-clean`, or `--abi`
forces that pipeline and errors when no Expo app is detected:

```bash
lim gradle build ./my-monorepo --expo-app-dir apps/mobile
```

For Expo SDK 57 and later, add `--expo-no-clean` to pass `--no-clean` to
prebuild and preserve the existing `android/` directory. Prebuild still skips
an unchanged generated project or a complete client-synced native project.
Omitting the flag keeps the installed Expo CLI's default.

For iterating on an Expo app with Metro and hot reload rather than plain
builds, use **`limrun-expo-development`**.

## Reuse build outputs

Keep the same sandbox for repeated builds. Managed builds start a new JVM
with `--no-daemon` and retain disk caches. Gradle task caching defaults to
on unless the project sets `org.gradle.caching=false`. For CMake builds,
`--env CCACHE_DISABLE=1` bypasses the C/C++ compiler cache.
Commands you invoke through `lim gradle run` use your own Gradle settings.

## Disk snapshots

Reuse the synced project, Gradle caches, ccache, and installed SDK packages
across Gradle sandboxes. When the CLI creates a sandbox, it derives the key
from the Git origin and project directory. Pass `--snapshot-key` to choose a
key or `--no-snapshot` to disable snapshots. Without a usable Git origin or
an explicit key, the sandbox starts from the image.

Pass `--snapshot-ttl 7d` to expire a snapshot seven days after publication.
The default is 30 days. Each save starts a new TTL. Restores leave the deadline unchanged.

From the project directory, create with a snapshot key, build, then delete:

```bash
GRADLE_ID=$(lim gradle create --snapshot-key myapp-main --json | jq -r .metadata.id)
lim gradle build . --id "$GRADLE_ID"
lim gradle delete "$GRADLE_ID" --wait-snapshot
```

The first run starts cold; later runs restore the saved snapshot. Deletion
saves it after a successful `lim gradle build` with no later sync, replacing
the previous snapshot under that key. `--wait-snapshot` waits for the save and
reports its result. In CI, run deletion in a cleanup step even if the build fails.

For branch fallbacks, add `--snapshot-restore-keys "myapp-pr51,myapp-main"`
at creation. Each entry tries an exact match, then the newest matching literal
prefix, before moving to the next entry. Without this flag, the save key is
also the restore key. Pass only restore keys to reuse a snapshot without saving.
Use a separate save key per concurrent CI job.

Restores happen only at creation. On an existing sandbox, `build` or `sync`
with `--snapshot-key` sets the key it saves under at deletion; it does not
restore. A sandbox saves under one key, and a different key is rejected.

Keys use letters, digits, and `. _ - + / : @ #`, up to 248 characters, and
can't start with `users/` or `shared/`. Manage saved snapshots with
`lim gradle snapshot list --prefix <prefix>`, `get <key>`, and `delete <key>`.

A snapshot saved under `<key>` is the asset `shared/<key>`. With an access
token or a limited API key, the credential that creates the sandbox needs
`asset:name/shared/<key>:read` to restore, and `upload` plus `create` or
`update` on the same name to save. A prefix match restores the newest
snapshot under the restore key that the credential may read, so a pattern
such as `asset:name/shared/<prefix>*:read` covers it.
Without them the sandbox starts cold or skips the save, and `--snapshot-key`
on an existing sandbox returns 403.

To encrypt a snapshot, pass a key of 32 random bytes in standard base64, such
as the output of `openssl rand -base64 32`, when the sandbox is created:

```bash
lim gradle create --snapshot-key myapp-main --snapshot-encryption-key "$KEY"
```

`lim gradle create`, `lim run`, and `lim gradle build` or `lim gradle sync`
when they create the sandbox take the key from the flag or from
`LIM_SNAPSHOT_ENCRYPTION_KEY`, including for the Git-derived key and restore
keys. Pass the same key on every restore; Limrun keeps no copy. A wrong key
fails the restore with `key_mismatch` and the sandbox skips its save, so the
stored snapshot stays as it was. An encrypted snapshot always expires 30 days
after its last save, so the CLI refuses `--snapshot-ttl` and `--no-snapshot`
with the key, even when it comes from the variable.

See the [Gradle disk snapshot guide](https://docs.limrun.com/android/snapshots)
for cold builds, skipped saves, and SDK usage.

## Private dependency credentials

For private GitHub dependencies, connect the Limrun GitHub App under **Secrets**
in the console. Choose only the repositories the build needs. For an owner named
`acme`, run `lim gradle create --permission 'secret:name/github-acme:read'`
and use HTTPS clone URLs. Git requests a short-lived token for each repository.
To run GitHub CLI commands, bind the connection with
`--env-from-secret GH_TOKEN=github-acme`.

For other registries, bind an organization secret to the environment
variable your project reads or supply a complete configuration file.
If the secret doesn't exist, create it with its initial value in CLI 0.78.2
or later. Choose the command that matches your input.

```bash
printf %s "$NPM_TOKEN" | lim secret create packages/npm --stdin
lim secret create packages/npmrc --file ./ci.npmrc
```

Use one input per secret. A value argument also works but can appear in
shell history. Values must be nonempty and at most 64 KiB. You need
permission to create the secret and write its value. An existing name
stops creation without changing the value. If creation succeeds but the
write fails, retry with the ID from the error, for example
`lim secret write "$SECRET_ID" --file ./ci.npmrc`.

Bind the secret by name for one build or save the binding for later builds.

```bash
lim gradle build . --env-from-secret NPM_TOKEN=packages/npm
lim gradle build . --file-from-secret '~/.npmrc=packages/npmrc'
lim gradle set file-from-secret '~/.npmrc=packages/npmrc'
lim gradle set file-from-secret --unset '~/.npmrc'
```

Quote the destination to expand `~` in the sandbox. The workload reads the
secret with delegated permission. It creates a private file and refuses to
overwrite an existing file. Per-command files disappear when remote execution
ends. Saved bindings refresh on the next command. Use one source per path.
Avoid printing secret contents when diagnosing a failed install.


Copy existing credential files with `--additional-file`, also supported by `sync`:

```bash
lim gradle build . \
  --additional-file "$HOME/.npmrc=~/.npmrc" \
  --additional-file "$HOME/.netrc=~/.netrc"
```

Remote `~/` targets the sandbox home; other destinations are workspace-relative.
Repeat the flags on later syncs to retain the files. Pass `--env` for environment
variables referenced by the configuration.

## Reach the user's cloud

To reach the user's AWS, Google Cloud or Azure without a stored key, create the
sandbox with `--enable-identity-token` (it can't be added later), then
point the cloud SDK at its token. The sandbox fills in the quoted reference:

```bash
lim gradle setenv AWS_ROLE_ARN=arn:aws:iam::ACCOUNT_ID:role/ROLE_NAME AWS_WEB_IDENTITY_TOKEN_FILE='$LIMRUN_IDENTITY_TOKEN_FILE'
```

Setup: [Identity tokens](https://docs.limrun.com/access/identity-tokens).

## Private networks

When a Maven repository or the Gradle build cache is reachable only inside the
user's network or VPN, name a private tunnel. An organization admin creates it in
the console under Network, and `lim tunnel run` keeps its connector running on a
machine inside that network:

```bash
lim gradle build . --tunnel corp-network
```

`lim gradle create`, `build`, `sync`, and `run` accept `--tunnel`; it cannot be
combined with `--id`. The sandbox becomes ready once the tunnel attaches, and
`build`, `sync`, and `run` reuse the last sandbox only when it names the same
tunnel. Builds and commands reach the tunnel's hosts through an HTTP proxy:
Gradle and its wrapper through JVM proxy properties in `GRADLE_OPTS`, and curl,
npm, and git through `HTTPS_PROXY`. A proxy the build sets itself, through
`--env` or `systemProp` in `gradle.properties`, takes precedence. Connections
that ignore proxy settings, such as JDBC or git over SSH, never reach the tunnel.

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
lim gradle run -- mise ls-remote pnpm
lim gradle use pnpm@10.13.1
lim gradle tools install
```

Use `lim gradle build . --env APP_ENV=staging` for one build or
`lim gradle setenv APP_ENV=staging` to keep the setting on the same sandbox.

## Detached builds and logs

Use `--detach` to return once the build is accepted; a webhook is optional.
`logs` reads the latest build without an exec ID, including persisted logs after
instance deletion; add `--follow` to wait for completion.

```bash
lim gradle build . --detach
lim gradle logs
lim gradle logs --follow
```

## Tool versions and shell commands

After syncing, `lim gradle use` selects tools in the sandbox and installs missing versions.
Run `lim gradle tools install` for synced project tool selections ([details](https://docs.limrun.com/android/build-with-gradle)). Builds keep the project's `gradlew`; Android SDK/NDK/CMake use `sdkmanager`.

```bash
lim gradle tools
# Node includes npm/npx.
lim gradle use node@24 pnpm@10 yarn@4 bun@1 java@temurin-17 bundletool@1
lim gradle tools install
lim gradle run -- mise use --pin node@24.5.0
lim gradle run --env APP_ENV=staging -- npm run generate
lim gradle build . --env APP_ENV=staging
```

To give every later `run` and `build` the same variables, set them once on the
sandbox instead of repeating `--env`. A command's own `--env` entry for the
same name wins; values stay in the sandbox's memory and only names come back,
so tokens are fine:

```bash
lim gradle setenv NPM_TOKEN="$NPM_TOKEN" APP_ENV=staging
lim gradle setenv --unset APP_ENV   # --clear removes all
lim gradle setenv                   # lists the names
```

Wait for sync to succeed before executing. If you get `workspace sync is still in progress`, retry after sync succeeds.

## Download sandbox files

Use `lim gradle pull-file <remote-path> [destination] --id <instance-ID>`.
Paths can be absolute or relative to the synced project root.
Never use build or run logs to transfer files, including text, binary, or base64 content.
Wait for the command writing the file to finish. Archive directories first,
and download before deleting the instance.

## Run it on an emulator

Prefer attaching the emulator to the Gradle sandbox for repeated builds. After
the first transfer, rebuilds reuse the previous APK and send a binary patch when
smaller. Small rebuilds can be much faster than uploading the full APK to Asset
Storage and downloading it to the emulator each time.

Build once, create an emulator if needed, then attach it to the sandbox. Attachment
installs the latest retained APK, and later successful APK builds install automatically:

```bash
lim gradle build .
lim android create --no-open --no-connect
lim gradle attach-emulator <android-instance-id> --id <gradle-instance-id>
```

Reuse an existing emulator when one is already running. Share its Console URL
as `[Live emulator](<console-url>)` and mention that it requires sign-in.

Use `lim gradle build . --upload myapp.apk` when you also need a reusable asset.
Build uploads default to a 14-day TTL: each build pushes the asset's expiry
to 14 days from that upload. Pass `--upload-ttl` with a Go duration (e.g.
`720h`; `1d` is invalid) to change it.

For an APK built outside the sandbox, patch the running emulator with
`lim android sync ./path/to/app-debug.apk`.

For everything else on the device (tapping, typing, element tree, screenshots,
video, logcat over adb), use **limrun-android-emulator**.

## Sign a release AAB

The default signing path needs NO credentials from the user:

```bash
lim gradle build . --sign --upload myapp.aab
```

On first use, Limrun generates an upload keystore, escrows it as the
organization's signing key for this app, and signs with it. Every later
`--sign` build of the same app, from any machine or CI, uses the same key, so
Play Store uploads keep matching. The key is named by the Android application
ID, detected from `app.json` (Expo) or `app/build.gradle(.kts)`; pass
`--application-id <id>` when detection fails or picks the wrong flavor.

`--sign` makes `bundleRelease` the default task and the build fails before
starting if an explicit `--task` list contains no bundle task. A SUCCEEDED
build means the AAB carries the signature (the server verifies it before
upload), so don't re-verify the artifact unless the user asks.

Expect one of these lines before the build starts and relay its meaning:

- `Signing with the organization's upload key for <app> (newly generated).`:
  first build of this app; the key now exists for the whole organization.
- `Signing with the organization's upload key for <app> (existing).`: reusing
  the escrowed key, as intended.

## Bring your own upload key

When the app already has a registered upload key (an existing Play listing),
the user can sign with their own keystore instead. The keystore path, key alias
and both passwords are supplied by the user on their own machine, as the
`--keystore`, `--key-alias`, `--keystore-password` and `--key-password` flags or
the `LIM_KEYSTORE_PASSWORD` and `LIM_KEY_PASSWORD` environment variables
(`lim gradle build --help` lists them). Never ask for or handle these values in
the conversation; if one is missing, name the flag or variable to set. All four
travel together. Add
`--save-key` to escrow the provided key so later builds can drop the flags and
use plain `--sign`. `--save-key` refuses to overwrite: if a DIFFERENT key is
already escrowed for the app it fails before any instance is created.

The keystore file itself stays on the user's machine: never commit it or paste
its bytes into files. `keytool -list -keystore <file>` shows the alias when the
user does not know it.

Failure strings to recognize on the bring-your-own path:

- `The organization already has a different upload key escrowed for <app>`:
  `--save-key` conflict. Builds with `--sign` use the escrowed key; drop
  `--save-key` to sign with the provided keystore for this build only, or ask
  the user which key is the real upload key.
- `Signing with your own key requires ... as well`: the BYO flag group is
  incomplete; the message lists exactly the missing flags.
- `signing <field> contains an unsupported character`: the password or alias
  has characters outside ISO-8859-1. Change it in place with keytool
  (`-storepasswd`, `-keypasswd`, or `-changealias`) to a Latin-1 value. Never
  regenerate the key itself: that changes the upload key.

## Publish to Play Store

When the user has Play credentials configured on their own machine (a
service-account JSON file or an access token, passed through the
`--playstore-service-account` or `--playstore-access-token` flag), the build
publishes the signed release AAB directly, no browser involved. Never ask for
these credentials in the conversation:

```bash
lim gradle build . --sign --upload-to-playstore --playstore-service-account sa.json --auto-version-code
```

`--auto-version-code` makes the server resolve the next free versionCode from
Google Play before the build and stamp it into the workspace copy
(`expo.android.versionCode` in app.json for Expo projects, the single literal
`versionCode` in the conventional `app/` module build script for native
Gradle projects), so repeat publishes never collide. Without it, or on
projects with computed or flavor-split versionCodes (which it rejects at
request time), manage the versionCode yourself as below. Without Play
credentials you cannot run the publish itself: it is a browser flow with a
Google sign-in. Prepare the artifact, upload it as an asset, and hand off:

```bash
lim gradle build . --sign --upload <app>-v<versionCode>.aab
```

Tell the user to open https://console.limrun.com and, on the **Secrets** page,
click **Connect Play Console** to sign in with a Google account that has
release access to the app (the session lives in the browser only; nothing is
stored). Then on the **Registry** page they click **Publish to Play Store** on
the uploaded AAB and enter the package name (the application ID). The app
listing must already exist in Play Console. Google Play requires a versionCode
it has never seen: `--auto-version-code` handles that on publish builds;
without it, bump `versionCode` in `app/build.gradle(.kts)` (Expo:
`expo.android.versionCode` in app.json) before the build.

Failure strings to recognize on the `--sign` path:

- `Cannot determine the Android application ID for signing`: detection found
  no `app.json` android.package and no `applicationId` in
  `app/build.gradle(.kts)`; pass `--application-id <id>`.
- `--sign produces a Play-ready signed AAB; include a bundle task`: the
  explicit `--task` list has no bundle task; add `bundleRelease` or drop
  `--task`.
- `the built AAB carries no signature`: the server's post-build check found an
  unsigned bundle; the signing config was not applied. Not a problem in the
  user's code; retry, and report it if it persists.

## Android previews on pull requests

For repeatable previews on pull requests, prefer the packaged
[Android preview action](https://github.com/limrun-inc/android-preview-action).
It builds and uploads the app, updates the PR preview comment, and cleans up the
builder; see the repository for inputs and workflow examples.

## Gotchas

- **Build errors are part of the job.** If a build fails, read the error output, fix the code, and rebuild before reporting back.
- **A project mise file installs tools the build never uses.** The first
  build or run in a sandbox runs `mise install` for every `[tools]` entry in the
  synced mise files, so a monorepo's root `mise.toml` full of databases and
  cloud CLIs slows it down or fails it. Keep using the project file when it
  works. If it doesn't, add a `mise.limrun.toml` beside it listing only the
  build's tools (for example node and pnpm); in that directory Limrun reads it
  instead of the other mise files.
- **Instance reuse is per git worktree.** Commands resolve the remembered
  instance from the worktree of your cwd; pass `--id <gradle-instance-id>`
  (from `lim gradle list`) to target a specific one.
- **versionCode must increase for every Play upload.** Prefer
  `--auto-version-code` on publish builds. A rejected publish
  saying the version code already exists means bump, rebuild, republish. If a
  publish RETRY reports it, the earlier attempt already succeeded; don't
  publish again.
- **Application ID detection reads the first uncommented `applicationId`.**
  Flavor-specific IDs and dynamic Gradle logic are out of its scope; use
  `--application-id` there.
- **Keystore passwords must be non-empty and ISO-8859-1.** Empty passwords and
  characters outside Latin-1 are rejected at request time instead of failing
  minutes into the build.
- **Keep synced files small and out of build dirs.** Root-level `build/`,
  `.gradle`, `.kotlin` and any `local.properties` never sync, and `.gitignore`
  files (including nested ones) are honored. Use `--ignore <regex>` for other
  large local artifacts and `--include <regex>` to force-sync gitignored
  inputs the build needs.

## Scoped workload uploads

For `lim gradle build . --upload releases/app.apk`, the CLI requests
`create`, `upload` and `update` for that exact asset name. On an existing
sandbox it preserves the other permissions. The caller must be able to
update the instance and delegate the resulting role. Reuse by label alone
doesn't grant access.

In the SDK, set `spec.role.permissions` to include
`asset:name/releases/app.apk:create`, `asset:name/releases/app.apk:upload`
and `asset:name/releases/app.apk:update`. Set the upload target to
`name/releases/app.apk`. Uploading to an existing asset ID needs no create grant.
Updating expiry and metadata needs `update`. Downloading needs `read`.
An explicit upload token takes precedence and a denial stops the upload.

Use literal names. In a permission, `*` and `?` match across slashes and colons.
Delegating a pattern requires the standalone asset wildcard for that action.
The CLI rejects pattern characters in automatic grants.
