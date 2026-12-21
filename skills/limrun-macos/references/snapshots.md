# Keep the disk between instances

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
