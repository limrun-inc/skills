# Device state

## App container files

List an app's data container before pulling a file so you use the exact path the
app created. Keep the same `--bundle-id` and `--container-type` flags for list,
pull, push, and delete:

```bash
lim ios ls Documents --bundle-id com.example.app --container-type data
lim ios pull-file Documents/recording.mov ./recording.mov \
  --bundle-id com.example.app --container-type data
lim ios push-file ./fixture.json Documents/fixture.json \
  --bundle-id com.example.app --container-type data
lim ios delete-file Documents/fixture.json \
  --bundle-id com.example.app --container-type data
```

`lim ios ls` defaults to the staging-folder root. With `--bundle-id`, it
defaults to the app bundle (`--container-type app`); use `data` for the app's
writable `Documents`, `Library`, and `tmp` directories. Paths in `ls` output are
relative to the selected root and can be copied directly into the other file
commands.

## Simulate the camera with a video

For camera-driven flows (QR-code scanning, document capture, video calls),
play a local video file as the simulator's camera. The app sees the frames
through its normal capture pipeline:

```bash
lim ios camera play ./fixtures/qr-scan.mp4            # loops by default
lim ios camera play ./fixtures/intro.mp4 --no-loop    # play once, freeze on last frame
lim ios camera clear                                  # restore the default camera
```

Any AVFoundation-decodable file works (H.264/HEVC in `.mp4`/`.mov`). Use
`--no-loop` when the app must observe the end of the clip exactly once (the
feed freezes on the last frame rather than stalling).

## Clipboard

Set or read the simulator clipboard. Apps paste it like text copied inside the
simulator, so the edit menu's Paste shows no permission prompt. For example, to
paste a one-time code into a login form:

```bash
lim ios clipboard set "123456"                  # or pipe it: echo 123456 | lim ios clipboard set
lim ios clipboard get
```

`lim ios simctl -- pbcopy booted` and `pbpaste booted` do the same.

## User defaults

Read, write, or delete the simulator's user defaults with its `defaults` tool.
Pass the arguments after `--`. Apps read defaults at launch, so relaunch the app
under test after a change. For example, to switch the device language and
region without UI automation:

```bash
lim ios defaults -- write -g AppleLanguages -array fr-FR
lim ios defaults -- write -g AppleLocale -string fr_FR
lim ios defaults -- read -g AppleLanguages
```

`lim ios simctl -- spawn booted defaults ...` does the same. Only `read`,
`write`, and `delete` are available.

System prompts, such as permission and location alerts, keep the old language
until their services restart. Restarting SpringBoard closes every running app:

```bash
lim ios restart-services com.apple.SpringBoard com.apple.locationd com.apple.tccd com.apple.akd
```

## Darwin notifications

Post a notification, or set and read a notification's state, inside the
simulator with its `notifyutil` tool:

```bash
lim ios notify post <name>
lim ios notify set <name> <state>
lim ios notify get <name>
```

For example, the simulator drives Face ID through these notifications. Enroll
once, then answer each Face ID prompt with a match or a non-match (Touch ID
devices use `fingerTouch` in place of `pearl`):

```bash
lim ios notify set com.apple.BiometricKit.enrollmentChanged 1
lim ios notify post com.apple.BiometricKit.enrollmentChanged
lim ios notify post com.apple.BiometricKit_Sim.pearl.match      # the next scan succeeds
lim ios notify post com.apple.BiometricKit_Sim.pearl.nomatch    # the next scan fails
```

`lim ios simctl -- spawn booted notifyutil -p|-s|-g ...` does the same.

## Privacy permissions

Grant or deny a permission before the app asks, so the system prompt never
appears, or read what the app was given:

```bash
lim ios permission set com.example.app camera granted
lim ios permission set com.example.app photos limited          # selected photos only
lim ios permission set com.example.app notifications critical  # critical alerts too
lim ios permission set com.example.app contacts denied
lim ios permission set com.example.app faceid unset            # the app asks again
lim ios permission get com.example.app camera                  # granted, denied, limited or unset
```

Services: `calendar`, `camera`, `contacts`, `faceid`, `health`, `homekit`,
`medialibrary`, `microphone`, `motion`, `notifications`, `photos`, `reminders`,
`siri`, `speech`, and `usertracking`. Setting `notifications` restarts
SpringBoard, which closes every running app, so set it before launching the
app. Notifications cannot be read back. For location, use
`lim ios simctl -- privacy booted grant location <bundle-id>`.

