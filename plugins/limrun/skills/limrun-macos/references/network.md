# Network, secrets and cloud access

## Networking

```bash
lim macos forward 3000              # localhost:3000 -> port 3000 in the VM
lim macos forward 8080:3000
lim macos tunnel --selector localhost:8000 --selector "*.corp.example" --detach
lim macos tunnel status
lim macos tunnel stop
lim macos ca add ./proxy-ca.pem
```

- `forward` reaches a server inside the VM. The server must listen on
  `127.0.0.1`, `::1` or all interfaces. It backgrounds and prints a PID; TCP only.
- `tunnel` lets code in the VM reach services on this machine: `localhost:port`
  and `IPv4:port` selectors keep their addresses in the VM, domain selectors are
  dialed from here. HTTP(S) is inspected by default (`--no-inspect` relays
  untouched; `--har <path>` saves traffic). The first inspected tunnel shows a
  trust dialog on the screen for a few seconds. Start the tunnel before the app
  connects; earlier connections keep their route.
- `ca add` trusts a PEM CA system-wide; macOS's confirmation dialog is answered
  automatically and shows briefly.

## Read a secret inside the instance

Grant only the secret the command needs. With `lim` 0.78.4 or later installed
in the guest, save the value to a new private file so it stays out of logs.

```bash
lim macos create --permission 'secret:name/packages/npm-token:read'
lim macos run -- lim secret read packages/npm-token --output npm-token
```

The guest uses its instance role without a login. An explicit `--api-key` or
`LIM_API_KEY` inside the guest overrides that role. Remove the file after use.

## Reach the user's cloud

To reach the user's AWS, Google Cloud or Azure without a stored key, create the
instance with `--enable-identity-token` (it can't be added later), then
point the cloud SDK at its token. The instance fills in the quoted reference:

```bash
lim macos setenv AWS_ROLE_ARN=arn:aws:iam::ACCOUNT_ID:role/ROLE_NAME AWS_WEB_IDENTITY_TOKEN_FILE='$LIMRUN_IDENTITY_TOKEN_FILE'
```

Setup: [Identity tokens](https://docs.limrun.com/access/identity-tokens).
