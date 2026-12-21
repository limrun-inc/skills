# Disk snapshots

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
