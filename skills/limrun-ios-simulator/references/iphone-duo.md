# iPhone Duo

## Fold an iPhone Duo

Create a Duo instance in a region that offers it:

```bash
lim ios create --model iphone-duo
lim ios fold --json --id <instance-ID>
lim ios fold 90 --orientation landscape-left --id <instance-ID>
lim ios fold 90 --id <instance-ID>
lim ios fold 180 --id <instance-ID>
lim ios screenshot ./inner.png --display inner --id <instance-ID>
lim ios tap 300 200 --display inner --id <instance-ID>
```

The hinge accepts fractional angles from **0° (closed)** to **180° (flat)**.
Omit the angle to read fold state. `--orientation` accepts `portrait`, `pud`
(portrait upside down), `landscape-left`, or `landscape-right`; it can change
independently of the hinge angle.
This changes the native simulator hinge, so apps receive Apple's hinge and
layout updates. The browser stream starts in 2D and offers a lazy-loaded 3D
frame. Both modes provide hinge and rotation controls, with touch input on the
cover and inner display. The frame's
Sleep/Wake and volume buttons accept clicks and holds even when position is locked.
For automation, pair `buttonDown` and `buttonUp` actions with `button` set to
`side`, `volumeUp`, or `volumeDown` in `client.performActions`.

With an already connected TypeScript device client:

```ts
const fold = await client.getFoldState(); // null on an ordinary simulator
await client.setHingeAngle(110);
await client.setDuoOrientation('landscape-left');
const inner = await client.screenshotDisplay('inner');
await client.tapDisplay('inner', inner.width / 2, inner.height / 2);
```

`setDuoOrientation` accepts `portrait`, `landscape-left`, `landscape-right`,
and `pud` (upside down). Use `outer` for the cover or `inner` for the unfolding
display. Display screenshots are upright and use point dimensions by default;
`tapDisplay` uses points. With `{ size: 'full' }`, screenshot dimensions are
native pixels instead. See "Screenshots and video" in SKILL.md for format and resolution
options. An explicit display target does not activate that display; a display
that iOS has turned off returns a black image.

For gestures, use `client.performActions(actions, { display: 'inner' })` with
`touchDown`, `touchMove`, and `touchUp` in upright screenshot points. Insert a
`wait` to hold a touch. For two fingers, supply `x2` and `y2` together on
each down, move, and up action. `client.scroll('down', 300, { display: 'inner' })` uses
the same display. Omitting `display` follows the active panel for taps, scrolls,
and raw gestures. The CLI follows the same default: `lim ios tap`, `scroll`,
`swipe`, and `perform` accept `--display inner|outer` as an override. Each new action resolves
the active panel. A held raw touch keeps its original panel until touch-up.

Default screenshots capture the active display. Default recordings follow the
active display across folds, keeping the initial canvas size and letterboxing
other aspect ratios. Use `screenshotDisplay('inner')` or CLI
`screenshot --display inner` to select one panel. Use `startRecording({ display: 'inner' })`
or CLI `record start --display inner` to keep recording that panel. These
overrides also accept `outer`.

`tapElement`, its scroll search, and batched element taps follow the active
display. `elementTree()` reads the frontmost app, including on the active inner
display, and preserves Apple's reported accessibility frames. On Duo, the
application root can stay at 669 × 951 points while its window and descendants
use the upright inner display's 951 × 669 point coordinates. Use the `width`
and `height` from a default, point-sized `screenshot()` or `screenshotDisplay()`
for the canvas. Do not clip, scale, or rotate descendants using the root's size.
If a renderer needs a root that fills the canvas, resize a presentation copy
and preserve the original tree. Apps in iPhone compatibility mode can report
app-local frames inside a centered window, so check their window placement
before mapping coordinates.

Read `(await client.getFoldState())?.displays.filter(display => display.active)`
to identify active panels. The hinge angle alone does not identify the active
panel. Automatic input, selector actions, and screenshots require exactly one
active panel; retry after the fold settles if none or both report active.
If the activity query fails, `getFoldState()` still returns geometry but omits
`active`. Hinge, orientation, and unsolicited fold-state responses also omit it.

The 3D viewer supports single-finger touch and drag. Rotating the view
changes the camera; **Rotate device** changes native orientation. **Laptop view**
sets the hinge and orientation; it does not enable Apple's separate Table Mode.
