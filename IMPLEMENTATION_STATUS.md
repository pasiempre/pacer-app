# WGU Pacer implementation status

This supersedes the original handoff's descriptions of the features below. The handoff remains useful for the architecture and product intent. Keep changes in this working tree together, including untracked components and tests.

## What to try

1. Open Settings → Desktop. Choose automatic, today, week, remaining today, course, or icon only. Automatic shows a running timer. Use Command or Control with 1, 2, or 3 for full, compact, or mini. Quit saves each mode's bounds. Open from the menu bar returns to full size.
2. Open Calendar. Select a date to see logged time, enter a plan in minutes, and expand a study block to correct the course, kind, minutes, energy rating or note. Food and breathing entries have their own controls. Undo applies to the most recent log correction or removal while that day stays open. Workout details have separate controls.
3. Today → Workouts → Workout details accepts duration, active kcal, notes and sets. Save a routine from existing sets. Applying a routine appends copies of its sets and selects its muscle groups. Edit the copies to match the actual workout. The original group picker stays available.
4. Today → Nutrition retains saved meals and offers recent entries as editable drafts. Calendar holds date-specific corrections. Books now exposes both page fields. Plan shows saved Focus takeaways when present.
5. Settings → Personalize controls Today cards, weekly training and breathing goals, phone capture and sound scenes. A scene includes audio, layer level, break sound, breathing, visual preferences and the playlist URL. Apply scenes from Settings, Focus or compact. Switching windows recreates the YouTube player, so playback position may reset.
6. Insights → Compare periods and review the week compares 7, 14, 30 or 90 days with the preceding interval. It ends on the selected week's Sunday or today if earlier. Food averages use days with entries. Ratings are per recorded session. Goals use current preferences, including when looking at past weeks.

## Phone capture

Opt in under Settings → Personalize → Phone screenshots. Pacer opens iCloud Drive → WGU Pacer → Inbox. On the phone use Share → Save to Files and select that folder. Use PNG, JPEG or WebP up to 20 MB. The Today screen checks on opening and every minute while mounted. Tesseract runs locally. Review type, date and values before committing a single draft. Food adds an entry, workout import sets daily totals. Skip marks the image handled. The app leaves files in iCloud. Renamed copies are recognized by content hash. Daily nutrition totals and meals can overlap, so check the date before adding. No Internet service processes OCR for Pacer.

## Implementation notes

- Electron main owns JSON, backups, layout, notifications and the optional inbox. The preload bridge is typed in src/preload. Native window layout is separate from the plan in window-layout.json.
- The version-1 plan gains optional settings, workout sets and provenance, session context, and a runningBlock in the disk snapshot. Store writes coalesce synchronous changes and serialize timer and log together. Legacy localStorage timers migrate on successful save. Old timers without a kind fall back to Focus. Older sessions without a block ID count individually. Time is recorded in whole minutes. A block crossing midnight is not split automatically between dates.
- When loading fails, writes are paused. Retry after fixing the file or choose Restore backup. The original is copied to pacer-before-recovery-<timestamp>.json before restoration. Restored plans start idle. Daily backups are exclusive per date. Keep a separate export before switching between app versions. Avoid running old and new versions against the same plan.
- The queue projects working courses first. Normal starts are sequential. Existing concurrent records are retained. A returned submission or undone pass can still produce multiple working records. The first working course in list order receives new timer blocks.
- Components DailyLog, Inbox, Personalize and Review use existing records. Shared calculations are in lib/tracking.ts. lib/scene.ts drives both audio layers. Visual cues use the same elapsed time as the timer.

## Verification and remaining live checks

Run npm test, npm run lint, npm run build, then npm run test:desktop and electron scripts/native-smoke.cjs using the local Electron binary. Clear ELECTRON_RUN_AS_NODE for desktop runs. Both scripts use temporary profiles. The desktop test stubs native APIs, checks draft review and blocks web requests. The native test uses the built main process and checks launch bounds, tray commands, backup creation, saving and quit layout.

The local arm64 preview is under dist/pacer-preview/mac-arm64. It is ad hoc signed for local use. Distribution signing and notarization remain separate. Live YouTube playback, real phone sync and OCR accuracy across different screenshot layouts, notification clicks from macOS, audible mixing, disconnected monitors and assistive technology still need hands-on verification. The recovery dialog has not been exercised on a personal plan. Do not use personal data for destructive testing.

## Activity preview

The latest local arm64 build is in dist/pacer-activity/mac-arm64. The three adjacent PNG files show simulated data. The earlier preview is unchanged. Quit any older instance before launching this one. Both versions use the same local plan.

