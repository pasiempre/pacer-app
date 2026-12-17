# WGU Pacer implementation handoff

**Implementation update** · Read [the current status](IMPLEMENTATION_STATUS.md) first. This document describes the original pre-implementation review.

Prepared 2026-12-16 from a static review and feature-planning pass. This document is intended to give an implementation model the product boundaries, repository map, current architecture, verified existing capabilities, and a staged backlog without requiring it to repeat the investigation.

## Product intent and boundaries

WGU Pacer is a personal tracker for course pace and study time alongside workouts, nutrition, breathing, reading, and sound routines. Its value is recording activity, reviewing personal patterns, and letting the user adjust their own goals and setup.

Keep this direction. Do not turn Pacer into a course-content or AI tutoring product. Do not add school-material uploads, quiz or flashcard generation, Gemini/API integration, or generated course advice. Some course-content fields and flashcard functionality already exist in the code; do not expand or redesign those as part of this roadmap. Personal notes are for context around the user's tracking (for example, what helped during a session), not for ingesting school materials.

The user has explicitly said additional exercise safety copy should not be displayed. Do not add that UI copy.

Preserve current records and quick-entry workflows. In particular, the former workout minutes/note/scan row was removed intentionally. If workout duration should remain trackable, add it as an optional part of a dedicated workout flow or decide to retire the orphaned total; do not simply restore that removed row.

## Ranked implementation roadmap

Use the consolidated review's ranks as the product priority. Start with correctness and low-risk usability; treat the larger tracking expansions as separate features.

1. **Timer, course, and data-recovery correctness.** Align the sequential-course UI with active-course behavior (or deliberately support parallel courses); bind each timer block to its course and Focus/Review kind; correct the rest-day alert, the “Start focus block” action, and the ready-versus-exam-scheduled phase; distinguish missing data from unreadable/version-invalid data; make reset and timer state coherent.
2. **Window and tray reliability.** Restore the full window on Open/notification; ensure tray-started Focus renders; restore the last window mode; fix compact drag and playlist layout/overlap. Then consider user-configurable workspaces and menu-bar display options.
3. **Surface existing records.** Calendar day logged-hour markers and month total; book current page/page count; show Focus takeaways on the course Plan; clarify elapsed term time versus academic progress.
4. **Accessibility and interaction clarity.** Keyboard-operable rows, discoverable non-hover actions, dialog focus/restore, visible focus styles, improved small-text contrast, and normal text selection outside drag areas.
5. **Correctable, traceable logging.** Build a combined daily history over current record types, with edit/correction and source labels. Keep it additive; do not replace the current record stores merely to get a unified view.
6. **Notification preferences and destinations.** Alert-type controls, quiet hours, and links that open the relevant course/day/action.
7. **Course and term tracking clarity.** User target date, validated CU totals, clearer term progress, optional tracking-only planned blocks and WGU course links/metadata.
8. **Optional structured workout logging.** Keep the existing muscle-group check-in; add routines, exercise/set history, and optional rest timer only as a deeper path.
9. **Nutrition correction and capture.** Input validation, editing, favorites/recent/repeated meals, and screenshot OCR drafts that are reviewed before saving.
10. **Longer-term trends and weekly review.** Pinned metrics, rolling/date-range comparisons, tracking coverage, and descriptive cross-category observations (not causal claims or a single opaque wellness score).
11. **Plan versus actual.** A light weekly rhythm and a deliberate review of intentions against logged activity; no general task manager or course-content planning.
12. **Personal context and energy.** Optional post-session focus/energy rating and short, reusable reflection notes attached to sessions or courses.
13. **Sound scenes.** User-configured sound/breath/playlist combinations with timer-linked transitions.
14. **Flexible goals and personal trackers.** Weekly frequency, duration, amount/range, and check-in goals; custom tracker support is a later, broader data-model feature.

### First implementation bundles

