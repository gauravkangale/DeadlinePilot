# DeadlinePilot design notes

## Direction
A precise product interface: neutral monochrome surfaces and a single cobalt accent, system sans-serif, centered navigation and a two-pane layout. Quick capture sits on the left; the interactive week navigator and chronological agenda occupy the right. No invented metrics, gradients, unnecessary animation, external fonts or analytics.

## Interaction
- Select a date in the real week strip to filter the agenda; navigate weeks or return to today. Event detail dialogs show real timing, duration, priority and status. Overlapping events are allowed without conflict alerts. The custom calendar expands within its input section; The Quick Capture plus icon submits the current draft. The seven-day strip scrolls horizontally to previous and upcoming dates.
- Overview counts link to real filters/history. Pressed state and semantic labels convey selection.
- Compact fields expand to additional timing and event details. End and estimated duration are synchronized; conflicting events cannot be submitted.
- Deliberate event/metric animations, hover states, pressed feedback, and dismissible notifications. Undo is available for completion and soft deletion; history retains the records. All motion respects reduced-motion preference.
- Keyboard-visible focus, labelled actions and approximately 44px control targets. Use text as well as color for errors and status. Preserve event records when changing appearance.

## Reference review
- [Hallmark](https://github.com/nutlope/hallmark): remove generic ornamental eyebrow text and unnecessary containers; use careful hierarchy anchored to the user's real task.
- [Cloudflare security audit skill](https://github.com/cloudflare/security-audit-skill): keep review scope explicit; inspect boundaries and verify locally. Existing CSP, request bounds, rate limiting, and sanitized links retained. A full formal security audit was not performed.
- [Claude SEO](https://github.com/AgriciDaniel/claude-seo): semantic markup, performance and descriptive metadata. A personal organizer deliberately uses noindex; public discovery is not the goal.
- [last30days](https://github.com/mvanhorn/last30days-skill): source-driven review and date-sensitive chronological filters, not fabricated evidence.
- [Mika](https://github.com/wangzan101/Mika): local-first privacy and progressive disclosure as relevant interaction principles.
- [Magpie](https://github.com/yetone/magpie): explicit control state and restrained local configuration; no provider or credentials added.
- [claude-mem](https://github.com/thedotmack/claude-mem): persistent, reviewable history. This app remains browser-local and does not capture private agent sessions.
- User-supplied UI/UX Pro Max guidance: accessibility, mobile-first responsive layout, interaction feedback, contrast, visible labels, progressive disclosure and reduced motion. The attached text was available; its optional search data and scripts were not installed, so the supplied guidance was applied directly.

## Verification
Test on the local test origin, not the user's existing events: new event, end time and duration, filters, complete/undo, delete/history, theme, browser persistence, and narrow viewport widths. No external dependency installation or upload.

## Live reference review
All seven GitHub READMEs opened in Chrome. The linked live sites were opened as well, including Hallmark, Cloudflare’s vulnerability-harness article, Claude SEO and its linked Skool community, Mika, Magpie, and Claude-Mem. Last30days and the Cloudflare skill had no separate product link in About. Tested Hallmark’s theme deal, draggable comparison, filtered gallery and modal navigation; Mika’s feature tab and video switch; Magpie’s stateful routing tabs; Claude SEO’s expandable FAQ; Cloudflare’s theme toggle; representative scroll, hover, and keyboard-focus behavior. These actually observed controls informed the week strip, selected states, conflict suggestion, modal details, disclosure, and restrained motion. This is a planner, not a copy of a landing page.

## Heron-inspired experiment
The interactive planner checkpoint is retained on `checkpoint/weekly-planner`. On `experiment/heron-ui`, the design uses a locally generated paper grain, architectural frame and hairline grid, monochrome typography, orange signals, a spring-damped square drafting cursor with coordinate guides on the week canvas, stepped pixel hover transitions, and rolling navigation labels. The reference was inspected live in Chrome: the homepage cursor, navigation menu hover, ruled canvas and animated geometric panels. The separate dashboard page did not load in that browser. Original design elements and code replace the reference's assets; all planner functionality is preserved. Reduced-motion users and text-entry controls use their native cursor.

## Field notes refinement
Added a live, clickable next-event briefing with a local clock and countdown, measured daily timed-load bars and weekly booked duration, high-priority indicators, and optional location and notes, editable and searchable in the same local event store. No placeholder activity was introduced. The slash key focuses agenda search; motion remains optional. The initial Heron commit remains in history.

## Ink reveal and available local workspace
Ink-reveal animation traces an uneven, advancing edge across headings, reveals newly added event names and dialog headings, and respects reduced motion. The Local Workspace badge is now a keyboard-accessible open-workspace control with current record counts, history navigation, and a local JSON backup download. No authentication or network exposure was changed.

## Firebase Hosting edition

The free static edition preserves the full planner UI and runs the deterministic scheduler entirely in the browser. It does not use a paid AI connector. Run `python3 firebase/build.py`, then `PYTHONDONTWRITEBYTECODE=1 python3 firebase/test_planner.py` to compare the local scheduler against the Python implementation. Deploy only the generated four assets with `firebase deploy --project grv-dp --only hosting`. Browser event records are not part of deployment.

### Daily timeline
The Timeline navigation tab opens a 24-hour local calendar in the existing right-hand workspace, leaving the shared layout intact. The same seven-day strip occupies the same position and preserves its visible date range between Schedule and Timeline, without duplicate date headers or controls. The 24-hour ruler runs left to right without vertical grid lines, with numbered event layers stacked vertically; horizontal strokes show exact start and end times, multi-day intervals are clipped to each selected day, overlapping events remain separate, and single deadlines appear as markers. Completed events remain visible; deleted events stay in History. Hovering reveals titles and timing, while clicking opens the existing event detail dialog. Date navigation and the current-time marker use the device's local timezone. No data is sent to an external service.

Start and optional End date/time are adjacent in Quick Capture. The 24-hour time picker disables all end dates, hours and minutes that precede or equal the chosen start. Later-day early hours remain available, and the timeline ruler uses 00–24 without repeated AM/PM labels.

Quick Capture now exposes only event name, start, optional end, link and platform/location. Existing event metadata is retained when editing; new events use the default category and priority.

The shared page heading now uses original outlined architectural lettering, small registration ticks, and a cursor-following irregular two-layer ink mask, inspired by hovering over the Heron footer. Touch and reduced-motion modes retain solid readable text.

Timeline measurement: on fine-pointer hover, hourly and quarter-hour guides appear against the original horizontal lanes. A dashed crosshair and 24-hour minute readout track the pointer, including horizontal scrolling; leaving the chart restores the clean view.

Quick Capture now defaults start to the current local minute and end to one minute later (strict chronology). The date and calendar icon still open the inline editor; hour and minute digits support vertical scrolling, touch dragging and keyboard arrows. The top bar displays the live local date and time.

The heading date is removed in favor of a larger live header clock. Every day/month/year/hour/minute segment supports direct scrolling and shows a raised, perspective-rendered value wheel with nearby selectable values; the end lower bound and calendar icon remain intact.

The floating wheel has been replaced by a transparent cylindrical reel clipped to each existing date/time segment, with no overlay or browser tooltip. The drawing cursor now follows a short tapered, fading curved path based on actual pointer samples rather than a straight tether.

The inline date/time reel can now expand vertically to reveal adjacent values without any opaque overlay or width change. The footer uses an architectural grid, real product navigation, public creator links verified on grvua.me, an explicitly non-sending demo newsletter, and a large cursor-ink wordmark.

Date/time fields stay compact; a narrow transparent reel now appears directly above the active digit without resizing the form. Footer workspace links and creator/local dialogs use a four-sided drafting-sheet close/reveal transition, and the mission CTA uses a stepped ink sweep.

The footer and local workspace now use a slower 720ms close and 760ms reveal. Every footer link, including external projects, social profiles and mailto, uses the transition on ordinary activation while preserving its native destination and modified-click behavior. The transparent 3D reel is centered precisely on the active digit with a narrow, softly blurred background; fields keep their original dimensions.

Reel input is deliberately less sensitive (46 wheel pixels per step, 28 touch pixels), with a 340ms ease-out roll. External links activate at the fully closed midpoint so the old page does not reappear before navigation. Open Workspace retains its orange resting state and shares the Schedule navigation’s vertical text roll with a restrained dark hover.

Navigation transitions retain their original 720ms/760ms duration and seamless midpoint handoff, now with fine drafting grids, measuring ticks, four registration corners, and a traced isometric DeadlinePilot emblem and real destination label. Reduced-motion users still navigate directly.

Local Workspace now supports validated JSON backup imports in addition to exports. A preview reports new versus already-present event IDs before the user confirms a strictly additive merge. Existing entries, completed/deleted history and metadata remain untouched; malformed files and storage failures do not change records. No data is uploaded.
