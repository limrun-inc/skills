# SDKs and embedding

## SDKs

TypeScript (`@limrun/api` 0.80.0+) uses `client.macosInstances` with `create`,
`list`, `get`, `update`, and `delete`, and `createClient({ instance })` for a
guest client:

```ts
import Limrun from '@limrun/api';

const client = new Limrun(); // Reads LIM_API_KEY.
const mac = await client.macosInstances.create({ wait: true, spec: { inactivityTimeout: '30m' } });
const guest = await client.macosInstances.createClient({ instance: mac });
const { exitCode } = await guest.run('sw_vers');
await guest.tap({ x: 640, y: 360 });
await guest.typeText('hello');
const shot = await guest.screenshot(); // JPEG Buffer
guest.disconnect();
await client.macosInstances.delete(mac.metadata.id);
```

The guest client also has `sync`, `pushFile`, `pull`, `listFiles`,
`deleteFile`, `listApps`, `installApp(url, { md5, launchMode })`,
`installAppByName(assetName, options)` (the instance's role needs read on
the asset), `setPermissions([{ permission, app,
allowed }])` (camelCase names such as `screenRecording`; `allowed: false`
revokes; `@limrun/api` 0.87.0 or later), `enableSsh`, `startPortForward`, `pressKey`,
`scroll`, `drag`, `launchApp`, `terminateApp`, `appLogTail`, `streamAppLog`,
`streamPerformance`, `startRecording`/`stopRecording`,
`startSpeakerRecording`/`stopSpeakerRecording`, `startTunnel`,
`addCaCertificate`, `listSimulators` and `simulatorConnection(udid)` (a
simulator's `apiUrl` and `token`, for `Ios.createInstanceClient`), and
`restoreSnapshot({ key, restoreKeys, excludePaths, encryptionKey, onProgress })`
(the instance's role then needs `asset:name/<key>*:read` and create, upload
and update on `asset:name/<key>`).

Element methods match the CLI: `elementTree`, `focusedElement`, `tapElement`,
`setElementValue`, `incrementElement`, `decrementElement`, and `ax*` methods
such as `axPress`, `axAction`, `axCustom`, `axFocus`, `axSelect`,
`axSelectText`, `axReplaceText`, `axFindText`, `axSetFrame`,
`axSetWindowState`, `axSelectMenuItem`, `axListMenuItems` and
`axWaitForElement`. They need a newer `@limrun/api` than 0.80.0; update to
the latest:

```ts
await guest.tapElement({ type: 'Button', AXLabel: 'Save' });
await guest.axSelectMenuItem(['File', 'Export as PDF…']);
await guest.axWaitForElement({ type: 'Sheet' }, { gone: true, timeoutMs: 20_000 });
```

Go (v0.15.0+) uses `client.MacosInstances` with `New`, `List`, `Get`,
`Update`, `Delete`, and `CreateClient(instance)`, which returns a
`macos.Client` with the same calls in Go style (`Run`, `Sync`, `PushFile`,
`Pull`, `Tap`, `TypeText`, `Screenshot`, `LaunchApp`, `InstallApp`,
`InstallAppByName` (v0.16.0+), `SetPermissions` (v0.20.0+), `RestoreSnapshot`,
`ElementTree`, `TapElement`, `AXAction`, `AXSelectMenuItem`, and so on; the
element methods need the latest release), except speaker recording and listing apps. Call `Close()` when done. Python has no macOS client; use the CLI.

## Show the desktop in a web app

To embed the desktop in the user's own React app, render `RemoteControl` from
`@limrun/ui` with the instance's WebSocket URL and stream token:

```tsx
import { RemoteControl } from '@limrun/ui';

<RemoteControl url={mac.status.endpointWebSocketUrl!} token={mac.status.streamToken!} />;
```

`@limrun/ui` 0.22.0+ draws the stream in a MacBook Pro frame with a 3D view;
`showFrame={false}` shows the screen alone. `speakerMuted={false}` plays the
VM's sound. `status.streamToken` opens the stream with input, so the browser
can see and control the desktop, but it can't reach the instance API or change
the instance record. `status.token` is the control token: keep it on the
user's backend and don't send it to the browser.