Keep each handoff to one coherent vertical slice. A reasonable order is:

- **Bundle A — state correctness:** active course semantics, timer course/kind attribution, rest-day alert, OA phase wording/state, load recovery, reset behavior.
- **Bundle B — surfaces and visibility:** tray/window restoration, tray Focus behavior, compact layout, calendar hour totals, book page display, Plan takeaways.
- **Bundle C — interaction quality:** keyboard/hover/dialog/contrast fixes and notification routing/preferences.
- **Bundle D onward — new tracking capability:** daily review, workout flow, nutrition workflow, trends, planning, notes, sound scenes, custom trackers. Do not combine all of these into a single implementation request.

If an implementation request needs a smaller scope, Bundle A should be split into timer/course attribution and file/reset recovery. The latter deserves extra care because it touches saved user data.

## Repository map and data flow

### Stack and application shape

- Electron main process: `src/main/index.ts` and native tray: `src/main/tray.ts`.
- Narrow renderer bridge: `src/preload/index.ts` and `src/preload/index.d.ts`; renderer calls `window.api` rather than importing Electron APIs.
- Renderer: React + TypeScript, Vite, Zustand, date-fns, Motion, Tailwind CSS.
- Renderer entry: `src/renderer/src/main.tsx`. It mounts `TrayPanel` when the URL hash is `#tray`; otherwise it mounts `App`.
- Main navigation: `src/renderer/src/App.tsx`; views are Dashboard, Courses, Calendar, Insights, and Settings. Focus and CourseDrawer are overlays; MiniWindow and CompactWindow replace the normal view when selected.

### State and persistence

- `src/renderer/src/lib/types.ts` defines `AppData` (currently version `1`) and record types.
- `src/renderer/src/store.ts` is the Zustand store, action layer, timer logic, data loading, and debounced persistence trigger.
- `src/renderer/src/lib/seed.ts` defines initial data and `migrate()`, which fills defaults into saved version-1 data.
- The main process saves JSON under Electron's `userData` directory as `pacer-data.json`. Writes are serialized and use a temporary file followed by rename.
- Existing recovery infrastructure already includes a rolling set of up to 14 daily backups, optional hourly iCloud Drive mirroring, and JSON export/reveal actions. Do not build duplicate backup/export infrastructure before checking these paths.
- The load IPC currently catches all read/parse errors and returns `null`; the store treats missing, unreadable, and unsupported saved data similarly and seeds data. This is the critical recovery gap. Preserve the original file and expose a distinct recoverable error state rather than seeding over an unreadable file.
- Timer state is stored separately in renderer `localStorage` under `pacer:timer`; it is not part of `AppData`. Reset/load changes must account for both stores.
- Store updates save app data after a short debounce. Keep migration additive and backward-compatible; preserve current session IDs, dates, source/kind fields, course records, nutrition, workouts, breathing, and books.

### Timer and course flow

- `StudySession` has course code, local date, minutes, source (`timer` or `manual`), optional `startedAt`, and optional kind (`focus` or `review`). Older records can lack `startedAt`.
- `startTimer()` captures the active course code into `TimerState.code` at start. The Focus/Review classification is not captured in `TimerState`; `flushFocus()` reads the current `focusKind` when logging. This is a concrete source of possible misclassification if the mode changes during a running block.
- `switchFocusKind()` stops the timer only for certain Focus/Recharge transitions; inspect all transition cases before changing it.
- Course phase/actions live in `src/renderer/src/components/PhaseControls.tsx`, while course ordering/state actions are in `src/renderer/src/views/Courses.tsx` and `store.ts`.
- Projection and active-course selection are in `src/renderer/src/lib/pace.ts`. The current UI describes sequential courses, but active-course consumers and projection logic must be checked together before imposing an invariant.

### Window, tray, notifications

