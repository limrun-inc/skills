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

The janky-frames column reads `3/30 (max 101ms)`: 3 of 30 frames were late, and
the slowest took 101 ms. It counts frames that Views and Compose draw, not those
of Flutter or games, and only while the app is on screen.

When memory grows, ask the running app where it went. Both commands need
`lim` 0.88.0 or later, and take the app on screen when `--app` is left out:

```bash
lim android perf-memory --app com.example.app                 # footprint, Java and native heaps, activities and views held
lim android perf-heap --app com.example.app -o leak.hprof     # the Java heap, for Android Studio or LeakCanary's shark-cli
```

To check for leaked activities, open and close the suspect screen a few times,
then compare "held" with "open" in `perf-memory`. More held than open suggests a
leak; confirm it with `perf-heap`, which collects garbage before it writes.
`perf-heap` works on debuggable apps only and stops the app while it writes. The
file holds the app's tokens and user data, so don't attach it to a pull request.

## Battery estimate

`lim android perf --battery` estimates how much of a reference phone's battery
the instance would have used. An emulator draws no battery, so the estimate
prices the time each part was in use, such as the screen, CPU and Wi-Fi, with
the phone's own power figures. It starts with the instance and keeps the last
ten minutes of one-second samples. Apps see a full battery off its charger;
time spent with a charger set through `dumpsys battery` uses no battery.

```bash
lim android perf --battery                # last 10 minutes: mAh, % of the battery, % per hour, draw by part
lim android perf --battery --since 2m     # the same over 2 minutes
lim android perf --battery --json         # the summary as one object, for scripts
lim android perf --battery --follow       # draw, total used and the biggest parts, once a second
lim android perf-captures --battery       # battery files saved beside each --perf capture
```

To compare a change, run the same flow before and after it and compare the
`--since` summaries. Each app is charged as Android charges it (the screen to
the app on top, a wakelock to its holder); what no app caused stays with the
device, so the apps' shares don't add up to the total. When the summary says
the app asked for more CPU than the phone has, the app would lag on that
phone. A saved battery file counts from its capture's start, so its last line
holds the whole capture's use and each app's share. An instance whose image
lacks the estimate says so; create a new instance.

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
