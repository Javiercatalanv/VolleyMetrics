# VolleyMetrics

Volleyball team manager for Android, iOS and macOS. Squads, rosters, live scoring, match
history, statistics, videos and physical tests, stored on the device — no account,
no internet, works in the gym with no signal.

> **A note on names.** The app is called VolleyMetrics. The repository, the Expo
> slug, the `letuny://` link scheme, the `letuny.*` storage keys and the
> `letuny.backup` tag inside exported files keep the earlier name **Letuny** on
> purpose: changing them would orphan data already on people's phones and files
> they have already shared.

## Running it on your phone (Expo Go)

1. Install **Expo Go** from the Play Store or the App Store.
2. Put the phone and this Mac on the same Wi-Fi.
3. Run the dev server:

   ```bash
   npm install
   npm start
   ```

4. **Android** — open Expo Go and scan the QR code in the terminal.
   **iOS** — scan the QR code with the Camera app; it hands off to Expo Go.

Not on the same network (guest Wi-Fi, work VPN, phone on mobile data)? Use the
relay instead — slower, but it works from anywhere:

```bash
npm run start:tunnel
```

Every native module this app uses is bundled inside Expo Go for SDK 57, so
nothing needs a custom build:

`expo-router` · `expo-font` · `expo-haptics` · `expo-localization` ·
`expo-file-system` · `expo-sharing` · `expo-blur` ·
`@react-native-async-storage/async-storage` · `@react-native-community/datetimepicker` ·
`react-native-svg` · `react-native-reanimated` · `react-native-screens` ·
`react-native-safe-area-context` · `react-native-gesture-handler`

### Things that only differ inside Expo Go

- The splash screen is Expo Go's own, not the red one in `app.json`. It looks
  right once the app is built standalone.
- The app icon is Expo Go's icon, for the same reason.
- Data is stored per-app, so the roster lives inside Expo Go's sandbox. Use
  **Settings → Export backup** to keep a copy of it before uninstalling Expo Go.

### Building a standalone app later

```bash
npx eas build --platform android --profile preview   # APK you can sideload
npx eas build --platform ios --profile preview       # needs an Apple Developer account
```

## The macOS and Windows app

The same app runs as a native Mac and Windows app: the web build of this
codebase (`expo export -p web`) inside an Electron window, in `desktop/`. There
is one codebase; the computer gets everything the phone has.

```bash
npm run desktop:install   # once: Electron and the packager, into desktop/node_modules
npm run desktop           # build the web bundle and open the app
npm run desktop:build     # build VolleyMetrics.app and its .dmg into desktop/release/
npm run desktop:build:win # build the Windows installer into desktop/release/
```

`desktop:build` makes one `.dmg` for Apple Silicon (`arm64`) and one for Intel
(`x64`). The app is signed ad hoc, not with a Developer ID, so the first time
it is opened on another Mac: right-click it → **Open** (or System Settings →
Privacy & Security → **Open Anyway**).

`desktop:build:win` runs on the Mac too (no Windows or Wine needed) and makes
`VolleyMetrics-Setup-<version>-x64.exe`, which also runs on Windows on ARM. It
installs for the current user only (no administrator needed), lets them pick the
folder, and adds Start menu and desktop shortcuts; the data lives in
`%APPDATA%\VolleyMetrics` and survives uninstalling. The installer is not
code-signed, so Windows SmartScreen shows "Windows protected your PC" the first
time: **More info → Run anyway**.

On Windows the menu bar is File / Edit / View / Help and hides until **Alt** is
pressed; the shortcuts use **Ctrl** where the Mac uses **⌘**, **Alt+←** goes back,
Settings is under File (**Ctrl+,**), and scrollbars are drawn thin to match the
Mac. The Windows icon (`desktop/build/icon-win.png`) fills more of its square, as
Windows icons do; `npm --prefix desktop run icon` draws both.

Where the phone uses a native module, the computer does the same job its own way.
Each has a `.web.ts(x)` twin next to the phone version, picked by the bundler:

| On the phone | On the computer | Where |
|---|---|---|
| `Alert.alert` | Native alert (React Native Web's `Alert` does nothing) | `src/lib/alert.web.ts` |
| Share sheet | Save panel (starts in Documents) | `src/lib/backup.web.ts` |
| Document picker | Open panel | `src/lib/backup.web.ts` |
| `react-native-view-shot` | The window's own pixels; `html2canvas` if the card doesn't fit on screen | `src/lib/capture.web.ts` |
| `expo-print` | Chromium's PDF printer, A4 | `src/lib/capture.web.ts` |
| Date picker | The system date input | `src/components/ui/date-field.web.tsx` |
| Haptics | Skipped | — |

The bridge between the page and the system is `desktop/preload.js`, typed in
`src/lib/desktop.ts`; nothing else in the page can reach the system. The data
lives in the app's own storage (`~/Library/Application Support/VolleyMetrics` on
the Mac, `%APPDATA%\VolleyMetrics` on Windows),
separate from any phone; move it across with **Settings → Export backup** and
**Import file**, as between two phones.

