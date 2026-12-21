# CompUsage

A local Windows work-log application based on the current user's lock and unlock events. C#/.NET 10 supplies the business logic and Windows integration; a WPF shell hosts the local WebView2 interface. No web server or account is needed.

## Features

- Up to 60 days of Security log events, with a local cache of previously read events. Session reconnect/disconnect events (4778/4779) retain connection context for RDP and console switches. Work resumes only with an actual unlock (4801) or a verified active, unlocked desktop observation. Sign-in (4624) and sign-out (4647) events cover days that start after boot or end with a shutdown or restart.
- Configurable workday boundary (04:00), expected lunch (11:30), minimum lunch duration (15 minutes), and work-section split threshold (10 minutes).
- Automatic lunch and daily-meeting suggestion; both are chosen in the reason list of each lock/unlock pair.
- Optional daily meeting exception (off by default): a start between 09:25 and 09:40 and a maximum duration of 20 minutes. The selected meeting counts as work and keeps the work section continuous.
- Large, selectable dates/times; exact-second copy icons; individual section and whole-day copying as headerless Date/From/To TSV.
- A day's details hold three collapsible lists: Lock / unlock pairs (closed by default, with lunch and meeting selection), Work sections (open by default) and All log events. Opened or closed states are remembered while the app runs. Details append is disabled, with the reason shown, when no closed day follows the workbook's last date.
- The Work sections table shows date, unlock, lock, duration and an editable comment, with per-field copying and a leading date/time-row copy button.
- Section duration is displayed as `h:mm`, rounded to the nearest minute (30 seconds rounds up); copies and XLSX values retain their original precision. Compact leading columns leave the remaining width for the comment editor; each row stays a single line, with the save status beside the comment copy button.
- Section comments save locally as you type and can be copied separately; they are never written to the workbook. A section's date/start identity keeps its comment stable as an ongoing section closes.
- Ctrl+C / Ctrl+Insert and Ctrl+V / Shift+Insert. Display follows the workbook's date/time formats and Windows regional separators. Hidden seconds are not rounded; copy icons and Excel writing preserve original seconds.
- Hungarian and English UI. Under Settings → Appearance, choose System, Dark or Light, the warm-neutral Barbarian or cool-neutral Stability Checker scheme, seven accent colors or the Windows accent, and Low, Medium or High intensity. The default is Barbarian with a medium orange accent. Existing theme choices are preserved. The break prompt uses the saved palette.
- Native caption colors follow the selected theme, preview changes live and restore on Cancel. Windows 11 caption colors match the interface; older Windows versions keep their supported system rendering. High contrast uses system caption colors.
- A prominent disabled-logging warning opens the logging settings directly.
- Settings dialog, remembered font/window size, expanded days, and scroll position.
- Refresh re-reads the Security and System logs, the background monitor's data and the workbook's state, then recalculates every day. It also runs silently when the window is activated and once a minute while it stays active. An automatic refresh is skipped while you edit a field, have text selected, have Settings or an Excel preview open, or another operation is running, and at most one runs every 15 seconds.
- Settings use the available window height; only overflowing panel content scrolls, while Save and Cancel stay visible.
- A flat work-log-sheet-and-clock app icon is included in the executable, native window, interface and installer.
- Launching again from the Start menu or shortcut brings the existing window to the foreground and restores it when minimized.
- Optional background last-input tracking, disabled by default, with selectable lock-time or last-input endpoints for display, copying and Excel.
- Break-reason prompt, enabled by default: after a long break a small window in the bottom-right corner asks whether it was a stand-up, lunch, coffee break, meeting, other work or another break, with configurable quick choices for the last two. Stand-ups, meetings and other work count as work.
- A notification-area icon opens the app while the background process or the app runs. Its menu lists today's breaks; choosing one reopens the prompt to change the answer.
- Daily goal (8:00 by default): the tray icon's tooltip shows today's worked and remaining time, and a Windows notification appears once a day when the goal is reached.
- A Summary page with weekly and monthly totals, the goal balance and a breakdown by break reason, with a configurable first day of the week.
- `.xlsx` Details preview, append, optional completion of an unfinished row, backup, and detection of changes after preview.
- The app header and the first row of each tray menu show the running process's application version.
- A checked-by-default "Open saved workbook" option next to the Details save button opens the saved file with its associated application. The choice is saved immediately, even if the preview is cancelled. A launch failure is reported separately from a successful workbook save.

