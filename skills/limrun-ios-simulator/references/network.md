# Network and traffic

## Reaching services on the local machine

Destination tunnels let an iPhone simulator app keep calling its normal
destinations while the CLI dials them from the machine running `lim`. Select
exact `localhost:port` or literal `IP:port` destinations, or domains that only
your machine or VPN can reach:

```bash
lim ios tunnel \
  --id <ios-instance-id> \
  --selector localhost:3000 \
  --selector localhost:8081 \
  --selector "*.staging.example" \
  --detach
```

Use the app's normal URLs, such as `http://localhost:3000`. Declaring
`localhost:3000` also captures loopback forms such as `127.0.0.1:3000` and
`[::1]:3000`, plus `[::ffff:127.0.0.1]:3000`. Domain selectors (exact
`api.corp.example` or label-bound wildcard `"*.staging.example"`) are
intercepted on the simulator and dialed from your machine whether or not the
name resolves on public DNS, so your DNS and VPN apply. Apps that resolve DNS
themselves over HTTPS bypass domain interception.
A tunnel carries TCP only: up to ten exact selectors and 64 domain selectors,
ports 1-65535 except 53; CIDRs and UDP are not supported. Start the tunnel
before launching the app or opening the page: connections opened earlier keep
their original route, so relaunch the app if it connected first.

One instance accepts one active destination tunnel, and its selector set is
immutable. To add or remove a destination, stop the tunnel and start it again
with the complete selector list:

```bash
lim ios tunnel status --id <ios-instance-id> --json
lim ios tunnel stop --id <ios-instance-id>
```

If the simulator attempts a route while its local service is stopped, the
tunnel remains active and reports `connection_refused`; restart the service
without recreating the simulator or tunnel.

### Inspect HTTP traffic, capture HAR, persist a network log

Inspection is on by default: every HTTP and HTTPS request through the tunnel
is decoded, printed as one summary line per request (in the tunnel log file
when detached), and shown live in the console's network panel.

```bash
lim ios tunnel --selector "*.api.example" --har ./traffic.har --detach   # write HAR 1.2 with bodies
lim ios tunnel --selector "*.api.example" --persist --detach             # network log survives the instance
```

`--persist` uploads a body-inclusive network log as a session artifact when
the tunnel stops or the instance terminates; it appears on the instance's
session page in the console with a HAR download (default lifetime 3 days,
`--ttl <seconds>` up to 30 days). HTTPS is decoded with a simulator-trusted
CA, so **apps with certificate pinning fail through inspected selectors**:
leave the pinned host out of the selectors or pass `--no-inspect` to keep TLS
end to end (no summaries, HAR, or persistence).

## Reaching services in a private network through a private tunnel

An organization can run a private tunnel: a connector inside its network,
created by an admin with `lim tunnel create` or in the console (Network) and
run with `lim tunnel run`, that serves every instance naming it. When the user names one, pass it at
create time instead of starting a tunnel yourself:

```bash
lim ios create --tunnel <tunnel-name>
```

The app reaches the tunnel's selectors, such as `localhost:3000` or
`*.internal.example`, at those addresses. They resolve on the connector's
machine, not on yours. The tunnel takes the instance's one destination
tunnel, so do not start or stop `lim ios tunnel` on it.

Every HTTP and HTTPS request the tunnel inspects carries
`Limrun-Instance-Id: <ios-instance-id>`, so the service behind a shared tunnel
can tell your instances apart. To tag requests with your own values, such as a
test run ID, add `--tunnel-header` (repeatable):

```bash
lim ios create --tunnel <tunnel-name> --tunnel-header 'X-Run-Id: <run-id>'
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
lim ios create --tunnel <tunnel-name> --tunnel-header-from-secret 'Authorization=name/<secret>'
```

Creation checks the tunnel and fails when it is not usable:

- `tunnel <name> does not exist`: the name is wrong or the tunnel was not
  created. Ask the user for the right name.
- `tunnel <name> is offline`: no connector is running. Ask the user to
  start it.
- `did not attach within 30s`: the connector cannot attach the instance.
  Ask the user to check the connector's output.

Retrying the create in a loop does not help in any of these cases.

The tunnel's token belongs on the connector's machine. Never ask the user to
paste it into the conversation.

## Send all device traffic through a proxy

Tunnels carry only declared destinations; there is no catch-all selector. When
the user wants all traffic, Safari included, to leave through their proxy (for
example a recording proxy), point the simulator's system proxy at a proxy the
tunnel reaches. Tunnel inspection passes requests meant for the proxy through as
sent.

```bash
lim ios tunnel --selector localhost:3128 --detach --id <ios-instance-id>
lim ios proxy set localhost:3128 --id <ios-instance-id>
# later, before stopping the tunnel:
lim ios proxy clear --id <ios-instance-id>
```

With a private tunnel whose selector is the proxy, only `lim ios proxy set` is
needed. A proxy elsewhere in the user's network works the same way:
`--selector proxy.example.internal` and `lim ios proxy set
proxy.example.internal:3128`. Requests to `localhost` stay direct. New
connections use the proxy at once; apps keep connections they opened before
until relaunched. `lim ios proxy clear` restores the previous settings.

## Trust a CA certificate

Add a PEM CA certificate to the simulator's trusted roots, for example the CA
of the user's recording proxy, so the proxy can read HTTPS traffic:

```bash
lim ios ca add ./proxy-ca.pem --id <ios-instance-id>
```

Safari and apps trust it on their next connection, with no restart, for the
life of the instance. Only one CA certificate per file; leaf certificates are
rejected. Apps that pin certificates, and the simulator's Apple services,
still reject it. To look at the app's traffic without a proxy of the user's
own, use tunnel inspection (above) instead.

## Block domains

Keep the simulator's browser and apps away from sites, for example so an agent
driving the app cannot wander off to social networks. A blocked name does not
resolve on the device. Each entry is an exact name or a `*.` wildcard that
covers subdomains but not the name itself, so a whole site takes both entries.
Quote wildcards. Blocking needs `lim` 0.53.0 or later. Block from creation, so
the first page is already blocked:

```bash
lim ios create --blocked-domain facebook.com --blocked-domain '*.facebook.com'
```

On a running instance, edit the blocklist one change at a time:

```bash
lim ios blocklist add instagram.com '*.instagram.com' --id <ios-instance-id>
lim ios blocklist remove instagram.com --id <ios-instance-id>   # '*.instagram.com' stays
lim ios blocklist list --id <ios-instance-id>
lim ios blocklist clear --id <ios-instance-id>                  # unblock everything
```

URLs, IP addresses, ports, and international names are refused with the name
to send instead; paths cannot be blocked. Safari and apps that already hold a
connection keep it until relaunched. Apps that resolve names over HTTPS
themselves, or connect to IP addresses, are not blocked. A blocked name wins
over a tunnel selector for the same name. Apple Watch simulators cannot block
domains.