- Native window sizing/mode logic lives in `src/main/index.ts`; renderer `WindowMode` is separately declared in `store.ts`. Keep these unions and IPC values aligned.
- `App.tsx` chooses MiniWindow/CompactWindow instead of normal page content based on renderer state.
- Window surfaces: `src/renderer/src/components/MiniWindow.tsx`, `TrayPanel.tsx`, and `src/main/tray.ts`.
- Menu-bar state is synchronized from `src/renderer/src/hooks.ts` to the main process. The tray popover is a separate, fixed-size BrowserWindow loaded with `#tray`.
- Tray actions cross IPC channels defined in `preload/index.ts`; update preload types and main handlers whenever adding/changing IPC.
- Native notifications currently click through to `showWindow`. Adding contextual notification routing will require carrying a safe action/payload through main/preload/renderer rather than only changing alert copy.

### Existing OCR and tracking modules

- OCR already exists: `src/main/index.ts` optionally locates and runs local Tesseract; IPC exposes image-picker and clipboard OCR.
- `src/renderer/src/components/ScanButton.tsx` offers clipboard/file selection when Tesseract is available.
- `src/renderer/src/lib/parse.ts` parses nutrition and workout text; `Nutrition.tsx` already uses OCR for label entry. Treat this as an existing local pipeline to improve with review, validation, and source tracking—not as a blank-slate OCR feature.
- Workout quick data is `workouts: date -> muscle groups` plus `workoutMeta` (minutes/note). Nutrition entries are date-keyed. Breathing sessions and study sessions are separate arrays. Books have `pages` and `page` fields. Takeaways are stored on courses.
- `src/renderer/src/lib/insights.ts` computes weekly summaries; `InsightsView.tsx` renders them. `src/renderer/src/views/CalendarView.tsx`, `components/Books.tsx`, `components/Movement.tsx`, and `components/Nutrition.tsx` own the relevant UI.
- `src/renderer/src/lib/ambient.ts` and `soundscapes.ts` implement local audio/soundscape logic; `FocusCanvas.tsx`, `FocusMode.tsx`, `SoundMenu.tsx`, and `MiniWindow.tsx` render the experiences. YouTube parsing/embedding is in `lib/youtube.ts` and settings.

## Worktree protection

At handoff preparation, the repository already had numerous modified tracked files and untracked files, including files across `src/main`, `src/preload`, and `src/renderer`. This is pre-existing user work. Recheck `git status --short` and inspect relevant diffs before editing. Do not reset, clean, checkout, overwrite, or bulk-format the worktree. Do not assume that a changed file is disposable or that the baseline matches the last static review. Add only the requested slice and report any overlapping pre-existing edits.

## Implementation rules for the next model

1. Read this handoff, then inspect current `git status` and the diffs for files in scope.
2. Implement only the specifically requested bundle. Do not try to implement the entire ranked roadmap in one task.
3. Follow state across renderer action → store → data type/migration → preload IPC → main process → UI whenever applicable. Do not patch only the visible symptom if another consumer will still disagree.
4. Preserve existing records and behavior through additive fields/defaults or an explicit migration. Do not silently resolve multiple active courses by deleting or rewriting course progress.
5. Keep manual capture and correction available when adding OCR/import. Imported/OCR values should be reviewable before becoming saved records.
6. Avoid broad visual redesign or unrelated cleanup. Keep existing quick-entry options while making detailed flows optional.
7. No new AI/Gemini integration, course-content ingestion, generated learning content, or extra exercise-safety copy.
8. Report touched files, data migration behavior, user-visible behavior, and any unresolved choice plainly.

## ChatGPT Plus / Codex usage research

Research checked against official OpenAI Help Center pages on 2026-12-16; model availability and usage rules can change. The account's own model picker and **Settings → Usage** are authoritative for actual access and remaining allowance.

