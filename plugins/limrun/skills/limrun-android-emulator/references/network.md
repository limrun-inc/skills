# Network and traffic

## Shape network bandwidth

Test slow-network behavior by capping the instance's Wi-Fi bandwidth:

```bash
lim android set-wifi-bandwidth --down-kbps 1000 --up-kbps 500
lim android set-wifi-bandwidth --down-kbps 0 --up-kbps 0       # 0 clears the limit
```

## Tunnel the app's traffic through your machine

When the app must reach a service only your machine can reach (a local dev
server, a VPN-only staging API), or you need to see its HTTP traffic, start a
destination tunnel. Only the destinations you select are rerouted through
the machine running `lim`; everything else leaves the instance directly.

```bash
lim android tunnel --selector localhost:8080 --detach --id <android-instance-id>
```

- An exact selector (`localhost:port` or `IP:port`, port >= 1024) becomes a
  listener on the emulator, also reachable as `10.0.2.2:<port>`; the app's
  connections to it land on your machine and are dialed there.
- Domain selectors (`api.example.com`, `"*.corp.example"`) are intercepted
  on the emulator and dialed from your machine, so your DNS and VPN apply.
  Apps that resolve DNS themselves over HTTPS bypass domain interception.
- Start the tunnel **before** launching the app: connections opened earlier
  keep their original route. One tunnel per instance; a second start fails.

As an agent, always pass `--detach`: it returns once the tunnel is READY and
keeps it alive in a background process. Manage it with:

```bash
lim android tunnel status --id <android-instance-id>   # state, per-selector binds, last dial failure
lim android tunnel stop --id <android-instance-id>
```

### Inspect HTTP traffic, capture HAR, persist a network log

Inspection is on by default: every HTTP and HTTPS request through the tunnel
is decoded, printed as one summary line per request (in the tunnel log file
when detached), and shown live in the console's network panel.

```bash
lim android tunnel --selector "*.api.example" --har ./traffic.har --detach   # write HAR 1.2 with bodies
lim android tunnel --selector "*.api.example" --persist --detach             # network log survives the instance
```

`--persist` uploads a body-inclusive network log as a session artifact when
the tunnel stops or the instance terminates; it appears on the instance's
session page in the console with a HAR download (default lifetime 3 days,
`--ttl <seconds>` up to 30 days). HTTPS is decoded with an emulator-trusted
CA, so **apps with certificate pinning fail through inspected domain
selectors**: leave the pinned host out of the selectors or pass
`--no-inspect` to relay bytes opaquely (no summaries, HAR, or persistence).

## Reach services in a private network through a private tunnel

An organization can run a private tunnel: a connector inside its network,
created by an admin with `lim tunnel create` or in the console (Network) and
run with `lim tunnel run`, that serves every instance naming it. When the user names one, pass it at
create time instead of starting a tunnel yourself:

```bash
lim android create --tunnel <tunnel-name>
```

The app reaches the tunnel's selectors at the addresses they name, and exact
selectors are also reachable as `10.0.2.2:<port>`. Selectors resolve on the
connector's machine, not on yours. Android instances attach only when every
exact selector uses port 1024 or higher. The tunnel takes the instance's one
destination tunnel, so do not start or stop `lim android tunnel` on it.

Every HTTP and HTTPS request the tunnel inspects carries
`Limrun-Instance-Id: <android-instance-id>`, so the service behind a shared
tunnel can tell your instances apart. To tag requests with your own values,
such as a test run ID, add `--tunnel-header` (repeatable):

```bash
lim android create --tunnel <tunnel-name> --tunnel-header 'X-Run-Id: <run-id>'
```

The headers are fixed at create time and replace any value the app sends for
the same name. Limrun stores their values with the instance, and the network
capture shows every added header's value as `[redacted]`; only
`Limrun-Instance-Id` stays readable. For a credential, use
`--tunnel-header-from-secret 'Name=name/<secret>'` (repeatable), which reads
the value from an organization secret so Limrun doesn't store it. The CLI
grants the instance read on the secret. SDK: `tunnelHeadersFromSecret`, with
`secret:<ref>:read` in `spec.role.permissions`.

```bash
lim android create --tunnel <tunnel-name> --tunnel-header-from-secret 'Authorization=name/<secret>'
```

Creation checks the tunnel and fails when it is not usable:

- `tunnel <name> does not exist`: the name is wrong or the tunnel was not
  created. Ask the user for the right name.
- `tunnel <name> is offline`: no connector is running. Ask the user to
  start it.
- `did not attach within 30s`: the connector cannot attach the instance, or
  an exact selector uses a port below 1024. Ask the user to check the
  connector's output, or to move the service to a port of 1024 or higher.

Retrying the create in a loop does not help in any of these cases.

The tunnel's token belongs on the connector's machine. Never ask the user to
paste it into the conversation.

## Send all device traffic through a proxy

Tunnels carry only declared destinations; there is no catch-all selector. When
the user wants all traffic to leave through their proxy (for example a
recording proxy), point the emulator's global HTTP proxy at a proxy the tunnel
reaches. Tunnel inspection passes requests meant for the proxy through as
sent. Use a port other than 8080 for a `localhost` proxy; the
emulator already uses 8080.

```bash
lim android tunnel --selector localhost:3128 --detach --id <android-instance-id>
lim android proxy set localhost:3128 --id <android-instance-id>
# later, before stopping the tunnel:
lim android proxy clear --id <android-instance-id>
```

With a private tunnel whose selector is the proxy, only `lim android proxy set`
is needed. A proxy elsewhere in the user's network works the same way:
`--selector proxy.example.internal` and `lim android proxy set
proxy.example.internal:3128`. While the proxy is set and the tunnel is down,
Chrome's requests fail instead of going direct. To read HTTPS in the proxy,
trust its CA (below).

## Trust a CA certificate

Add a PEM CA certificate to the emulator's trust stores, for example the root
of a private CA that signs the user's test servers:

```bash
lim android ca add ./my-ca.pem --id <android-instance-id>
```

Apps, WebViews, and Chrome trust it on their next connection, with no
restart, for the life of the instance. Only one CA certificate per file;
leaf certificates are rejected. Apps that pin certificates still reject it.
To look at the app's HTTP and HTTPS traffic, use tunnel inspection (above)
instead: it needs no CA of the user's own.

## Block domains

Keep the emulator's browser and apps away from sites, for example so an agent
driving the app cannot wander off to social networks. A blocked name does not
resolve on the device. Each entry is an exact name or a `*.` wildcard that
covers subdomains but not the name itself, so a whole site takes both entries.
Quote wildcards. Blocking needs `lim` 0.53.0 or later. Block from creation, so
the first page is already blocked:

```bash
lim android create --blocked-domain facebook.com --blocked-domain '*.facebook.com'
```

On a running instance, edit the blocklist one change at a time:

```bash
lim android blocklist add instagram.com '*.instagram.com' --id <android-instance-id>
lim android blocklist remove instagram.com --id <android-instance-id>   # '*.instagram.com' stays
lim android blocklist list --id <android-instance-id>
lim android blocklist clear --id <android-instance-id>                  # unblock everything
```

URLs, IP addresses, ports, and international names are refused with the name
to send instead; paths cannot be blocked. Chrome and apps that already hold a
connection keep it until relaunched. Apps that resolve names over HTTPS
themselves, or connect to IP addresses, are not blocked. A blocked name wins
over a tunnel selector for the same name.