Today → All has shortcuts with seven-day totals and activity bars. In Workouts or Nutrition, choose a metric and a date to view or log that day. The arrows move by a full period. Changing the period resets selection to today. Group totals count each checked muscle group on each date. Exercise history combines case-insensitive names, separates kg from lb and ends on the selected day. Repeat copies sets and groups only. Nutrition averages cover dates with entries, including partial days. Portion multipliers scale the current draft, including any meal saved from that draft. Daily targets are global.

Insights → Patterns covers 28 days ending today or on the selected past week's Sunday. The comparison includes only days with logged study time. An absent entry does not establish that an activity did not happen. All new charts derive from existing records. No schema change.

## Study, Journal and Reading preview

The latest Apple Silicon build is in dist/pacer-study/mac-arm64. Earlier builds remain separate. Quit older versions before opening this one. The builds share one plan. Export before switching versions. The screenshots in dist/pacer-study show an isolated test profile.

- Today → Study compares logged time and planned minutes for Monday through Sunday. Plan remaining hours reserves existing commitments and recorded minutes, then proposes a split across open dates. Mark rest days explicitly in Calendar. The preview's daily limit starts at 10 hours and can be adjusted. Unallocated hours stay visible. Only Save plan writes the proposed dates. Click a day to change it in Calendar. A saved daily amount overrides the usual daily target unless the day is marked rest. The weekly target remains independent.
- Study also starts a one-off Focus block. After at least one logged minute, Focus offers an optional reflection and energy rating. The check-in updates the last saved segment of the block. Energy feeds Insights. Text appears in Journal. Existing entries can still be edited through Calendar.
- Courses previews changes to weekly hours and study days using the existing forecast, including course duration overrides. Apply schedule saves the rhythm and optional finish target. Previously planned days stay intact. The target appears on Today and Calendar. Course rows show logged hours against budget.
- Journal searches personal notes, Focus takeaways, session reflections, reading entries, workout notes and weekly reviews. Dates open Calendar. Course codes open course details. Standalone notes can be edited and removed in Journal. Other entries still belong to their original trackers.
- Today → Reading shows recorded pages for 7, 14 or 28 days, filterable by book. Correcting Page changes the current position only. Log pages advances the book and records the increment on the current local date. The finish-by estimate includes today. Undo today removes today's logged increment. Removing a book removes its page history.
- Version 1 remains in use. Optional settings.journal and settings.targetFinish, plus book.readingLog and book.finishBy, extend the existing data. Daily targets reuse settings.plans. No external services are required. The renderer shares its date subscription, projections and hours calculations for each current snapshot.

## Installed build and imports

Use /Applications/WGU Pacer.app. The dist previews are older builds. Re-signing alone does not change the packaged JavaScript. For future updates, stage the new Electron build, back up the current bundle and plan, quit Pacer, replace the matching application payload and integrity metadata, sign locally and verify before reopening. Keep the same app name and bundle identifier.

### Import activity

On Today, use Screenshots → Scan screenshot, drop images on the card, or paste an image with ⌘V outside any text field. Select multiple screenshots to review one at a time. Finish reviewing before leaving Today. Tesseract runs locally. The preview shows the image, suggested category, editable date and values, destination and existing totals. Choose a category to correct a guess. Check the date especially on older screenshots. Pacer recognizes an ISO date or yesterday and otherwise defaults to today. Choose Save, then Open day for the Calendar record or Insights for trends. Skipping a phone image marks it reviewed and leaves the original in place. You can choose it manually again.

Today → Screenshots → Phone setup → Enable phone inbox opens iCloud Drive → WGU Pacer → Inbox. Use Save to Files on the phone for PNG or JPEG images. Leave Today open for polling. Settings → Personalize controls inbox access. Images stay in the folder. Review the type and date before saving. A food screenshot adds a single entry, so avoid using a running daily total alongside meals for that day.

Choose Import CSV / XML, choose a source, select an extracted file, review dates and exclude unwanted days before saving. Headers must match the supported English fields. Source files stay local. The app saves accepted records with your plan, including any enabled backup copies. No automatic account sync or hosted repository is needed.

- Hevy workout CSV groups rep-based sets by date. Requires exercise_title, start_time, reps and weight_kg or weight_lbs. An empty weight means zero external load. Timed exercises without reps are skipped. A day with sets already logged is protected.
- Cronometer Daily Nutrition CSV expects date, energy in kcal and protein, carbs and fat in grams. Only one total per date. Existing food days are protected. Use this instead of duplicating screenshot entries.
- Withings weight.csv uses kg and the latest timestamp per day. Imported fields include supported mass measurements when present. Existing weight days are protected.
- Apple Health export.xml reads ActivitySummary and sleep analysis records. Active kcal, exercise minutes and stand hours stay separate from food and exercise sets. Existing active energy days are protected.
- Measurement charts show up to 30 recorded dates with a relative scale. Choose a reading to open Calendar. Existing measurements are kept. Imports can fill missing values on the same date. Prefer completed days. Use the selected day in Calendar to remove a Withings or Apple Health measurement before re-importing.

