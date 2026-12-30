---
name: limrun-app-store-connect
description: "Manage Apple Developer and App Store Connect accounts with lim ios apple: check saved credentials, sign in, manage bundle IDs, capabilities, certificates, provisioning profiles, API keys and app records, and set up App Store uploads. Use for Apple store login, signing credentials or App Store Connect resources, not simulator account login or ordinary lim login."
metadata:
  version: "1"
  digest: "355333e326d3a93a"
---

# Manage App Store Connect with Limrun

`lim ios apple auth` signs in to the user's Apple Account for 15 minutes and
changes nothing. `lim ios apple create-api-key` creates an App Store Connect API
key and saves it as a secret in the user's Limrun organization. Builds read that secret
themselves, so any build the organization starts can sign and upload without key
files, including builds an agent starts from a remote sandbox. Other
`lim ios apple` actions manage Apple Developer and App Store Connect resources.
A sign-in request alone does not authorize saving a key, resource changes, a
build, or a store upload.

For bundle IDs, capabilities, certificates, profiles, API keys, or app records,
read [Resource actions](references/actions.md). Use `lim ios apple --help` to
discover the actions, and an action's `--help` for its flags.

## Check what is saved first

Before asking the user to sign in, check what the organization already has:

```bash
lim ios apple secrets --json
```

Narrow with `--team-id` and `--bundle-id`. The listing reads secret metadata
only and needs no Apple sign-in. The result is
`{ "secrets": [...], "missing": [...] }`:

- Each secret has `name`, `kind`, `expirationDate`, `expired`, and `usage`, the
  build flag or behavior that uses it, for example
  `--certificate-secret TEAM/DISTRIBUTION`.
- Each `missing` entry has `need`, `reason`, and the exact `command` that saves
  it. An empty `missing` list means a release can run.

Do not guess secret types or names for `lim secret` commands; this listing
already filters to the Apple credentials.

## Choose where to sign in

Install the CLI with `npm install --global lim` if needed. The CLI needs
`LIM_API_KEY` or `lim login`, with secret write permission to save a credential
and secret read permission for builds that use it.

Apple sign-in requires an interactive terminal. After the user signs in, other
`lim ios apple` actions from any shell of the same user on that computer,
including the agent's non-interactive shell, reuse the session for 15 minutes
without prompting; the session is never saved. If the agent runs in a remote sandbox or cannot let the user enter
credentials privately, give the user the command from `missing` to run on their
own computer. That command signs in first when needed. Once it completes, the
key is in the organization's secret storage and the agent's builds can use it;
run the listing again to confirm.

Never ask for passwords, verification codes, or keys in chat. Never read store
secrets with `lim secret read`; builds read them.

## Sign in

The user runs:

```bash
lim ios apple auth
# Optionally select the account:
lim ios apple auth --account you@example.com
```

The user enters the password and verification code in the terminal. Completion
reports the account and when the session ends. Signing in creates nothing at
Apple and saves nothing.

## Save the key builds use

When builds need an App Store Connect API key and the listing shows none, run:

```bash
lim ios apple create-api-key --team-id YOUR_TEAM_ID --nickname "Lim CLI" --role ADMIN
```

It saves the key as the secret `YOUR_TEAM_ID/APP_STORE_CONNECT_API_KEY`, which
builds for that team find themselves, and returns `keyId`, `secret` and
`issuerId`. Cloud signing needs the `ADMIN` role. If that secret name is taken,
the command stops before creating anything; pass `--secret-name` and give builds
`--asc-key-secret` with the returned name. Apple serves a private key only once,
so the secret is the only copy. The user must be an administrator of the Apple
Developer team.

## Upload builds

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

## Remove saved access

`lim logout` clears only the Limrun login. When the user asks to remove a saved
Apple credential, delete its secret by the name the listing shows:

```bash
lim secret delete YOUR_TEAM_ID/APP_STORE_CONNECT_API_KEY
```

Deleting a secret does not revoke access at Apple. When the user asks to revoke
the key there too, run `lim ios apple revoke-api-key --team-id YOUR_TEAM_ID --id KEY_ID`
with the `keyId` the listing shows. Revoking cannot be undone.