## Keychain

Wipe every keychain item, for example to sign the app out of an account it
remembers across reinstalls. CA certificates added with `lim ios ca add` stay
trusted:

```bash
lim ios keychain reset
```

To keep a logged-in state for later instances instead, save the keychain with
`lim ios keychain save` and apply it with `lim ios keychain restore`, or keep
the whole app state with a simulator snapshot (next section).

## Keep app state between simulators

A simulator snapshot keeps the installed apps, their data, app group
containers, the keychain and privacy permissions under a key. Create with the
key to restore it before the instance is ready; the instance saves back to the
key when it terminates:

```bash
lim ios create --snapshot-key myapp-signed-in   # prints the restore result: empty, restored or failed
# install the app, sign in, set up data
lim ios delete --wait-snapshot                   # saves the snapshot and waits until it is saved
```

Without `--wait-snapshot` the delete returns while the save still runs, and a
create with the same key then restores the previous snapshot. The command fails
when the snapshot was not saved, and prints `skipped` when nothing was saved. If
the CLI refuses the flag, update it, or run `lim ios get <ID>` until the state
is `terminated`.

The next `lim ios create --snapshot-key myapp-signed-in` starts with the app
installed and signed in. Keys are shared by the organization and the last save
wins. A restore needs the same iOS major version; leave `--os-version` unset to
get the saved one. After a failed restore the CLI warns that saving is disabled,
so the previous snapshot stays. With `--xcode`, `--snapshot-key` still names the
simulator snapshot; the Xcode sandbox's disk snapshot takes
`--xcode-snapshot-key`.

A snapshot saved under `<key>` is the asset `shared/<key>`. With an access
token or a limited API key, `lim ios create --snapshot-key` returns 403 unless
the credential can create every iOS instance (`ios:*:create`) and holds
`read`, `upload`, and `create` or `update` on `asset:name/shared/<key>`.

To encrypt the snapshot, pass a key of 32 random bytes in standard base64,
such as the output of `openssl rand -base64 32`, with the snapshot key:

```bash
lim ios create --snapshot-key myapp-signed-in --snapshot-encryption-key "$KEY"
```

- Pass the same key on every create from that snapshot. Limrun keeps no copy,
  so a lost key makes the snapshot unreadable.
- `lim ios create` reads the key only from the flag, never from
  `LIM_SNAPSHOT_ENCRYPTION_KEY`.
- The restore runs after the simulator is ready, so the CLI refuses the key
  with `--install*`, `--keychain*`, and `--reuse-if-exists`. Install apps after
  it with `lim ios install`.
- A wrong key ends the restore as `failed` with `key_mismatch`. The CLI warns,
  the simulator keeps running without the snapshot, and it does not save, so
  the stored snapshot stays as it was. Recreate with the right key.
- Without the key, `lim ios create` refuses an encrypted snapshot before it
  creates anything.
- An unencrypted snapshot restored with a key is saved encrypted, and from then
  on every create from that key, by anyone in the organization, needs the key.

In the TypeScript SDK, create the instance without a snapshot in its spec, with
read, create, upload, and update on `asset:name/shared/<key>` in
`spec.role.permissions`, then call `restoreSnapshot({ key, encryptionKey })` on
the `Ios.createInstanceClient` client before changing anything. After
`key_missing` or `key_mismatch`, call it again with the right key. Encryption
needs `lim` 0.80.0, `@limrun/api` 0.99.0, or Go SDK v0.29.0, or later.

Manage saved snapshots:

```bash
lim ios snapshot list --prefix myapp-
lim ios snapshot get myapp-signed-in
lim ios snapshot delete myapp-signed-in
```

## Orientation and hardware keys

```bash
lim ios set-orientation landscape-right   # or portrait, portrait-upside-down, landscape-left
```

`lim ios info` reports the current orientation. Press any HID usage, such as a
media or brightness key, with `perform`. Page 12 usage 111 is Brightness
Increment:

```bash
lim ios perform --action type=usageDown,usagePage=12,usage=111 --action type=usageUp,usagePage=12,usage=111
```
