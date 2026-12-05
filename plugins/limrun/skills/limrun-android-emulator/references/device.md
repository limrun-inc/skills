# Device tools

## App performance

`lim android perf` reads the CPU and memory of the apps you installed and
exits. The instance samples the main process of every running app once a
second and keeps the last ten minutes, so the command answers at once and lists
an app that stopped in that time as stopped. Preinstalled apps are not
measured. CPU counts one busy core as 100%, and memory is the app's anonymous
and shared memory in RAM plus swap.

```bash
lim android perf                                    # each app now: CPU, memory, peak, threads, busiest threads
lim android perf --app com.example.app --since 2m   # average and highest CPU, highest memory over 2 minutes
lim android perf --since 5m --json                  # the summary plus every sample, for scripts
lim android perf --follow                           # stream one line per app per second
```

Check performance after a change that might slow the app down or hold on to
memory: run the flow, then compare a `--since` summary with one from before the
change. An instance created before app performance shipped reports that its
runtime predates it; create a new instance to measure.

To keep the samples of a whole test run, create the instance with
`lim android create --perf` and list the saved files with
`lim android perf-captures`.

## Full logcat and interactive adb over the tunnel

Full-device logcat and anything interactive (Android Studio, scrcpy,
streaming) go through plain `adb` over the CLI's tunnel. Start the tunnel in
a background shell and keep it alive:

```bash
lim android connect        # prints "Tunnel started on 127.0.0.1:<port>."
```

`connect` runs `adb connect` for you (use `--adb-path` if adb isn't on PATH).
The printed `127.0.0.1:<port>` is the device serial; pass it with `-s` to
every adb call (`adb devices` also lists it):

```bash
SERIAL=127.0.0.1:<port>
adb -s $SERIAL logcat -d | tail -100    # dump recent full-device logs, don't stream into context
```

The tunnel lives and dies with the process that started it: when that shell
exits, `adb devices` shows the serial as `offline` while the instance keeps
running. Just run `lim android connect` again to get a new tunnel (the port
changes each time). Stale offline serials are harmless; `adb disconnect`
clears them.

## Simulate the microphone with an audio file

For voice-driven flows (assistants, speech-to-text, audio calls), play a local
audio file as the emulator's microphone. The app hears the audio through its
normal capture pipeline:

```bash
lim android play-on-microphone ./fixtures/command.wav          # loops by default
lim android play-on-microphone ./fixtures/command.mp3 --once
```

WAV and MP3 work. The file is pushed over adb, so this command needs a local
`adb` binary (`--adb-path` if it's not on PATH) and opens its own short-lived
tunnel. Camera injection is iOS-only; for camera-driven test flows use
**limrun-ios-simulator**.
