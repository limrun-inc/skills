# Play Console resource actions

`lim android play auth` is the login action. Resource actions are siblings, for
example `lim android play publish`. Use the action's `--help` for required
flags. Results are JSON. Never print credential files into the conversation.

## Play API actions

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