### Navigation and recall

Open Adjust schedule in Courses to reveal the sliders. Use Edit week to set daily minutes or mark a rest day. The seven bars are a comparison with today highlighted. Open Calendar for individual logs. Month and Week drill down into Day. Today opens the current day. Journal → Add recall question links a self-authored prompt to an existing note, takeaway or session reflection. Practice recall hides the original until revealed. Select the next review interval after checking the answer. The practice draft is temporary. No model or API is required.

### Phone and watch routine

1. In Today → Workouts, select a Daily rhythms card to enter hours and minutes. Use the date at the top of the card for historical totals and corrections. Seven-day averages use recorded dates only. Selecting a trend bar in Import activity opens the corresponding Calendar day.
2. For phone usage open iPhone Settings → Screen Time → See All App & Website Activity → Devices → your iPhone → Day. Save a screenshot of a completed day to the phone inbox. Check the date and total in Pacer. The default date is today and the first recognized duration may belong to a single app. Choose Phone screen time if needed. The app does not directly query Screen Time.
3. To save taps, use an iPhone share-sheet shortcut that accepts images and saves them as PNGs with unique filenames into the same iCloud Drive folder. Sharing screenshots is optional. Pacer does not remove the originals.
4. For sleep, log the Time Asleep figure on the wake date, scan a screenshot, or import Health XML. The importer unions overlapping asleep intervals, omits awake and in-bed records, groups stages separated by at most three hours, then sums sessions by local wake date. Different devices can disagree. Check the preview. Existing sleep and activity totals are protected independently. Remove a sleep total from Daily rhythms to re-import.
5. For fasting, enter the completed duration from Zero on the end date or start Pacer's timer with an optional start time and target. The running timer persists by timestamp. End and log today saves one duration for today. Ending another fast on the same day asks before replacing the total. No account connection is required.

### Your own sound folder

Open Sound studio from Focus, Compact or Settings → Personalize. Use Folder → Choose folder. Pacer lists MP3, WAV, Ogg, FLAC and compatible M4A files directly in that folder. Tracks loop in place. Use the refresh icon after adding files. Select a track to play it alone or use Mix to set a local main, background or break sound. Saved stores the mix using filenames. The folder path stays in the local Mac preferences. Keep filenames stable so saved mixes continue to work.

To change an existing sound in every scene, choose Replace… next to a local file, then select the built-in sound. Restore reverses that mapping. Disconnect removes the folder link and replacements without deleting the files. If a local file is missing, reconnect the folder or choose another sound. Close the pop-up with Escape, the close button or a click outside.

### Focus and Reading

The Focus and compact pills show total study time in hours, minutes and seconds while studying. They include elapsed focus time and exclude minutes already saved. Completed records remain whole minutes. Open Sound studio in Focus, Compact or Settings. Scenes has eight mixes. Sounds plays an individual sound and clears the background layer. Mix sets the main, background and break sounds, relative gain, movement, breath response and playlist preferences. Saved stores the current mix and playlist. The six additional offline recordings and their sources are listed in [audio credits](src/renderer/src/assets/audio/CREDITS.md). Reading supports dated page logs, an all-books weekly goal, a finish estimate based on the last seven calendar days, and book notes saved in Journal for optional recall.

For regression tests run npm test and npm run build. Run scripts/smoke.cjs, scripts/native-smoke.cjs and scripts/audio-smoke.cjs with Electron and ELECTRON_RUN_AS_NODE unset. The audio test renders each engine offline and compares early and steady peaks. It does not measure speaker loudness.

### Insights

Daily patterns covers 7, 14 or 28 days ending today or at the end of the selected past week. Each row has its own scale. Select a date and use Open day for the Calendar log. Select a row label to compare with the previous equal period and explore average study time. Phone, sleep and fasting use daily minutes. Active kcal uses Apple activity only. Food uses logged intake. Reading counts logged pages, independent of manually set page positions.

Comparisons use days with study and a value for the selected measure. The middle logged value (upper middle for an even count) divides lower and higher days. Equal values stay together. For training, the split uses presence of a training entry. A missing training entry cannot confirm a rest day. Each group needs at least three study days. These are descriptive summaries, and partial days can affect the results.