- ChatGPT Plus is listed at **$20/month**, billed monthly. API use is separate and billed independently. ([Plus details](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus))
- Codex is available with ChatGPT account sign-in and uses the plan's included allowance. Using an API key is separately billed as API usage. ([Codex with a ChatGPT plan](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan))
- Eligible Plus accounts can select **GPT-6.3 Astra** in ChatGPT or Codex; rollout/surface can affect where it appears. OpenAI currently says Plus gets about 3× the included usage with GPT-6.3 Astra compared with GPT-6.2 Astra at Standard speed. Verify the exact model and reasoning levels in the account picker. ([Model availability and usage](https://help.openai.com/en/articles/20001354-choosing-a-model-in-chatgpt))
- Plus Work/Codex usage has **five-hour and weekly limits**. OpenAI is rolling out shared ChatGPT/Codex usage; accounts may not all show the same interface yet. In the current shared model, the five-hour reset does not refill the weekly allowance. Text-only Instant chats do not consume that allowance, while Codex, higher reasoning, Voice, and image generation do. ([Shared usage explanation](https://help.openai.com/en/articles/20001625-understanding-chatgpt-and-codex-shared-usage-limits))
- There is no reliable fixed “number of coding tasks” for $20. Usage varies with model, reasoning, speed, input/context size, output size, tools, and local versus cloud execution. Long coding tasks and cloud tasks can consume more. A task may consume usage even if it fails or is not useful. Check Settings → Usage before and after a substantial implementation session. ([Codex usage guide](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan))
- Paid credits are optional usage after included allowance, not API credits. OpenAI's current Standard rate card lists GPT-6.3 Astra at 200 credits per million input tokens, 10 per million cached input tokens, and 1,000 per million output tokens; GPT-6.2 Sol is 50 / 2.5 / 250. These are token rates for paid-credit usage, not a conversion of the $20 subscription into a fixed credit amount. Credit package, price, and availability are shown in the account and may vary. ([Current rate card](https://help.openai.com/en/articles/12642688-chatgpt-rate-card-for-plus-pro-and-business))
- Fast mode generally uses 2× the Standard paid-credit rate for personal plans, including GPT-6.3 Astra. For a coding buildout, use Standard speed by default and reserve higher reasoning for cross-file state or migration decisions. Avoid buying credits or enabling automatic reload if the intent is to stay within the $20 subscription; Codex can use credits already on the balance after the included allowance, and saved instructions cannot add a confirmation prompt before spending an existing balance. ([Rate card](https://help.openai.com/en/articles/12642688-chatgpt-rate-card-for-plus-pro-and-business))

### Efficient way to use the higher-end model

Use GPT-6.3 Astra in Codex/Work for the first cross-file correctness bundle, at Standard speed and a moderate reasoning level if available. Give it this handoff and one bounded bundle. Keep the handoff in the repo so context is reusable rather than asking it to re-audit everything. For small, mechanical follow-up changes, use a lower-cost model if it is available and handles the task reliably. Do not ask Astra to reread the whole project or implement every roadmap item at once; that increases context and usage while raising the chance of conflicting edits.

## Ready-to-paste implementation prompt

```text
Read IMPLEMENTATION_HANDOFF.md first. Then inspect the current git status and relevant diffs; this worktree contains pre-existing edits that must be preserved.

Implement only this bundle: [insert one bundle or one clearly bounded feature].

Stay within Pacer's personal tracking purpose. Do not add school-material uploads, AI tutoring or quiz/flashcard generation, Gemini/API integration, or additional exercise safety copy. Preserve existing records and quick-entry flows. Before changing persisted data, explain the backward-compatible migration/defaulting approach in your plan. Follow the complete data path across UI, Zustand store, types/migration, preload IPC, and Electron main process where relevant. Avoid unrelated refactors and do not overwrite or revert existing edits.

First inspect the specific files this change needs and give a short implementation plan with the user data and behaviors it must preserve. Then implement just that slice. Finish with a concise report of changed files, behavior, migration impact, and any issue that needs my decision. Do not add unrelated roadmap items.
```