### The desktop layout

On a computer (the Mac app, or a browser window at least 760px wide —
`useDesktop()` in `src/constants/layout.ts`) the app lays itself out for a mouse
and a big screen instead of a thumb; narrower, it falls back to the phone layout.

Each route picks its layout and hands over: the desktop pages live in
`src/components/desktop/`, built from the small parts in `ui.tsx` (14 px text,
32 px controls, panes split by hairlines). They share stores, `lib/` and
translations with the phone, never its layout.

- **Sidebar** (`sidebar.tsx`): the squad, the five sections, and one spot that
  starts a live match or goes back into the one in progress. It shrinks to icons
  while scoring and in narrow windows.
- **Search** (`palette.tsx`): **⌘K** / **Ctrl K** from any page finds matches,
  players and actions. What matches is decided in `src/lib/search.ts`.
- **Lists beside their details** for Matches, Team and Videos: a click changes the
  right-hand pane, and `/match/:id` and `/player/:id` open the same view. Tables
  (`data-table.tsx`) sort by any heading; edit and delete appear on hover, with
  Undo in the toast. Below 1180 px wide the panes stack.
- **Stats** puts every player against every figure in one table, the three best of
  each column shaded.
- **Forms open as dialogs** over the page (`dialog.tsx`; widths by route in
  `DIALOG_WIDTH`), in `forms/`. What a form knows and checks lives in
  `src/hooks/forms/`, shared with the phone's screen, so a rule is written once.
  Enter saves, Esc closes. A finished match is typed into one grid, every player
  against every figure: Tab goes along the row, Enter and the arrows between
  players. Starting a live match fills in the six positions from the last match
  scored with them. Someone missing from the squad is added right there, from any
  position’s list (**Add a player…**), and joins the roster too.
  Who serves first is asked last, once the match is about to start.
- **Live scoring** (`live.tsx`, from 1100×600; smaller windows get the phone's
  layout on its side) shows the court, the scoreboard and every rally at once. Any
  rally of the set can be picked from the list and corrected. The keyboard does it
  all (`src/lib/live-keys.ts`): **←** / **→** score, **⌫** takes the last point
  back, a letter says how it was won, a jersey number says who, and
  **# + ! - /** grade the serve or the reception.