## Install and run

Run `CompUsage.Desktop-win-Setup.exe` for a per-user installation with a Start menu shortcut. The .NET runtime is included. Velopack installs WebView2 if missing, which requires an internet connection. For portable use, extract the entire `CompUsage.Desktop-win-Portable.zip` and launch the top-level `CompUsage.exe`. Portable use requires WebView2 and does not register sign-in or check for updates.

**Upgrading from 1.2.11 or earlier** — Close CompUsage and uninstall the previous NSIS version before running the new Setup once. This avoids duplicate Start menu entries and the old uninstaller removing the new monitor registration. The legacy uninstaller keeps saved data. The new installation lives in `%LocalAppData%\CompUsage.Desktop`, separate from your existing `%LocalAppData%\CompUsage` data.

**Settings → Updates** checks stable [GitHub Releases](https://github.com/attixray/computer-usage/releases) on demand. The installed app also checks shortly after opening and every six hours while its window is running. It downloads updates in the background. The work log and workbooks stay local. Select **Restart to update** when ready. Save or cancel settings and close any Excel preview first. A downloaded update remains available on the next launch. The monitor alone does not check for updates.

Setup registers a per-user Windows sign-in entry for the background process and invokes it independently of the UI launch. It runs while break prompts (Settings → Breaks, on by default), a daily goal (Settings → Daily goal, on by default) or activity tracking (Settings → Time rules, off by default) are enabled: it survives closing the window and starts again at subsequent sign-ins without opening the app. With tracking off it only listens for lock/unlock notifications and samples no input. Disabling all three stops it; the startup entry remains but exits immediately while they are disabled. Upgrade and uninstall stop the collector before replacing/removing its files; uninstall removes the startup entry and keeps saved data. The portable build can collect after enabling it in Settings, but Setup is needed to register automatic startup.

The application runs as the current user. Opening the app and refreshing never request UAC or start an elevated reader. If the Security log cannot be read, the app keeps showing saved data with a permission warning. An inaccessible audit-policy query is shown as unknown rather than disabled, and ordinary settings saves preserve that unknown state.

Settings → Time rules → Set up read access is an explicit, one-time Windows permission change. Approve its UAC prompt using the same Windows account. It grants that account read access to the **entire Security event log** (`EVT_READ_ACCESS`, 0x1) and system audit-policy queries (`AUDIT_QUERY_SYSTEM_POLICY`, 0x2). It does not grant log clearing, audit modification, administrator membership or a persistent security privilege. The app processes only that user's 4800/4801 events, interactive 4624 sign-ins, 4647 sign-outs and account-verified 4778/4779 session transitions. Existing ACL entries are preserved; explicit denies are not overridden. These account permissions persist across app upgrades/uninstall, and company policy can deny or revoke them. No installer or startup path applies this permission change automatically.

Changing Windows lock/unlock auditing can also request UAC when the current token lacks the required rights. The elevated helper is limited to explicitly requested Windows configuration operations; UI, activity collection, reading and workbook operations stay unelevated. After read access is configured, refresh always verifies it with the main process's normal token.

In Settings → Excel, select your `.xlsx` workbook. The `Details` worksheet must have Date, From, To, Duration, Duration (H), Details in columns A–F. Close the workbook in Excel before saving from CompUsage. An `.xls` file must first be saved as `.xlsx` in Excel.

## Time rules

The first native or verified unlock (or interactive sign-in) and last observed lock/disconnection are shown for each workday. Lunch candidates must meet the minimum duration, last at most two hours, and begin within two hours of the expected lunch time; the closest start wins. A manual choice survives changes to those parameters.

The reader includes Security events 4778/4779 from the same auditing subcategory as 4800/4801. Reconnection is connection context only and never opens a work interval, even when a native unlock is delayed. A disconnect closes active work; returning to a still-unlocked desktop requires the monitor to verify that the session is active and unlocked, and work resumes at that observed instant. A reconnect to a locked desktop waits for the actual unlock. Connection-only history without proof of an unlocked desktop remains visible and is marked for review instead of being exported as measured work. These records lack a SID and numeric session ID: the full domain/account must match the requested SID's Windows account before caching, and a numeric session is recovered only from an unambiguous matching SID/logon ID. A native close within five seconds of a matching disconnect still takes precedence, preserving exact time and existing lunch-pair identity. This short deduplication window never turns a reconnect into an unlock. Disconnecting an already closed session does not end work again; a later lock while still disconnected does not extend the previous work interval. All original connection and lock records remain in the expandable event list and its copy output. Repeated genuine lock events and ambiguous or multiple sessions still require review. The optional monitor is needed to confirm open state when Windows omits a native unlock; missing historical observations are not guessed.

Shutdown, restart and boot do not produce lock/unlock events, so the reader also includes the user's Security events 4647 (user-initiated sign-out, also written when shutting down or restarting from Start) and 4624 interactive, remote-interactive and cached-interactive sign-ins (logon types 2, 10 and 11). Windows also writes a short cached-interactive logon while checking credentials at each unlock; such a 4624 is ignored unless the same logon ID later appears in that user's lock, unlock, connection or sign-out events, or it is the logon session the app is running in, which covers today's sign-in before the first lock. A sign-in starts work and a sign-out ends it. A real lock/unlock or session transition within five seconds takes precedence, and, as with disconnects, a sign-out from an already locked or disconnected session does not end work again. A restart creates a new logon session: sessions that follow each other, each ending with a lock, disconnect or sign-out before the next begins, form one day, and the sign-out-to-sign-in gap is an ordinary break pair, so it splits sections only when longer than the threshold and can be selected as lunch or meeting. Interleaved sessions still require review. These events come from the Logon and Logoff audit subcategories, which Windows enables by default. 

Sleep, crashes and shutdowns without a sign-out are read from the System log, which ordinary users can read; if it is unavailable, the Security events still work. A Power-Troubleshooter 1 record, written on wake, gives the exact UTC start and end of a sleep or hibernation; overlapping periods, such as sleep followed by hibernation, merge into one. EventLog 6008, written at the next boot after a crash or power loss, supplies the system's last-alive time from its binary data, so that end is an estimate. Kernel-General 13 marks an orderly OS shutdown. These machine-wide records count only while the user's session is open, taking over that session's identity: a sleep after a lock, a crash while locked or a shutdown after a sign-out is hidden from the event list. Sleeping while signed in is an ordinary break pair, so it can be lunch or split sections. After a crash, the next sign-in continues the day. Modern Standby without a lock is not interpreted.

Sleep context is retained for the associated session even when it was already locked. A native lock, disconnect or sign-out within five seconds after suspend replaces the synthetic sleep close, preserving its exact timestamp and saved break-pair choices. A lock-screen notification from five seconds before through 60 seconds after wake repeats that close, regardless of the order of Security and System record IDs. Work restarts at the native or verified unlock when one is present; a native close prevents wake alone from reopening the session. A native or verified unlock ends this duplicate suppression immediately. Without native closing or reopening evidence, wake remains the inferred work start. Native events remain visible in the log, and unexplained repeated transitions or events from other sessions still require review.

When a persisted monitor heartbeat proves the same session was still alive after Windows' unexpected-shutdown estimate, it advances that estimate to the latest safe observation before the shutdown record was written at the next boot. The endpoint stays labelled as estimated. Monitor run history survives reuse of numeric session IDs and retains 61 days; post-boot, foreign-session and ambiguous observations are ignored. Fresh log reads enrich older cached shutdown records with the required log-write timestamp. Without sufficient evidence the original Windows estimate remains in use. The UI, clipboard, workbook export and background daily goal share this calculation.

Breaks strictly longer than the split threshold are excluded and split work rows. Shorter ordinary breaks count as work. The selected lunch break is always excluded, including a short manual lunch. Calculations use the original instants, not formatted display text. Workday grouping uses the local Windows time zone and handles daylight-saving boundaries.

Settings → Daily meeting contains **Ignore daily meeting**, its expected start window (09:25–09:40) and maximum length (20 minutes). This feature defaults to off. The window applies to the start, so a meeting can finish after 09:40. Both window endpoints and the maximum duration are inclusive, using original seconds. A window crossing midnight is supported. If several pairs qualify, the start closest to the window midpoint wins, with the earlier pair breaking a tie. Only one daily meeting is selected.

An enabled daily meeting exception takes precedence over the ordinary split threshold and the automatic lunch guess. An explicit lunch selection always takes precedence and remains excluded. In the daily event list the lunch and the daily meeting are chosen in the Ok column: Lunch break marks the day's lunch and Stand-up meeting the daily meeting, overriding the estimate's time and length limits; "—" chosen by hand keeps a pair out of both estimates. Lunch and meeting choices saved by earlier versions in separate columns still apply; the first change in that day's Ok column turns them into the matching reasons. A stale selected pair requires review. Turning the feature off suspends its effect while retaining saved choices. The selected lock-time or last-input endpoint is used consistently for the meeting window, length and resulting work sections. Summary, TSV copying, Details preview and Excel writing all use the same calculation.

Current days and visibly incomplete or ambiguous event sequences are excluded from automatic append. A current day's finished sections can still be copied individually. Interleaved Windows sessions are marked for manual review. Windows cannot recover events from before auditing was enabled or after they were lost from the log; missing events cannot always be detected just from an alternating sequence. These are observed computer-unlock intervals, not proof of working time.

## Excel behavior

Preview proposes only complete days later than the last date already present. Today's ongoing day is appended too: a section still in progress is written with Date and From only, leaving To blank. An unfinished row on the last date (Date and From filled, To empty) is offered separately; its existing start is preserved. It matches the recorded work section whose start is closest to the typed start within three minutes, including on today's ongoing day. Completion ends at the matching section's end, not across an excluded break; a section still open has nothing to complete yet. When the unfinished row is the sheet's last row, the day's later sections follow as new rows before any newer day, an open one again with a blank end, so the day continues up to the latest data. If the sheet's last row is complete, for example because it was appended during a break, the day's later sections are offered as an optional continuation after it. Otherwise further sections on an already-present date can be copied manually.

A last row containing only the date is offered as **Fill prepared row**, selected by default in the preview. Its empty start and end are filled with the next unrecorded work section; the remaining sections follow as new rows before newer days. Existing completed rows, duration formulas and descriptions are preserved. A current section keeps its end blank and is completed by a later append. The prepared row is offered only when earlier rows for that date have valid, complete times, and never overwrites time formulas or nonempty time cells. If all sections are already covered, no duplicate work is proposed. Unchecking the prepared row leaves it unchanged.

The app writes only columns A–C (Date, From, To) as numeric date/time values. Duration and Duration (H) are the workbook's own calculated values and Details is the user's text, so D–F are never written, neither in new rows nor when completing an unfinished row; existing formulas and descriptions stay as they are. Rows prepared in advance with duration formulas receive the new Date/From/To values and keep their formulas. Already exported rows are not rewritten.

Both the quick-copy buttons and the work-section table's leading copy button supply only the three Date/From/To columns (Excel A–C). A normal paste therefore preserves duration/hour formulas in D–E. Copy the comment separately with its own icon. The duration field's individual copy still includes original seconds. Open sections permit comment editing and individual field copying but have no final lock or full-row copy. Copying text for a manual paste follows Excel's normal paste interpretation.

Existing cell, row and column number formats are retained or inherited. The UI reads the Details date, From and To formats instead of forcing its own format. For example, `h:mm` displays `8:01:37` as `8:01`, while `hh:mm:ss` displays `08:01:37`. Regional separators and literal quoted separators are handled separately. Without an available workbook, the fallback is regional year/month/day and 24-hour time without a leading zero.

Other worksheets and unrelated workbook parts are preserved. Existing unfinished-row duration formulas are retained. The workbook is marked for recalculation by Excel. Both 1900 and 1904 date systems are supported. Plain worksheet ranges are the supported target; expanding structured Excel tables is not implemented.

Before replacement, the app checks the file's content hash against the preview and requires exclusive access. A backup named `<workbook>.backup-<timestamp>-<id>.xlsx` is created beside the original by Windows' atomic file-replacement operation. Some network shares deny that operation even with full control; the app then re-checks that the original still matches the preview, copies it to the backup and replaces it with a same-folder rename in one step. A workbook changed since the preview is never overwritten.

## Break reasons

After an unlock, reconnect or sign-in, the background process shows a small, topmost prompt in the bottom-right corner of the work area if the break just ended was longer than the split threshold (10 minutes) and began on the same workday. The first unlock of a day therefore never asks. A sign-in within five minutes after a restart or sign-out also asks: the break starts at the previous lock, or at the previous background process's last stop or heartbeat. The prompt does not take the keyboard focus.

It offers Stand-up meeting, Lunch break, Coffee break, Meeting, Other work and Other break. The most likely reason is highlighted:

- Stand-up: the break starts within the daily meeting window and lasts at most the meeting maximum (09:25–09:40, 20 minutes).
- Lunch: the break meets the lunch rules (minimum length, at most two hours, starting within two hours of the expected lunch time) and no lunch was answered that day.
- Coffee break: at most the coffee maximum (25 minutes, Settings → Breaks); otherwise Meeting.

Choosing a reason saves it and closes the prompt at once. Other work and Other break also save in one click by default, without asking for text. Settings → Breaks has separate **Ask for a description for Other work** and **Ask for a description for Other break** switches, both off by default. When enabled for a reason, its button opens an optional description field, saved with Enter or Save, together with quick choices (Other work suggestions, by default "Megbeszélés", and Other break suggestions, one per line, at most 20); a quick choice saves at once. These switches affect only the popup; descriptions remain editable in the app’s pairs table. A visible countdown closes the prompt after the configured time (40 seconds); it pauses while the pointer is over the prompt or it is active, so typing a description is never cut off. On timeout only a suggested stand-up or lunch is saved, marked as automatic; any other suggestion saves nothing. The close button or Esc skips the question.

Stand-ups, meetings and other work count as work: they never split a work section, even when Ignore daily meeting is off, and are never guessed as lunch. With Ignore daily meeting on, an answered stand-up is preferred as the day's meeting. An answered lunch becomes the day's lunch unless a lunch pair was selected manually. Coffee and other breaks are ordinary breaks and are not guessed as lunch. Answers match a lock/unlock pair when the unlock is within two minutes and the lock within ten minutes of the prompt's times. The Ok column of the lock/unlock pairs table shows the source of each answer, including the estimated lunch and daily meeting, and changes it, including the description with the same suggestions; a manual choice, including "—" for no reason, overrides the prompt's answer and can be reset.

The tray icon's menu lists today's breaks from the Security log, also those before the background process started: every pair longer than the split threshold, the lunch, the daily meeting and any answered pair, with its answer, the estimate or "no answer". Choosing one reopens the prompt with the saved answer highlighted and focused, or the estimate or suggestion when there is none; a free-text answer opens with its description when its description switch is enabled. With the switch off, reopening only focuses the saved reason, and confirming that same reason preserves its existing description. A reopened prompt saves only a new choice: its timeout changes nothing. A choice made in the app's Ok column takes precedence, so such breaks are marked and open the app instead.

## Daily goal and summary

Settings → Daily goal sets the goal (8:00 by default, 0:00 turns it off), the goal notification and the first day of the week (Monday by default). Once a minute while unlocked, and after each unlock or answer, the background process reads today's events from the Security log and computes today's work sections with the app's lunch, meeting and reason choices. The tray tooltip then shows, for example, "ma 6:12 / 8:00 · még 1:48"; an incomplete day is shown as such. When the goal is reached, a Windows notification appears once per workday. Without Security-log read access the tooltip shows only the app name.

The Summary page beside the Log page shows the 60-day history by week and by calendar month: complete days with work, worked time, the goal multiplied by those days and the balance, and the time spent on stand-ups, meetings, other work, lunch, coffee and other breaks, plus breaks longer than the split threshold without an answer. Incomplete days are counted separately and not measured against the goal. Answers that count as work are part of the worked time as well. A period reaching before the available history is marked as partial, and the current one as in progress.

The Security log is circular: on a busy computer it can overwrite a whole night's records within a day. While it runs, the background monitor copies the lock, sign-in, session and System power events it can read into `%LOCALAPPDATA%\CompUsage\Activity\events-<session>.json` every minute (locked or not, kept for 61 days), and the app and the daily goal merge them with the live log. Enlarging the Security log (an administrator setting) keeps more history as well.

## Optional activity tracking

User-approved estimated unlock corrections are kept separately identifiable from Windows events, labelled "Manual unlock (estimated)" and flagged on the day. They participate in the same work-section and export calculations as other openings. The raw event list offers an undo button for a manual correction only; removing it restores the original timeline and any incomplete-day warning. The background daily goal reads the same corrections as the main window.

The background monitor verifies whether Windows reports an active, unlocked desktop after connection or lock notifications, and while polling. It persists the first confirmed open state with the numeric session and logon ID. If a Security unlock is missing (for example during an RDP-to-console handoff), this observation can reopen the matching closed session at its observed time. It is labelled "Unlocked session observed" rather than presented as a Windows unlock event. Nearby native unlocks retain their original timestamps and pair IDs. Sign-outs, reboots, foreign logons and old history without an observation are not repaired by guessing.

Repeated lock notifications in the same closed period save only one activity sample. Existing journals are also supported: duplicate samples within an anchored 100 ms window are coalesced when their input data, protocol and logon agree, retaining a populated sample over an empty copy. Conflicting or more widely separated samples remain ambiguous. Open-state observations and lock samples are retained for 61 days and feed the UI, Excel calculation and background daily goal.

The unelevated `--activity-monitor` process samples the current Windows session's `GetLastInputInfo` about once per second while unlocked. On a Windows session-lock notification it saves the latest sample. It never captures keys, text, application names or screenshots, and never starts the elevated event-log helper. The main window shows collector health and automatic-start registration in Time rules; lock details show the last observed input and idle duration. A stopped collector can be restarted from the status row.

The time-source setting defaults to last input in Remote Desktop sessions and Windows lock time locally. Existing saved choices are preserved. Selecting last input changes lock endpoints consistently across the UI, lunch suggestion, break splitting, TSV copying and automatic Details append. Original Windows event timestamps and manual lunch-pair identities remain intact; the raw event list still shows the Windows times. Existing Excel rows are not rewritten when the mode changes. The default mode is meant for Remote Desktop: locking the RDP client computer does not reach the remote session, which often never locks itself. In a Remote Desktop session it uses the last input for locks, and an input gap of at least the configured length (Settings → Time rules, 10 minutes by default) becomes a break from the last input to the next one, shown as Inactivity (RDP). A gap ended by a lock or disconnect moves that event back to the gap's start. Local locks keep their Windows lock time. The monitor records the RDP flag (`SM_REMOTESESSION`) with each observation, so the mode applies from when activity tracking and this option are on. A missing, stale, ambiguous, different-session or invalid observation falls back to the original lock time. An input cannot move a lock before the preceding unlock. A valid endpoint in the preceding workday is handled by the continuous timeline and calendar clipping. Both modes preserve source seconds.

This is an input-time estimate, not a guaranteed manual/automatic-lock classifier or proof of work. Win+L itself is input, and Windows can count software-generated input too. Samples from before tracking was enabled cannot be reconstructed. Collector history covers the 60-day UI range with a one-day retention margin for workday boundaries. No input is sampled while locked, disconnected or disabled.

## Workday boundaries and measurement evidence

Work intervals are assembled on the continuous session timeline before calendar clipping. A confirmed interval crossing the configured day start is split at that exact instant, with explicitly labelled carried-over and end-of-workday endpoints; those markers are never written as Windows events. Short breaks are merged before splitting, and the minimum-work limit applies to the entire section, so a short calendar fragment of a qualifying section is retained in the UI, clipboard, totals and Excel append. Valid last-input endpoints may fall in the preceding workday. Ambiguous transitions and genuinely missing endpoints stay flagged. A still-open overnight section requires a fresh successful sample from the same session/logon before it can be carried into today.

Day details include **Measurement log**. On new runs the monitor writes compact, append-only JSONL files under `%LocalAppData%\CompUsage\Activity\Measurements`, with 61-day retention. Each span records its session, logon and monitor run, observed time bounds, sampling state, sample count, number of changes to the raw Windows input tick, first/last input-time observations and RDP/local flag. No key contents, mouse coordinates, text or application names are collected. Comparing raw ticks avoids counting sub-second timestamp conversion jitter as activity.

Healthy spans are flushed at least every 30 seconds and at state/minute changes. A separate atomic checkpoint is saved with the five-second heartbeat, read alongside the history without duplicate counts, and recovered on the next startup after a crash. Clean shutdown flushes the remaining observations. A poll delayed more than five seconds creates an explicit measurement gap. Disabled tracking, locked/disconnected state, failed state/input reads, errors and stopping are recorded separately. Unrecorded intervals around starts, crashes, stops and old history remain unknown; the absence of an idle-break record does not establish continuous measurement. The final few seconds before a sudden failure may have no durable evidence.

The UI shows coverage, sample counts and input updates independently. Windows-reported input can include software-generated activity; successful sampling is evidence about observation, not proof that a person worked. Old days have no new coverage data and are labelled accordingly. The new evidence does not retrospectively certify their activity.

## Local data

Settings → Time rules includes **Minimum work to record (minutes)**, defaulting to 6. Closed work sections shorter than this limit are excluded from the work-section list, totals (including the tray goal), clipboard rows and Details append. The exact duration is compared after break merging and activity endpoints: 5:59 is excluded, 6:00 is retained. A current open section remains visible and counted provisionally until it closes, but Details append waits until it reaches the minimum before creating an Excel row. Set the minimum to 0 to disable filtering. Raw events, break pairs and first/last event times remain available; a day containing only filtered sections is not treated as incomplete or counted towards the daily goal. Existing Excel rows are not removed by this filter.

Preferences, manual lunch choices, cached events, and window state are stored in `%LocalAppData%\CompUsage\state.json`. The WebView2 profile lives in the same application data folder. Uninstall keeps this data and all workbooks. No event log, workbook, or user configuration belongs in the Git repository.

Manual daily meeting choices are stored alongside lunch choices in `state.json`, with the same 60-day retention. Existing settings files load with the feature disabled and the new defaults.

Section comments are stored in `SectionComments` in the same file, keyed by work date and exact UTC section start, with 60-day retention. Closing a section or adjusting its end does not change that key. Changing rules can merge/remove starts: comments for absent starts stay retained but are not silently assigned to another section; restoring the original section restores its comment. Emptying the editor removes the saved note. Comments are limited to Excel's 32,767 UTF-16 characters and valid XML text. Refresh/copy/export wait for pending saves, and close waits for the comment queue. A failed save retains its draft for retry; closing after a failure offers an explicit discard choice.

The optional monitor uses `%LocalAppData%\CompUsage\Activity\configuration.json`, separate session journals and small heartbeat files. Prompt answers are kept in the session journals for 61 days; reasons changed in the app are stored in `BreakReasons` in `state.json`, keyed by pair. The UI never writes the monitor's history, and the monitor only reads the settings from `state.json`, never writing UI state. These files stay local and are retained on uninstall.

The background process owns the notification-area icon: a click or Open starts the app or brings its window to the front, today's breaks can be reopened, and Stop background monitor ends the process until the next sign-in or app start. While no background process runs, the open app window shows its own icon instead.

## Build

Prerequisites: Windows x64, .NET SDK 10.0.402, Node.js 22 or later, and PowerShell 7. Source comments and development documentation are in English.

```powershell
./build.ps1
```

The build restores the pinned Velopack CLI from `.config/dotnet-tools.json`, runs C# and UI checks and publishes a self-contained win-x64 application. It creates Setup, a portable ZIP, a complete `CompUsage.Desktop-<version>-full.nupkg`, `releases.win.json` and `SHA256SUMS.txt` under `artifacts/release/`. The channel is `win`. Keep the package ID stable across versions. The build verifies the feed against the full package and exercises update staging with an isolated local package directory.

## GitHub builds and releases

Download installers and portable packages from [GitHub Releases](https://github.com/attixray/computer-usage/releases). Every push, pull request and manual workflow run builds and tests on a GitHub-hosted Windows runner. The resulting packages and checksums are also available as versioned artifacts on the [Actions page](https://github.com/attixray/computer-usage/actions).

To publish a new version, change only the application `<Version>`, commit it, and push a matching version tag such as `v1.3.0`. The workflow rejects a tag that does not match the project version. After all checks and packaging succeed, it verifies the package checksums and publishes a GitHub Release with Setup, the portable ZIP, the full update package, the Windows update feed and the checksum file. Release publishing uses the workflow's repository-scoped token; no personal access token is stored in the project. Branch builds do not publish releases.

```powershell
git tag -a v1.0.6 -m "CompUsage 1.0.6"
git push origin main v1.0.6
```

## Development checks

If local policy prevents scripts, run the commands in `build.ps1` from an allowed shell or use the GitHub Actions workflow. There is no need to weaken machine execution policy.

Useful development commands:

```powershell
dotnet run --project tests/CompUsage.Checks -c Release
npm ci
npm test
dotnet run --project src/CompUsage.App
```

`CompUsage.exe --verify-install` checks the deployed UI assets and installed WebView2 runtime without opening a window or modifying Windows auditing. Exit 0 means those prerequisites were found; this is not an interactive UI test.

`CompUsage.exe --verify-broker` starts an unelevated helper and checks the authenticated, same-user pipe round trip. It does not read the event log, modify auditing, or display UAC. A real UAC transition still needs an interactive Windows check.

`dotnet run --project tests/CompUsage.WindowsChecks` checks read-only ACL construction, read denial without elevation, explicit write escalation, a real non-elevating Security-log read, and native titlebar API acceptance on a hidden window. It never grants permissions, changes auditing or opens UAC. The actual one-time permission change remains an interactive Windows check.

`CompUsage.exe --verify-activity-monitor` checks, with break prompts off, disabled-by-default startup, an isolated collector process and heartbeat, duplicate prevention, a synthetic lock notification, graceful stop via the Velopack monitor hook, and disabled subsequent startup. It uses a temporary journal, does not register startup, change auditing or lock the desktop, and cleans up after itself. The normal build runs it after publishing. A physical lock/unlock cycle and Windows sign-in remain manual end-to-end checks.

The icon's vector source is [design/app-icon.svg](design/app-icon.svg); rendering and palette notes are in [design/app-icon-prompt.md](design/app-icon-prompt.md). To rebuild the checked-in ICO and UI PNG from the rendered artwork on Windows, run `dotnet run --project tools/CompUsage.IconBuilder -- src/CompUsage.App/Assets/app-icon-source.png src/CompUsage.App/Assets/CompUsage.ico src/CompUsage.App/Ui/assets/app-icon.png`. The normal build consumes the checked-in assets and does not generate artwork.

## Structure

- `src/CompUsage.Core`: event parsing, time rules, work sections, workbook preview/write.
- `src/CompUsage.App`: WPF host, restricted native bridge, elevation helper, local state, and local UI.
- `tests/CompUsage.Checks`: deterministic time and workbook checks using generated fixtures.
- `tests/ui-checks.cjs`: DOM-based interaction and localization checks, without launching a browser.
- `.config/dotnet-tools.json` and `build.ps1` pin and run Velopack for Windows packaging.

The release binaries are currently unsigned. Third-party components retain their own licenses; see `THIRD-PARTY-NOTICES.md`.
