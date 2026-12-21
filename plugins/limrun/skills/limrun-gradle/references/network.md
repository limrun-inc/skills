# Private dependencies and networks

## Private dependency credentials

For private GitHub dependencies, connect the Limrun GitHub App under **Secrets**
in the console. Choose only the repositories the build needs. For an owner named
`acme`, run `lim gradle create --permission 'secret:name/github-acme:read'`
and use HTTPS clone URLs. Git requests a short-lived token for each repository.
To run GitHub CLI commands, bind the connection with
`--env-from-secret GH_TOKEN=github-acme`.

For other registries, bind an organization secret to the environment
variable your project reads or supply a complete configuration file.
If the secret doesn't exist, create it with its initial value in CLI 0.78.2
or later. Choose the command that matches your input.

```bash
printf %s "$NPM_TOKEN" | lim secret create packages/npm --stdin
lim secret create packages/npmrc --file ./ci.npmrc
```

Use one input per secret. A value argument also works but can appear in
shell history. Values must be nonempty and at most 64 KiB. You need
permission to create the secret and write its value. An existing name
stops creation without changing the value. If creation succeeds but the
write fails, retry with the ID from the error, for example
`lim secret write "$SECRET_ID" --file ./ci.npmrc`.

Bind the secret by name for one build or save the binding for later builds.

```bash
lim gradle build . --env-from-secret NPM_TOKEN=packages/npm
lim gradle build . --file-from-secret '~/.npmrc=packages/npmrc'
lim gradle set file-from-secret '~/.npmrc=packages/npmrc'
lim gradle set file-from-secret --unset '~/.npmrc'
```

Quote the destination to expand `~` in the sandbox. The workload reads the
secret with delegated permission. It creates a private file and refuses to
overwrite an existing file. Per-command files disappear when remote execution
ends. Saved bindings refresh on the next command. Use one source per path.
Avoid printing secret contents when diagnosing a failed install.


Copy existing credential files with `--additional-file`, also supported by `sync`:

```bash
lim gradle build . \
  --additional-file "$HOME/.npmrc=~/.npmrc" \
  --additional-file "$HOME/.netrc=~/.netrc"
```

Remote `~/` targets the sandbox home; other destinations are workspace-relative.
Repeat the flags on later syncs to retain the files. Pass `--env` for environment
variables referenced by the configuration.

## Reach the user's cloud

To reach the user's AWS, Google Cloud or Azure without a stored key, create the
sandbox with `--enable-identity-token` (it can't be added later), then
point the cloud SDK at its token. The sandbox fills in the quoted reference:

```bash
lim gradle setenv AWS_ROLE_ARN=arn:aws:iam::ACCOUNT_ID:role/ROLE_NAME AWS_WEB_IDENTITY_TOKEN_FILE='$LIMRUN_IDENTITY_TOKEN_FILE'
```

Setup: [Identity tokens](https://docs.limrun.com/access/identity-tokens).

## Private networks

When a Maven repository or the Gradle build cache is reachable only inside the
user's network or VPN, name a private tunnel. An organization admin creates it in
the console under Network, and `lim tunnel run` keeps its connector running on a
machine inside that network:

```bash
lim gradle build . --tunnel corp-network
```

`lim gradle create`, `build`, `sync`, and `run` accept `--tunnel`; it cannot be
combined with `--id`. The sandbox becomes ready once the tunnel attaches, and
`build`, `sync`, and `run` reuse the last sandbox only when it names the same
tunnel. Builds and commands reach the tunnel's hosts through an HTTP proxy:
Gradle and its wrapper through JVM proxy properties in `GRADLE_OPTS`, and curl,
npm, and git through `HTTPS_PROXY`. A proxy the build sets itself, through
`--env` or `systemProp` in `gradle.properties`, takes precedence. Connections
that ignore proxy settings, such as JDBC or git over SSH, never reach the tunnel.
