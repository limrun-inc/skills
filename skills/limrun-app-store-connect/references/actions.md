# App Store Connect resource actions

`lim ios apple auth` signs in and changes nothing. Resource actions are siblings, for
example `lim ios apple list-bundle-ids`. Use the action's `--help` for required
flags. Results are JSON. Never print credential files into the conversation.

## Apple sessions and IDs

Portal and App Store Connect actions need an Apple session; a saved API key
cannot authorize them. The first action, or `lim ios apple auth`, asks the user
for the password and verification code in a terminal. The session then stays
open for 15 minutes on that computer, so later `lim ios apple` actions there run
without prompting from any shell of the same user, including the agent's
non-interactive shell. After 15 minutes the next action asks again. If an action fails because Apple sign-in requires an
interactive terminal, ask the user to run `lim ios apple auth` in their own
terminal on the same computer, then retry. A session on the user's computer
does not reach a remote sandbox.

Pass `--team-id` when the account has several teams, since a non-interactive
shell cannot show the team prompt. `--account` with a different Apple Account
signs in again as that account. Only `create-api-key` creates API keys; signing in and read-only actions do not. Local
signing and profile inspection do not require login.

Use opaque record IDs returned by list/create actions for `--id` and assignments.
A bundle string such as `com.example.app` belongs in `--bundle-id`, not `--id`.
Supported portal actions accept `--platform ios|mac`. This chooses Apple's portal
namespace, not a simulator platform. App Store Connect actions select the chosen
team's provider before operating.

| Resource | Actions after `lim ios apple` |
|---|---|
| Teams and agreements | `list-teams`, `list-pending-agreements` |
| Bundle IDs | `list-bundle-ids`, `create-bundle-id`, `get-bundle-id`, `rename-bundle-id`, `delete-bundle-id`, `update-app-service` |
| App Groups | `list-app-groups`, `create-app-group`, `ensure-app-group`, `delete-app-group`, `assign-app-groups` |
| iCloud containers | `list-cloud-containers`, `create-cloud-container`, `assign-cloud-containers` |
| Merchant IDs | `list-merchant-ids`, `create-merchant-id`, `delete-merchant-id`, `assign-merchant-ids` |
| Merchant domains | `list-merchant-domains`, `register-merchant-domain`, `download-merchant-domain-verification`, `verify-merchant-domain`, `delete-merchant-domain` |
| Wallet pass type IDs | `list-pass-type-ids`, `create-pass-type-id`, `delete-pass-type-id` |
| Website push IDs | `list-website-push-ids`, `create-website-push-id`, `delete-website-push-id` |
| Devices | `list-devices`, `register-device`, `enable-device`, `delete-device` |
| Certificates | `list-certificates`, `create-certificate`, `download-certificate`, `delete-certificate`, `ensure-certificate` |
| Provisioning profiles | `list-profiles`, `create-profile`, `get-profile`, `regenerate-profile`, `download-profile`, `delete-profile`, `save-profile`, `inspect-profile` |
| Developer service keys | `list-developer-keys`, `create-developer-key`, `get-developer-key`, `download-developer-key`, `revoke-developer-key` |
| App Store Connect API keys | `list-api-keys`, `create-api-key`, `revoke-api-key` |
| App Store Connect accounts and apps | `get-issuer-id`, `get-provider-id`, `list-vendor-numbers`, `find-app`, `create-app`, `ensure-app` |
| Local signing material | `generate-signing-key`, `export-certificate-p12` |

`ensure-app` and `ensure-app-group` reuse an existing matching resource. The
`ensure-certificate`, `create-api-key` and `save-profile` save the credential in
the organization's secret storage and return only the secret name. List what is
saved with `lim ios apple secrets`; its `usage` field gives the build flag, such as
`--certificate-secret TEAM/DISTRIBUTION` or `--provisioning-profile-secret TEAM/UUID`.
For creation after a timeout or uncertain error, inspect the account before
repeating a mutation. Do not repeat creation merely because a later step failed.

## Capabilities and assignments

Before adding an assignment, read `get-bundle-id` and preserve existing IDs.
`assign-app-groups`, `assign-cloud-containers`, and `assign-merchant-ids` send the
complete desired set through repeated `--resource-id` flags. They require an
explicit `--clear` to remove all assignments. They do not enable capabilities.

`update-app-service --id APP_ID --feature-type APG3427HIY --feature-value true`
enables App Groups; use Apple's `push` feature type for push notifications.
The values `true` and `false` become booleans; other values remain strings.
After changing capabilities or assignments, create or regenerate every affected
profile. For development or ad hoc regeneration, include every device to retain
with repeated `--device-id` flags. These operations do not infer desired devices.

## Signing material

Private downloads require `--output`, create files with mode `0600` on Unix,
and refuse existing destinations. Apple private keys may be downloadable only
once. Keep the resulting file; do not delete it to retry a completed download.
`download-developer-key` is for developer service keys such as APNs; App Store
Connect API keys go straight to secret storage with `create-api-key`.

`generate-signing-key` writes a PKCS8 DER key with `--private-key-output` and a
PEM CSR with `--csr-output`. Pass the CSR to `create-certificate --csr`, then use
`download-certificate` for the DER certificate. `export-certificate-p12` combines
those local files and reads the password from `--password-file`. `inspect-profile
--file` reads a local profile. These operations need no Apple session.
