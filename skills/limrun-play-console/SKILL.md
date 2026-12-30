---
name: limrun-play-console
description: "Manage Google Play Console publishing with lim android play: check saved credentials, sign in to Google Play, manage upload keys and Play App Signing, and publish existing AABs. Use for Google Play login, Play publishing credentials, upload keys or publishing an asset, not emulator Google account login or ordinary lim login."
metadata:
  version: "1"
  digest: "10e82de95e0d13c3"
---

# Manage Google Play Console with Limrun

`lim android play auth` saves a Google Play login as a secret in the user's
Limrun organization. Builds read that secret themselves, so any build the
organization starts can publish without credential files, including builds an
agent starts from a remote sandbox. Other `lim android play` actions manage
upload keys, Play App Signing, and publishing. An authentication request alone
does not authorize a build, a key change, or a release.

For publishing an existing asset, Play App Signing enrollment, or upload keys,
read [Resource actions](references/actions.md). Use `lim android play --help`
to discover the actions, and an action's `--help` for its flags.

## Check what is saved first

Before asking the user to sign in, check what the organization already has:

```bash
lim android play secrets --json
```

Narrow with `--application-id`. The listing reads secret metadata only and
needs no Google sign-in. The result is `{ "secrets": [...], "missing": [...] }`:

- Each secret has `name`, `kind`, `expirationDate`, `expired`, and `usage`, the
  build flag or behavior that uses it.
- Each `missing` entry has `need`, `reason`, and the exact `command` that saves
  it. An empty `missing` list means a release can run.

Do not guess secret types or names for `lim secret` commands; this listing
already filters to the Play credentials.

## Choose where to sign in

Install the CLI with `npm install --global lim` if needed. The CLI needs
`LIM_API_KEY` or `lim login`, with secret write permission to save a credential
and secret read permission for builds that use it.

Google sign-in requires the CLI and browser on the same computer because the
browser redirects to a local callback. If the agent runs in a remote sandbox or
cannot let the user sign in privately, give the user the command from `missing`
to run on their own computer. Once it completes, the login is in the
organization's secret storage and the agent's builds can use it; run the
listing again to confirm.

Never ask for passwords, OAuth client secrets, or tokens in chat. Never read
store secrets with `lim secret read`; builds read them.

## Sign in

Use the bundled Limrun Desktop OAuth client by default. The Google account
must have publishing access to the target app in Play Console. The user runs:

```bash
lim android play auth
```

Only ask for a client configuration path if the user wants their own OAuth
client. Pass it with `--client-config /path/to/client_secret.json`. It must
be a **Desktop app** client, with the Google Play Android Developer API
enabled and its consent screen configured. Web clients and service-account
keys cannot be used with `play auth`.

The user signs in and grants access in the browser. If automatic opening fails,
they can open the URL printed by the command on the same computer. Wait for
the CLI to report the saved login before treating sign-in as complete.

The CLI saves the client configuration and refresh token as the secret
`GOOGLE_PLAY_OAUTH`; a new login replaces it. Anyone who can read that secret
can publish as the user, so in a shared organization suggest `--secret-name`
and restricted read permission. Builds read the login and refresh the access
token themselves. `--playstore-secret NAME` selects another saved login or a
service account saved in the console. Explicit `--playstore-service-account`
or `--playstore-access-token` credentials take precedence, including
`LIM_PLAYSTORE_ACCESS_TOKEN`.

## Publish builds

For a subsequent authorized build:

```bash
lim gradle build . --sign --upload-to-playstore
```

The Play listing must already exist, and the AAB must use the registered upload
key. `--sign` uses the secret `<application-id>/ANDROID_UPLOAD_KEY`, creating it
on the app's first signed build. Use `limrun-gradle` when available for signing
and publishing details. If token refresh fails, have the user repeat
`play auth`; do not request their token.

## Remove saved access

`lim logout` clears only the Limrun login. When the user asks to remove a saved
Play login, delete its secret by the name the listing shows:

```bash
lim secret delete GOOGLE_PLAY_OAUTH
```

Deleting a secret does not revoke access at Google. To revoke it there, the
user removes the OAuth grant in their Google Account.