Mac touches: a menu bar in the app's language — **⌘1–⌘5** for the sections in the
sidebar's order, **⌘K** to search, **⌘,** for Settings, **⌘N** for a live match, **⇧⌘N** to enter a
match, **⌥⌘N** for a new player, **⌘[** or **Esc** to go back — the window
remembers its size and place, YouTube links open in the default browser, and
long-press works with a held click. The icon (`desktop/build/icon.png`) is drawn
from `assets/images/ball-mark.png`; after changing the ball, run
`npm --prefix desktop run icon`.

## Categories

A club has several squads ("Sub18", "Adult women"…). Everything in the app —
roster, matches, stats, videos — belongs to the **category** chosen in the
switcher at the top of each tab. Matches and videos belong to exactly one
category; a player can be on several rosters. Deleting a category deletes its
matches and videos (a player only leaves that roster, and goes entirely only if it
was their last); the last category cannot be deleted.

## The five tabs

| Tab | Route | What it does |
|---|---|---|
| **Inicio / Home** | `src/app/(tabs)/index.tsx` | Season record (matches, sets, points), recent form and streak, the latest three matches, points leaders, and a banner into any match in progress |
| **Partidos / Matches** | `src/app/(tabs)/matches.tsx` | Match history, newest first. Tap a row for the full box score. The + offers **live scoring** or entering a finished match |
| **Equipo / Team** | `src/app/(tabs)/team.tsx` | Roster: jersey number, name, positions (a player can cover several), active flag. Search by name or number; each row shows matches, points and hitting % |
| **Estadísticas / Stats** | `src/app/(tabs)/stats.tsx` | Team and per-player totals, leaderboard by metric, a match-by-match trend you can switch between points, hitting %, reception %, serve in play % and errors, recent form, and the record against each opponent |
| **Videos** | `src/app/(tabs)/videos.tsx` | A library of YouTube links (match footage, drills) per category. A video can be linked to a match from its options menu; it then shows the match on its tile and appears on that match's screen |

Supporting screens: `match/[id]` (box score), `match/edit` (register/edit a match),
`match/live-setup` + `match/live` (live scoring), `match/rotation-setup` +
`match/rotation` (court positions), `match/substitution`, `match/sanction`,
`match/share`, `player/[id]` (profile: season totals, match-by-match trend, game log, physical tests), `player/edit`, `player/measure` (height and
weight tests), `category/edit`, `settings` (language, theme, backup, import).

## Live scoring

`src/app/match/live.tsx`. Two big tap zones, one per side; each tap is a point.
The screen is kept awake, because a scoreboard that sleeps mid-rally is useless.

**Event-sourced.** The score is never stored — it is derived from a list of
points, each tagged with its set. That makes undo exact: removing the last event
rewinds the score, and if that event was the one that won a set, the set reopens
automatically. There is also a per-side "−" that drops that side's most recent
point in the current set.

**Volleyball rules** live in `src/lib/live.ts`: sets to 25, the deciding set of a
best-of-3 or best-of-5 to 15, always win by two, so 25-24 is not a set and a
deuce runs as long as it needs to. When a set is won the app offers to close it
rather than closing it for you — a mis-tap at 24-24 should not end the set.

**Crediting points is optional and costs one tap.** Pick a type once
(kill / ace / block — it stays selected), then tap a player to credit the last
point we scored. Tap a different player to correct it. Skip it entirely and you
still get a complete scoreline.

**It survives everything.** The live match is persisted to
`letuny.live.v1` on every point, so backgrounding the app, a phone restart or a
crash all resume where you left off. A banner on Inicio and Partidos links
straight back into a match in progress.

Beyond the score, a live match can also record — all optional, all undoable:

- **How points were won or lost**: kill, tip, block-out, ace, block or opponent
  error for ours; the cause and the player at fault for theirs
  (`src/lib/live.ts`, `src/store/useLiveStore.ts`).
- **Rotation and libero**: where both teams stand and who serves
  (`src/lib/rotation.ts`), with substitutions checked against the rules
  (`src/lib/substitutions.ts`).
- **Reception grades** (#, +, −) for each rally (`src/lib/reception.ts`).
- **Cards** (`src/lib/sanctions.ts`); a penalty gives the opponent its point.

- **Timeouts**: two per team per set, one tap each below the scoreboard, with
  Undo. Kept on the saved match with the score at the moment.
- **Serves**: counted automatically, no extra taps, once the set's positions are
  entered — whoever stands in position 1 as a rally we serve begins gets a serve
  (`serveCredits` in `src/lib/rotation.ts`). Aces and serve errors were already
  noted per player, so the serve-in-play % and ace % come out of them. The
  scoreboard shows who is serving.

Everything noted is kept **per set** as well as for the whole match, so the match
screen can show the box score, point sources and cards for any single set
(`Match.setStats`, `matchForSet` in `src/lib/stats.ts`). Matches entered by hand
have totals only, and editing a match's set scores drops its per-set stats, since
they would no longer line up.

Finishing converts the live match into a normal `Match` and saves it to history.
What a scorer can catch live comes across; digs, assists and attack attempts stay
zero and can be filled in afterwards through the normal match editor.

## Sharing and reports

`match/share` offers three things for a finished match: an **image** summary for
chat apps (`match-share-card.tsx`), a **PDF** report with sets, every player's
stats, where points came from and the cards (`src/lib/report.ts`), and a **file**
another coach can import.

## The opening animation

`src/components/welcome-overlay.tsx`, ~1.8s on cold start only:

| ms | Beat |
|---|---|
| 0 | The court fades in from black, easing out of a slight zoom |
| 200 | The white volleyball mark fades in |
| 520 | **VolleyMetrics** rises into place in Barlow Condensed |
| 760 | A short purple rule opens out from the centre |
| 2200 | The whole overlay fades out over 300ms and unmounts |

It sits above the navigator and is opaque from the first frame, so there is no
gap between the native splash and the app. **Tap anywhere to skip it.** It
opens on black like the native splash, then a low-exposure volleyball court
(`assets/images/court.jpg`) fades in behind the ball and the app name. It looks the
same in both themes, because the opening is a brand moment rather than a themed
screen.

### Startup sound

The intro plays one sound alongside the animation. To use yours, drop the file
into `assets/sounds/` and point the one line in `src/constants/sounds.ts` at it
(`.mp3`, `.m4a` or `.wav`). If you name it `intro.wav` there is nothing to edit.
The shipped `intro.wav` is one second of silence. Aim for about 2 seconds, since the
intro holds for 2.2s; tapping to skip stops the sound. It follows the phone's
silent switch, and a missing or unplayable file never blocks the intro.
The Mac app (and the web) play the intro silently: opening an audio output
there can make macOS ask for microphone access, which the app never uses.

### Changing the ball

Replace this one file — nothing else to edit:

```
assets/images/ball-mark.png
```

Keep it **square** and **transparent**, ideally 512×512 or larger (it displays at
112pt, so 512px covers a 3x screen with room to spare). It is drawn with
`resizeMode="contain"`, so a non-square image will letterbox rather than
distort. Restart the dev server after swapping it — Metro caches assets.

The file currently there is a placeholder, generated to match the vector mark the
animation used before. That vector version is kept in
`src/components/volleyball-mark.tsx`; its docstring shows the one-line swap back
if you ever want a mark that scales infinitely and follows the theme colour.

With **Reduce Motion** enabled the choreography is dropped entirely: everything
cross-fades in over 200ms, holds briefly, and leaves. Screen readers hear it as
one phrase ("Welcome to VolleyMetrics") rather than three fragments drifting in.

Because the root layout mounts once, it plays on app launch and never replays
when you switch tabs.

## How the data works

The main types are in `src/types/index.ts`:

- `Category` — a squad
- `Player` — id, jersey number, name, positions, active, and the categories they are on
- `Match` — category, opponent, date, venue, competition, `SetScore[]`,
  `PlayerMatchStat[]`, opponent errors, causes of points lost, cards, notes
- `PlayerMatchStat` — kills, tips, block-outs, attack errors and attempts, aces,
  serve errors, blocks, digs, assists, set errors, faults, receptions and their grades
- `Video` — a saved YouTube id
- `Assessment` — a player's height/weight on a date

**Everything else is derived**, never stored: points, hitting %, reception %,
W/L record, set ratio. That lives in `src/lib/stats.ts`, so the Stats tab can never
drift out of sync with the matches it is computed from.

### Persistence

Zustand stores in `src/store/`, persisted to `AsyncStorage` as JSON:

- `letuny.team.v1` — categories, players, matches, videos and assessments (schema
  version 9; every older save is migrated step by step on load)
- `letuny.live.v1` — the match in progress, written on every change
- `letuny.settings.v1` — language and theme preference

The splash screen is held until the stores have rehydrated, so the first frame
never shows an empty state that is about to be replaced.

### Backup, import and sharing

Settings → **Export backup** saves `VolleyMetrics backup (YYYY-MM-DD).json` through
the system share sheet, so it can go to Files, Drive or email. Settings →
**Import file** reads a backup or a shared match (`src/lib/transfer.ts`):

- Import only ever **adds**: nothing you already have is replaced or removed, and
  importing the same file twice adds nothing.
- Two coaches' "Sub18" categories match by name, and their players by name and
  jersey number, so shared matches land on the right roster.
- Files are **checked before use**: a record that is malformed (no id, a player on
  no roster, a match in a category the file lacks…) is skipped instead of crashing
  the app, and the rest of the file still imports. Files from a newer app version
  are refused; older ones are upgraded.

If the app ever outgrows a single JSON blob — years of history, or cloud sync for
the whole team — the upgrade path is `expo-sqlite` + Drizzle behind the same store
interface. Nothing outside `src/store/` would need to change.

## Design system

Tokens live in `src/constants/theme.ts`; components read them through
`useColors()` and never hardcode hex.

- **Style** — vibrant, block-based, athletic: bold cards, oversized condensed numerals
- **Colour** — purple `#7C3AED` and black. Ink (`accent`) carries the second half of
  the identity and inverts between themes: near-black on light, near-white on dark,
  so the top-scorer jersey and accent badges stay striking either way
- **Contrast** — light and dark are designed as a pair. `npm run check:contrast`
  walks every foreground/background pair in both themes against WCAG AA and fails
  the run if any drops below its minimum. Run it after any colour change
- **Type** — Barlow Condensed for headings and numerals, Barlow for prose;
  numeric columns use tabular figures so they never jitter
- **Spacing** — 4pt rhythm, `Spacing.xs` … `Spacing.xxxl`

Interaction rules held throughout: 44pt minimum touch targets (`hitSlop` where the
glyph is smaller), opacity-only press feedback so nothing shifts layout, safe-area
insets on every screen, visible labels with helper text rather than placeholder-only
fields, errors announced via `role="alert"` next to the field they belong to,
destructive actions confirmed and undoable, and results never signalled by colour
alone — the W/L stripe always has a letter or a badge beside it.

## Language

Spanish and English, switchable in Settings (default follows the device).
Strings live in `src/i18n/translations.ts`; `en` is the source of truth and `es`
is typed as `Record<TranslationKey, string>`, so a missing translation is a
compile error rather than a blank label.

## Checks

```bash
npm test                 # scoring rules + derived statistics
npm run typecheck        # types (app and tests)
npm run lint             # lint
npm run check:contrast   # WCAG AA across both themes
npx expo-doctor          # dependency/config health
```

`tests/` holds pure-logic tests — volleyball scoring rules, undo across set
boundaries, rotations, substitutions, cards, the live-to-saved conversion, backup
import and merging, and the derived statistics. They run in
Node with no simulator, so they are quick to run and worth running before every
build. `scripts/run-tests.mjs` bundles each one through esbuild so the `@/` alias
resolves.
