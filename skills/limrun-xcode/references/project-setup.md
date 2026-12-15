# Project setup

## Disk snapshots

Reuse source files, dependencies, and DerivedData across Xcode instances.

When the CLI creates a sandbox it derives a snapshot key from the Git origin
and the synced project directory. Use a different `--snapshot-key` for each
Xcode version or pass `--no-snapshot` to start from the image. Without a
usable origin or an explicit key, the sandbox starts cold.

Snapshots expire 30 days after publication by default. Pass `--snapshot-ttl 7d`
for a seven-day lifetime. Saving restarts the interval. Restoring leaves it
unchanged.

If a download fails or the checksum differs, continue syncing and building
on the same running sandbox. A successful build can replace the snapshot at
termination. A lost status update alone is no reason to delete the sandbox.

CLI **0.35.1 and earlier** use `--cache-*` instead of `--snapshot-*`, and
`--wait-cache` instead of `--wait-snapshot`. The snapshot rename preserves
the old flags as aliases.

From the project directory, create with a snapshot key, build, then delete:

```bash
XCODE_ID=$(lim xcode create --snapshot-key myapp-main --quiet)
lim xcode build . --id "$XCODE_ID" --scheme MyApp
lim xcode delete "$XCODE_ID" --wait-snapshot
```

The first run starts cold; later runs restore the saved snapshot. Termination
saves it after a successful build with no later sync, replacing the previous
snapshot under that key. `--wait-snapshot` waits for the save and reports its
result. In CI, run deletion in a cleanup step even if the build fails.

Leave `--snapshot-paths` unset to save the whole workspace. Keep the project
folder's name unchanged between runs. Use separate keys per project, Xcode
version, and concurrent CI job.

For branch fallbacks, add `--snapshot-restore-keys "myapp-pr51,myapp-main"`
at creation. Each entry tries an exact match, then the newest matching literal
prefix, before moving to the next entry. Without this flag, the save key is
also the restore key. Pass only restore keys to reuse a snapshot without saving.

Configure snapshots at creation. Restore keys and paths stay fixed.
On an existing instance, `build --snapshot-key` can only bind an unassigned
save key if snapshots were already enabled; it does not restore or enable them.

When `lim ios create --xcode` creates the sandbox, its snapshot flags are
`--xcode-snapshot-key`, `--xcode-snapshot-restore-keys`, `--xcode-snapshot-ttl`,
`--xcode-snapshot-paths` and `--no-xcode-snapshot`. There, `--snapshot-key`
names the simulator snapshot (installed apps and their data), not the build
workspace.

A snapshot saved under `<key>` is the asset `shared/<key>`. With an access
token or a limited API key, the credential that creates the sandbox needs
`asset:name/shared/<key>:read` to restore, and `upload` plus `create` or
`update` on the same name to save. A prefix match restores the newest
snapshot under the restore key that the credential may read, so a pattern
such as `asset:name/shared/<prefix>*:read` covers it.
Without them the sandbox starts cold or saves nothing, and `--snapshot-key`
on an existing sandbox returns 403.

To encrypt the snapshot, pass a key of 32 random bytes in standard base64, such
as the output of `openssl rand -base64 32`:

```bash
XCODE_ID=$(lim xcode create --quiet --snapshot-encryption-key "$KEY")
lim xcode build . --id "$XCODE_ID" --scheme MyApp --snapshot-encryption-key "$KEY"
```

`lim xcode create`, `build`, `sync` and `run`, and `lim run` for an iOS
project, take `--snapshot-encryption-key`; `lim ios create --xcode` takes
`--xcode-snapshot-encryption-key`. They read the key only from the flag, never
from `LIM_SNAPSHOT_ENCRYPTION_KEY`. Pass it to every command that names the
sandbox: a restarted sandbox forgets it and saves nothing until it gets it
again. Limrun keeps no copy. A wrong key fails the restore with `key_mismatch`
and the sandbox skips its save, so the stored snapshot stays as it was.
`--snapshot-ttl` and restore keys work as without a key; the CLI refuses it with
`--no-snapshot` on a new sandbox and with `--reuse-if-exists`.

See the [disk snapshot guide](https://docs.limrun.com/ios/snapshots) for skipped
saves, cold builds, and SDK usage.

## Private dependency credentials

For private GitHub dependencies, connect the Limrun GitHub App under **Secrets**
in the console. Choose only the repositories the build needs. For an owner named
`acme`, run `lim xcode create --permission 'secret:name/github-acme:read'`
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
lim xcode build . --env-from-secret NPM_TOKEN=packages/npm
lim xcode build . --file-from-secret '~/.npmrc=packages/npmrc'
lim xcode set file-from-secret '~/.npmrc=packages/npmrc'
lim xcode set file-from-secret --unset '~/.npmrc'
```

Quote the destination to expand `~` in the sandbox. The workload reads the
secret with delegated permission. It creates a private file and refuses to
overwrite an existing file. Per-command files disappear when remote execution
ends. Saved bindings refresh on the next command. Use one source per path.
Avoid printing secret contents when diagnosing a failed install.


Copy existing credential files with `--additional-file`, also supported by `sync`:

```bash
lim xcode build . \
  --additional-file "$HOME/.npmrc=~/.npmrc" \
  --additional-file "$HOME/.netrc=~/.netrc"
```

Remote `~/` targets the sandbox home; other destinations are workspace-relative.
Repeat the flags on later syncs to retain the files. Pass `--env` for environment
variables referenced by the configuration.

## Developer tool versions

After syncing, `lim xcode use` selects tools in the sandbox and installs missing versions.
Run `lim xcode tools install` for synced project tool selections ([details](https://docs.limrun.com/ios/build-with-xcode)). Use major versions, or major.minor for Ruby, Flutter, and pre-1.0 tools such as Mint.

```bash
lim xcode tools
# Node includes npm/npx, Ruby includes gem, Flutter includes Dart, CocoaPods includes cocoapods-patch.
lim xcode use node@24 pnpm@10 yarn@4 bun@1 ruby@3.3 bundler@4 cocoapods@1 \
  cmake@3 java@jetbrains-21 corretto@21 flutter@3.44 mint@0.18 \
  xcodegen@2 xcbeautify@3 zsign@1
lim xcode tools install
lim xcode use --cwd apps/mobile node@24
lim xcode tools install --cwd apps/mobile
lim xcode run -- mise use --pin node@24.5.0
```

## Download sandbox files

Use `lim xcode pull-file <remote-path> [destination] --id <instance-ID>`.
Paths can be absolute or relative to the synced project root.
Never use build or run logs to transfer files, including text, binary, or base64 content.
Wait for the command writing the file to finish. Archive directories first,
and download before deleting the instance.

## Generated Xcode projects (XcodeGen)

If the repo has a `project.yml` and the `.xcodeproj` is gitignored, do not run
xcodegen locally and do not treat the missing project as an error. The remote
sandbox generates the project from `project.yml` before building:

```bash
lim xcode build .
```

The spec is found at the repo root or one directory down (like `ios/`), no
flags needed. The project regenerates on every build, so `project.yml` edits
take effect by just rebuilding. A committed or force-synced `.xcodeproj`
always wins: the sandbox only generates when the sync didn't supply one.

If the repo's codegen produces gitignored inputs the build needs (a generated
local Swift package, config-derived sources), run that step locally first and
force-sync its output with `--include`:

```bash
make generate   # or whatever the repo's codegen step is
lim xcode build . --include '^ios/GeneratedKit/'
```

`--include` takes a regular expression like `--ignore`, not gitignore syntax.
To reach files under a directory that is ignored as a whole, the pattern must
also match the directory path itself, as above.
