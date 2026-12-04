# Store resource actions

`lim ios apple auth` and `lim android play auth` are login actions. Resource
actions are siblings, for example `lim ios apple list-bundle-ids` and
`lim android play publish`. Use the action's `--help` for required flags.
Results are JSON. Never print credential files into the conversation.

## Apple sessions and IDs

Portal and App Store Connect actions need an Apple session; a saved API key
cannot authorize them. The first action, or `lim ios apple auth`, asks the user
for the password and verification code in a terminal. The session then stays
open for 15 minutes on that computer, so later `lim ios apple` actions there run
without prompting, including from a non-interactive shell. After 15 minutes the
next action asks again. If an action fails because Apple sign-in requires an
interactive terminal, ask the user to run `lim ios apple auth` in their own
terminal on the same computer, then retry. A session on the user's computer
does not reach a remote sandbox.

Pass `--team-id` when the account has several teams, since a non-interactive
shell cannot show the team prompt. `--account` with a different Apple Account
signs in again as that account. Read-only actions do not mint API keys. Local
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
| App Store Connect API keys | `list-api-keys`, `create-api-key`, `download-api-key`, `ensure-api-key` |
| App Store Connect accounts and apps | `get-issuer-id`, `get-provider-id`, `list-vendor-numbers`, `find-app`, `create-app`, `ensure-app` |
| Local signing material | `generate-signing-key`, `export-certificate-p12` |

`ensure-app` and `ensure-app-group` reuse an existing matching resource. The
certificate and API-key ensure actions, and `save-profile`, save the credential in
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
`download-developer-key` and `download-api-key` refer to different Apple key types.

`generate-signing-key` writes a PKCS8 DER key with `--private-key-output` and a
PEM CSR with `--csr-output`. Pass the CSR to `create-certificate --csr`, then use
`download-certificate` for the DER certificate. `export-certificate-p12` combines
those local files and reads the password from `--password-file`. `inspect-profile
--file` reads a local profile. These operations need no Apple session.

## Play resources

API actions run on the user's computer: they read the saved Play login from secret
storage and refresh it there, or accept `--access-token-file` as an explicit
override. `--secret-name` selects a login saved under another name. `refresh-auth --output` writes a short-lived access token to
a new private file when another tool needs one. Never expose that token in chat.

`publish --asset-name NAME --package-name PACKAGE` uploads an already signed AAB
from Limrun Asset Storage. `--asset-id` is an alternative to `--asset-name`.
The app must exist and its registered upload key must match. Publishing replaces
the target track's releases. The default is `internal`; `--track production`
requires an explicit `--release-status draft|completed`. Choose the status that
matches the user's requested rollout; do not infer production release approval
from a request to authenticate or prepare an artifact.

`enroll-signing` uses an experimental, undocumented Google API
that has not been verified end to end with an approved client. Google must
approve the OAuth client for either `https://www.googleapis.com/auth/play_console`
or `https://www.googleapis.com/auth/playdeveloperapp`. Request the approved one
with `lim android play auth --client-config PATH --console-scope SCOPE`.
The normal `androidpublisher` scope is not sufficient for this action.

Create the app in Play Console first. For `enroll-signing`, use the existing app's
numeric `--developer-id` and `--app-id`, not its package name. If an outcome is
unknown, inspect Play Console before repeating the mutation. Enrollment does
not publish a release.

`generate-keystore --application-id PACKAGE` saves the app's upload key as the
secret `PACKAGE/ANDROID_UPLOAD_KEY`, the key `lim gradle build --sign` uses, and
refuses to replace an existing one. `export-keystore --application-id PACKAGE
--output upload.p12 --credentials-output credentials.json` exports that key and
its passwords/alias to new private files, for example to enroll it in Play App
Signing. This does not register or reset Google's upload key. For an existing app,
keep its registered upload key: save it once with the Gradle `--keystore` flags
and `--save-key`, as described by `limrun-gradle` or the
[signing guide](https://docs.limrun.com/docs/android/sign-and-publish).
`lim android play secrets --application-id PACKAGE` shows whether the key exists.
