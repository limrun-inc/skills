# Tests

## Run tests (XCTest)

`lim xcode test` builds the scheme's test targets on the sandbox, runs them on
an attached simulator (unit and UI targets alike), and streams one line per
test case. The exec exits non-zero when any test fails, so it works as a CI
gate.

```bash
lim xcode test .
lim xcode test ./MyProject --scheme MyApp
```

It auto-acquires a simulator-backed target like `lim xcode build --ios` and
reuses the instances on repeat runs, so iterating is fast. The scheme must
have a test action configured (shared schemes from Xcode have one when the
project has test targets). `--xcode-version 27` builds the tests with that
major's GA (`27.1` selects the beta); the simulator keeps the fleet default
runtime, so the run warns and proceeds (runtime-dependent failures are possible).

`--model` (`iphone`, `iphone-se`, `iphone-17e`, `iphone-duo`, `ipad`) and
`--os-version` (`17`, `18`, `26`, `27`) choose the simulator the run creates; iPhone
runs all four versions, iPad runs 26 and 27, the others run 27. Either flag creates a fresh sandbox and simulator instead
of reusing the last ones, and neither combines with `--id` or `--build-only`:

```bash
lim xcode test . --model ipad --os-version 27
```

Select a subset with xcodebuild's identifier format:
`Target[/Class[/method]]` for XCTest, `Target/Suite[/test()]` for Swift
Testing. Repeat the flag for multiple entries. The two flags are mutually
exclusive:

```bash
lim xcode test . --only-testing MyAppTests/LoginTests/testValidLogin
lim xcode test . --only-testing MyAppTests/CartSuite
lim xcode test . --only-testing 'MyAppTests/CartSuite/addsItem()'
lim xcode test . --skip-testing MyAppUITests
```

A Swift Testing suite selects its nested suites too. A function needs its
parentheses, with argument labels for a parameterized test
(`addsItems(count:)`); without them it matches nothing. A selection that
matches nothing runs zero cases and still passes, so check the summary
counts. A bare target name selects or skips that whole target. An `--only-testing`
entry naming a target the build did not produce fails the run instead of
silently running everything.

Every enabled test plan configuration runs, and the plan's test timeouts and
repetitions apply. As in Xcode, a scheme launch argument splits at its spaces;
quote it in the scheme (`"value with spaces"`) to pass it as one argument.

A failed case prints its first failure as `file:line: message`, with the file
relative to the synced project; a failure without a location (a crash) shows
only the message. For machine consumption, `--json` streams the raw per-case
events as NDJSON (failed cases carry `failureMessage`, `failureFile` and
`failureLine`) and ends with a `{"exitCode": N}` record:

```bash
lim xcode test . --json > results.ndjson
```

`--build-only` compiles the test targets without acquiring a simulator; the
products stay on the sandbox for a later run.

`--result-bundle <path>` downloads the run's `.xcresult` to a local path that
must not exist yet, also when tests fail. `--coverage` builds with code coverage
and collects it into the bundle, so a test run with `--coverage` needs
`--result-bundle` too. These flags and `--without-building` need `lim` 0.53.0 or
later. With `--json`, the exit record carries `resultBundle`, the absolute local
path:

```bash
lim xcode test . --result-bundle Tests.xcresult --coverage
```

The bundle holds each test's result, the attachments tests add, and for a
failed UI test the app's UI hierarchy; it has no screen recording of a failed
test. Reading it needs the tools of Xcode 16.3 or later
(`xcrun xcresulttool get test-results summary --path <bundle>`,
`xcrun xccov view --report --json <bundle>`), which exist only on macOS.

Without a Mac, run those tools on the Xcode sandbox. Save the bundle inside the
project directory, so the sync of `lim xcode run` uploads it, and run the tool
on the same relative path:

```bash
lim xcode run --quiet --include '\.xcresult' -- xcrun xcresulttool get test-results summary --path Tests.xcresult > summary.json
lim xcode run --quiet --include '\.xcresult' -- xcrun xccov view --report --json Tests.xcresult > coverage.json
```

`--quiet` keeps the CLI's progress lines out of stdout, and the command exits
with the tool's exit code. `--include '\.xcresult'` syncs a bundle that
`.gitignore` excludes. Pass it on every call, because a sync without it removes
the bundle from the sandbox again, and match an ignored parent directory too
(`--include '^out(/|$)'` for `out/Tests.xcresult`). Ignore the
`CoreSimulatorService connection became invalid` line that `xccov` prints to
stderr on the sandbox. To keep a directory a tool wrote there, such as exported
attachments or a merged bundle, zip it with
`lim xcode run --quiet --no-sync -- ditto -c -k <dir> <dir>.zip`, download it
with `lim xcode pull-file <dir>.zip`, and unpack it with
`unzip -q <dir>.zip -d <dir>`.

`--without-building` reruns the tests the sandbox last built for testing,
without syncing or building. It takes no project path and rejects the build,
sync and simulator flags; it accepts the selection, `--result-bundle` and
`--coverage` (which needs products built with `--coverage`). Use it to rerun a
failed test, or to split a suite into one run and one bundle per class. A
rerun never creates a sandbox: it uses the last one, or the one `--id` names,
which must then have a simulator attached:

```bash
lim xcode test . --only-testing MyAppUITests/LoginTests --result-bundle Login.xcresult --coverage
lim xcode test --without-building --only-testing MyAppUITests/CartTests --result-bundle Cart.xcresult --coverage
```

One run, build included, can take up to one hour, so split a longer suite into
several reruns; `xcrun xcresulttool merge A.xcresult B.xcresult --output-path
All.xcresult` combines their bundles, on a Mac or through `lim xcode run` on
the sandbox (see "Run project commands" in SKILL.md). A rerun fails with `no test
products to rerun` when nothing is built for testing yet, or after a later
build, another synced project or an Xcode switch; run `lim xcode test` without
the flag again.

If UI tests fail at the very first interaction on an instance that has run
many suites back to back, prefer fresh instances with
`--inactivity-timeout 30m` on the next run.
