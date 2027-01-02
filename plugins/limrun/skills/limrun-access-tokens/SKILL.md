---
name: limrun-access-tokens
description: "Set up CI/CD authentication with Limrun workload identity federation, including GitHub Actions and OIDC. Create and revoke Limrun access tokens through the CLI or TypeScript SDK. Use when delegating temporary instance control, interactive streaming, asset access, device installation, or service access, or choosing permissions and token lifetimes."
---

# Limrun access tokens

Mint an access token to give another client temporary access without sharing an
organization API key. Use the permission and lifetime needed for the requested
task. Creating a token does not create an instance or asset.

## Authentication

For CI/CD, prefer workload identity when the runner can issue OIDC tokens.
The job gets short-lived access without storing a Limrun API key. Follow
[Access Limrun from a workload outside Limrun](#access-limrun-from-a-workload-outside-limrun).

For access token commands use `lim login` or an existing `LIM_API_KEY`. Install the CLI if needed with
`npm install --global lim`. If a command or flag is unavailable, check
`lim access-token create --help` or `lim access-token revoke --help` and the
installed CLI version.

A current `lim login` saves a session on the machine running the CLI. Let the
CLI sign and refresh requests. Never copy the session directory or extract a
token from it for an SDK, another machine, or a CI job. After 14 days without
a refresh, sign in again. Review or revoke logins in **Settings → Devices &
sessions**. See [Devices and sessions](https://docs.limrun.com/security/sessions).

The caller needs `accesstoken:*:all` and must hold every permission it delegates.
An access token cannot expand the caller's permissions. Permission strings use
`resource:target:action`; the action wildcard is `all`, not `*`.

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

## Choose permissions

Use the ID returned by the API. Keep its prefix when you form the permission.

| Instance | Resource | ID prefix |
| --- | --- | --- |
| iOS | `ios` | `ios_` |
| Android | `android` | `android_` |
| Xcode | `xcode` | `xcode_` or `sandbox_` |
| Gradle | `gradle` | `gradle_` |
| macOS | `macos` | `macos_` |
| Windows | `windows` | `windows_` |

For example, pass `--permission "xcode:$INSTANCE_ID:control"` for either
generation of Xcode ID. Give the client the instance's `status.apiUrl`.

- Use `read` to get the record without a control token.
- Use `watch` to view a device or `stream` for interactive streaming.
  Pass `status.endpointWebSocketUrl` alongside the token.
- Use `control` for runtime operations such as installing and launching an app.
  The caller needs separate permissions to create, update or delete an instance.
- Use `all` only when the recipient needs every supported action. An
  organization-wide grant such as `android:*:create` allows creation across
  folders. A role change also requires permission to delegate the full role.

### Grant access to a folder

A name can match multiple instances. `android:name/ci/checkout:read` covers
that exact name. `android:name/ci/*:read` also covers nested names such as
`ci/pr-7/checkout`. End a folder target with `/*`. Name targets accept
`read` and `all`, plus `watch` and `stream` on devices.

To let an agent manage only Android instances in a CI folder, run

```bash
lim access-token create --permission 'android:name/ci/*:all' --ttl-seconds 900 --json
```

With this grant, set `metadata.name` inside `ci/` or leave it out for
`ci/<instance-id>`. A credential restricted to multiple folders needs an
explicit name. To delegate a name, hold the same name, a containing folder
or the resource wildcard with the needed action. Use the token from the
instance response for the instance's own endpoints. A name grant works
through the management API.

### Other resources

Other accepted grants include:

| Permission | Purpose |
| --- | --- |
| `asset:<target>:<action>` | Asset access. Targets can be an asset ID, `name/<name-or-pattern>`, or `*`. Actions are `read`, `create`, `upload`, `update`, `delete`, and `all`; `create` requires a name target or `*`. |
| `device:*:install` | Physical-device installation; also needs `asset:<target>:read` for the asset. |
| `applerelay:*:connect` | Apple Account authentication relay access. |
| `remotecache:*:read` or `remotecache:*:all` | Read the organization's Bazel cache, or read and write it. |
| `remoteexecution:*:all` | Execute actions through the organization's Bazel service. |

For asset pattern delegation, organization roles, or workload-role permissions,
consult [Permissions and access tokens](https://docs.limrun.com/access/permissions).
An instance role controls what code inside the instance can access.

### Let a token use snapshots

A Gradle or Xcode disk snapshot, or an iOS simulator snapshot, saved under
`<key>` is the asset `shared/<key>`. The credential that creates the instance
needs asset permissions on that name. A credential with the full admin or
member role already holds them.

- To restore a key, grant `asset:name/shared/<key>:read`. A restore key that
  matches by prefix restores the newest snapshot under it that the credential
  may read, so a pattern such as `asset:name/shared/<prefix>*:read` is enough.
- To save under a key, grant `asset:name/shared/<key>:upload` plus `create`
  or `update`. Grant both for a key that is saved more than once.

A Gradle or Xcode create succeeds without these permissions, but the sandbox
restores only what the credential can read and does not save under a key
the credential cannot save.
`lim ios create --snapshot-key` returns 403 unless the credential holds read
and the save permissions on the key and can create every iOS instance, for
example with `ios:*:create`. `--snapshot-key` on an existing Xcode or Gradle
sandbox returns 403 without the save permissions.

To let an agent manage Gradle sandboxes in one folder and restore one shared
snapshot, run

```bash
lim access-token create \
  --permission 'gradle:name/tasks/42/*:all' \
  --permission 'asset:name/shared/myapp-main:read' \
  --ttl-seconds 900 --json
```

A sandbox this token creates with the restore key `myapp-main` restores that
snapshot. It cannot restore another key, and it saves nothing. Add read,
upload, create and update on `asset:name/shared/myapp-task-42` to let the
agent keep a snapshot of its own.

## Install a named asset

Use `lim ios install --asset-name releases/app.zip` or
`lim android install --asset-name releases/app.apk`. The CLI adds a missing
exact read grant to the live role and preserves existing grants. The change
persists and requires permission to delegate the resulting role.
For SDK installs, grant `asset:name/releases/app.zip:read` on the instance
before calling `installAppByName`. Names under `appstore/` require an explicit
`asset:*:read` grant. Confirm that broader access is intended.

## Choose the direction of federation

### Access Limrun from a workload outside Limrun

Configure a [provider and binding](https://docs.limrun.com/access/workload-identity-federation)
for the workload's issuer, audience and claims. Grant only the permissions the
job needs. To let the job delegate tokens, also grant `accesstoken:*:all`.

Run `lim permissions list --json` to find supported resources and actions.
Check a grant with `lim permissions validate 'ios:*:all' --json`. A workload
binding accepts explicit resources only. Use `--all-products` only if the job
needs full access to all seven instance products.

Setup requires an organization admin's CLI login approved with **Manage
workload identity**. A regular API key cannot configure providers or bindings.
Never copy the admin's login into the workflow.

1. Run setup outside the workload in a separate shell, from an empty
   directory so the CLI cannot load a project `.env`. In that shell only,
   unset `DOTENV_CONFIG_PATH`, `LIM_API_KEY` and any
   `LIMRUN_WORKLOAD_IDENTITY_*` variables. Omit `--api-key`.
2. To reuse a login, check the organization with `lim whoami --json` and
   verify management access with `lim workload-identity provider list --json`.
   If both checks pass for the intended organization, skip the next step.
3. If the login is missing, expired, for another organization or lacks
   management access, run `lim login --json`. Keep it running. On
   `approval_required`, show the admin the link, phrase and
   `workloadIdentityHint` together. Explain that **Manage workload identity**
   starts checked and lets the CLI change providers and bindings across the
   organization. Ask the admin to leave it checked for setup and review the
   job's permissions. Wait for `logged_in` and a successful exit. Repeat
   both checks from step 2. Stop if either fails or the organization is wrong.

GitHub setup requires `--repo OWNER/REPO` with the exact case. No checkout is required.
Use `lim workload-identity setup` to discover providers and `--help` on the
provider command for inputs. This GitHub Actions example previews full access
to all seven instance products for the repository.

```bash
lim workload-identity setup github --repo OWNER/REPO \
  --all-products --dry-run --json
```

Without `--branch`, any ref in the repository can match, including tags and
pull request refs. Add `--branch main` to both preview and apply to restrict
access to `refs/heads/main`.

`--all-products` grants `ios:*:all`, `android:*:all`, `xcode:*:all`,
`gradle:*:all`, `macos:*:all`, `windows:*:all` and `chrome:*:all`.
For a narrower job, replace it with one or more `--permission` flags.
Check the organization, repository, branch and grants. Remove `--dry-run` to
apply. Use `--update` only to replace an existing binding's grants or lifetime.

For GitHub, setup matches exact repository and owner names by default.
To use immutable IDs, pass both `--owner-id` and `--repo-id`. Keep existing
ID-based trust intact.

For custom rules, see `lim workload-identity setup PROVIDER --help` for that
issuer's claims and examples. `--provider-condition` replaces the tenant rule.
`--condition` replaces the entire workload rule, including repository and
branch checks. Keep all intended restrictions in the CEL expressions. Generic
OIDC requires both rules. Review both conditions in the dry run before saving.

Show the user both ways to set the repository variable `LIMRUN_BINDING_ID`.
Do not run `gh` or edit GitHub settings for them.

- **GitHub CLI**. Show the `gh variable set` command from `instructions.step`
  with the repository and binding ID filled in.
- **GitHub UI**. In the repository, open **Settings → Secrets and variables →
  Actions → Variables**. Add or edit `LIMRUN_BINDING_ID` using the binding ID
  as the value.

Show the workflow from `instructions.code`. To print the steps again, run
`lim workload-identity binding instructions BINDING_ID`. Close the setup
shell when finished.

The job needs `id-token: write` and `LIMRUN_WORKLOAD_IDENTITY_BINDING_ID`
set to `${{ vars.LIMRUN_BINDING_ID }}`. Leave explicit token sources and
`LIM_API_KEY` unset. The CLI requests and renews GitHub tokens automatically.
Run `lim whoami --json` in the job to verify the organization and grants.

For a job with a rotating OIDC token file, use the following commands. Omit
`--api-key` and unset `LIM_API_KEY` because an explicit key takes precedence.
The CLI exchanges the workload token for short-lived access and reads the
file again on renewal. The CLI and TypeScript and Go SDKs keep an ephemeral
signing key in memory and sign each request with DPoP. Let the client perform
the exchange and renewal. Never copy its access token into `LIM_API_KEY` or log
the `DPoP` or `Authorization` headers. A job needs no `lim login` or saved session.
Check the organization and permissions before use.

```bash
export LIMRUN_WORKLOAD_IDENTITY_TOKEN_FILE=/var/run/identity/token
export LIMRUN_WORKLOAD_IDENTITY_BINDING_ID=binding_REPLACE_ME
lim whoami --json
```

TypeScript also accepts `new Limrun({ workloadTokenFile, bindingId })`.
A delegated token expires no later than the credential used to create it.

### Access an external service from a Limrun instance

Configure the service to trust the Limrun issuer and restrict the audience
and subject to your workload. On supported instances, grant
`idtoken:*:create` at creation, for example
`lim xcode create --permission 'idtoken:*:create'`. This choice is fixed
for the instance. Inside the workload, read the token from the path in
`LIMRUN_IDENTITY_TOKEN_FILE` when exchanging it at the external service.
Read the file again for each exchange so rotation takes effect. Never print
the token or use it as a Limrun API key.

## Create and revoke with the CLI

```bash
lim access-token create \
  --permission "ios:$INSTANCE_ID:stream" \
  --ttl-seconds 900 \
  --json
```

Use `control` for runtime control. Repeat `--permission` to combine grants,
for example an asset read permission and `device:*:install`.

The JSON response includes `id`, `token`, `permissions`, and `expiresAt`.
Save `id` for revocation and pass `token` to the intended client.
`--quiet` prints only the token; `--quiet --json` keeps the JSON response.

```bash
lim access-token revoke "$TOKEN_ID"
# Or pass the token itself:
lim access-token revoke "$ACCESS_TOKEN"
```

CLI revocation accepts the returned ID or the `lim_st_...` token value. It
extracts the token's JWT `jti` and sends only that ID, authenticated with your
API key or login. Tokens without a `jti`, including `status.token` and
`status.streamToken`, cannot be revoked this way. Output contains the resolved
ID, not the supplied token. Repeating a revoke call is safe. A failed request
is not confirmation of revocation.

## TypeScript SDK

```ts
import Limrun from '@limrun/api';

const lim = new Limrun(); // Reads LIM_API_KEY.
const access = await lim.accessTokens.create({
  permissions: [`xcode:${instance.metadata.id}:all`],
  ttlSeconds: 900,
});

// Give the build client instance.status.apiUrl and access.token.
// When the credential is no longer needed:
await lim.accessTokens.revoke(access.id);
```

The SDK revoke method takes an ID. Use `accessTokens` and `permissions` in new integrations. For REST, the matching
routes are `POST /v1/access_tokens` and `DELETE /v1/access_tokens/{id}`;
authenticate with the API key in the Authorization Bearer header.

## Lifetime and revocation

Tokens created with an API key or CLI login default to one hour.
`--ttl-seconds` and `ttlSeconds` accept integers from 1 through 14,400.

Revocation affects the individual token after propagation. It leaves the
parent credential, previously issued children and running instances intact.
Use short lifetimes and close active sessions separately.
