---
name: limrun-store-auth
description: "Manage Apple Developer and Google Play accounts with lim ios apple and lim android play: check saved credentials, authenticate, manage store and signing resources, and publish existing assets. Use for store login, signing credentials, bundle IDs, provisioning, App Store Connect app records, or publishing credentials, not simulator account login or ordinary lim login."
---

# Manage store accounts with Limrun

`lim ios apple auth` and `lim android play auth` save publishing credentials as
secrets in the user's Limrun organization. Builds read those secrets themselves,
so any build the organization starts can sign and publish without key files,
including builds an agent starts from a remote sandbox. Other actions in the same
groups manage store resources. An authentication request alone does not
authorize resource changes, a build, or a store upload.

For bundle IDs, profiles, certificates, app records, Play signing, upload keys,
or publishing an existing asset, read [Resource actions](references/actions.md).
Use `lim ios apple --help` or `lim android play --help` to discover the actions,
and an action's `--help` for its flags.

## Check what is saved first

Before asking the user to sign in, check what the organization already has:

```bash
lim ios apple secrets --json
lim android play secrets --json
```

Narrow with `--team-id` and `--bundle-id` (Apple) or `--application-id`
(Android). Both read secret metadata only and need no Apple or Google sign-in.
The result is `{ "secrets": [...], "missing": [...] }`:

- Each secret has `name`, `kind`, `expirationDate`, `expired`, and `usage`, the
  build flag or behavior that uses it, for example
  `--certificate-secret TEAM/DISTRIBUTION`.
- Each `missing` entry has `need`, `reason`, and the exact `command` that saves
  it. An empty `missing` list means a release can run.

Do not guess secret types or names for `lim secret` commands; these listings
already filter to the store credentials.

## Choose where to sign in

Install the CLI with `npm install --global lim` if needed. The CLI needs
`LIM_API_KEY` or `lim login`, with secret write permission to save a credential
and secret read permission for builds that use it.

Apple sign-in requires an interactive terminal. After the user signs in, other
`lim ios apple` actions on the same computer reuse the session for 15 minutes
without prompting, even from a non-interactive shell; the session is never
saved. Google sign-in requires the
CLI and browser on the same computer because the browser redirects to a local
callback. If the agent runs in a remote sandbox or cannot let the user enter
credentials privately, give the user the command from `missing` to run on their
own computer. Once it completes, the credential is in the organization's secret
storage and the agent's builds can use it; run the listing again to confirm.

Never ask for passwords, verification codes, OAuth client secrets, or tokens
in chat. Never read store secrets with `lim secret read`; builds read them.

## Apple

The user must be an administrator of the Apple Developer team. The user runs:

```bash
lim ios apple auth
# Optionally select the account and team:
lim ios apple auth --account you@example.com --team-id YOUR_TEAM_ID
```

The user enters the password and verification code in the terminal and chooses
a team if necessary. The CLI creates or reuses an App Store Connect API key with
the `ADMIN` role and saves it as the secret `YOUR_TEAM_ID/APP_STORE_CONNECT_API_KEY`,
never the Apple password. Completion reports the team and the secret name.

For a subsequent authorized build, one command signs with Apple cloud signing
and uploads:

```bash
lim xcode build . --upload-to-appstore
```

Without signing flags, `--upload-to-appstore` uses cloud signing with the
`app-store-connect` method. If keys for several teams are saved, pass
`--team-id` or `--asc-key-secret NAME`. Explicit `--asc-key` and `--asc-key-id`
flags select explicit credentials as a group, plus `--asc-issuer-id` for a team
key; the CLI does not fill a partial group from the saved key. Stored
certificates and profiles sign a build only when named with
`--certificate-secret` and `--provisioning-profile-secret`. The App Store
Connect app record must already exist. Use `limrun-xcode` when available for
the build workflow.

## Google Play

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
store credential, delete its secret by the name the listing shows:

```bash
lim secret delete YOUR_TEAM_ID/APP_STORE_CONNECT_API_KEY
```

Deleting a secret does not revoke access at the provider. For provider
revocation, the user revokes the API key in App Store Connect or removes the
OAuth grant in their Google Account.
