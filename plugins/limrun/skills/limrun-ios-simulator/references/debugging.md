# Debugging

## App performance

`lim ios perf` reads the CPU and memory of the apps you installed, the figures
Xcode's debug gauges show, and exits. The instance samples every running app
once a second and keeps the last ten minutes, so the command answers at once
and lists an app that stopped in that time as stopped. System apps are not
measured. CPU counts one busy core as 100%, and memory is the app's physical
footprint.

```bash
lim ios perf                                 # each app now: CPU, memory, peak, threads, busiest threads
lim ios perf --app <bundle-id> --since 2m    # average and highest CPU, highest memory over 2 minutes
lim ios perf --since 5m --json               # the summary plus every sample, for scripts
lim ios perf --follow                        # stream one line per app per second
```

Check performance after a change that might slow the app down or hold on to
memory: run the flow, then compare a `--since` summary with one from before the
change. The figures come from the Mac that runs the simulator, which has no iOS
memory limit, so compare the app with its own earlier numbers rather than with
a device's budget.

To keep the samples of a whole test run, create the instance with
`lim ios create --perf` and list the saved files with `lim ios perf-captures`.

## Debugging with LLDB

`lim ios lldb` attaches LLDB to a running app. LLDB runs next to the simulator,
so it works from Linux, and the arguments after `--` go to `lldb` unchanged.
The app must be a debug build, because LLDB needs the `get-task-allow`
entitlement that Xcode adds to those, and it must already be running.

```bash
# One-shot: run the commands, print the output, exit
lim ios lldb --bundle-id <bundle-id> -- --batch -o "bt all" -o "frame variable"

# Symbols in a separate .dSYM: upload and load them first
lim ios lldb --bundle-id <bundle-id> --dsym ./MyApp.app.dSYM -- --batch \
  -o "breakpoint set -f ContentView.swift -l 42" -o "continue" -o "frame variable"

# A script on standard input, for when a failing command must not end the run
printf 'bt\nframe variable\n' | lim ios lldb --bundle-id <bundle-id>
```

An app that `lim xcode build` installed on an attached simulator needs no
`--dsym`: the Xcode instance sends the build's debug symbols to the simulator
when the session starts, so file and line breakpoints and `frame variable`
work right after the build. This covers the latest successful build of the
workspace's Xcode instance. If a later build failed, build again first. Use
`--dsym` for an app built anywhere else, and for Bazel builds.

Always pass `--batch` unless you feed standard input: without it the session
waits for input until the input ends. In batch mode LLDB stops at the first
failing command, and `continue` waits until the app stops again, so trigger
the code path from another command (`lim ios tap`, `lim ios open-url`) while
the session waits. The app keeps running after LLDB detaches.

A simulator runs one LLDB session at a time. Backtraces, breakpoints,
stepping, `frame variable`, Objective-C expressions and Python scripting work.
Swift expression evaluation (`expr`, and `po` on Swift values) is not
available yet; read Swift values with `frame variable`.
