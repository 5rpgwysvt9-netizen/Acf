# Mobile app changes: handoff

Project: Al Insania Charity Foundation staff app for iPhone and Android (`mobile/`, Expo SDK 58, React Native, TypeScript). One codebase for both phones.
Branch: `claude/hello-sbdcd3`. This patch is commit `80f9332` (29 Nov 2026). It applies the web's `DESIGN-CHANGES.md` to the phone app.

Section 1 to 8 describe this patch. Section 9 lists every earlier mobile patch in short.

---

## 1. Published

| Phone | Branch | Update group (use this one) |
|---|---|---|
| iPhone, Expo Go | `go` | `14631bad-1c28-4585-8d81-fd8446e79d87` |
| Android app (APK) | `preview` | `3cd557fa-f0f3-4688-abd7-04df7aa50e1e` |

- iPhone link: `exp://u.expo.dev/e65bb069-1b40-43c8-a0a6-7224487a79a4/group/14631bad-1c28-4585-8d81-fd8446e79d87`
- Android: the app checks for updates when it opens and uses the new version on the next open. No new APK is needed.
- Each branch has a separate iOS and Android group. Always give the iOS group for the iPhone.

---

## 2. Base design (tokens)

File: `src/ui/theme.ts`. Values copied from the web's `style.css` (DESIGN-CHANGES section 1).

| Token | Before | Now | Use |
|---|---|---|---|
| `bg` | `#f2f3ef` (grey-green) | `#ffffff` | page background |
| `ink` | `#121212` | `#111111` | headings, main text |
| `text` | `#2c2c2c` | `#3b3b3b` | body text |
| `muted` | `#666a62` | `#737373` | secondary text, hints |
| `line` | `rgba(0,0,0,.06)` | `rgba(0,0,0,.08)` | borders, dividers |
| `cardLine` | `rgba(0,0,0,.04)` | `rgba(0,0,0,.035)` | card edge |
| `fill` | `#f3f3f0` | `#f1f1f1` | grey fills, tiles |
| `soft` | (new) | `#ebebeb` | chat search, chips, composer bar |
| `onAccent` | (new) | set by branding | text and icons on accent buttons |
| radius lg / md / sm | 24 / 18 / 14 | 28 / 20 / 14 | cards / inputs / small items |
| shadow | green tint | `0 10px 30px rgba(0,0,0,.06)` | cards |

- Grouped lists (Settings, profile, every `Group`) now have a thin `line` border, so they stay visible on the white page (as the web's `.ios-group`).
- The old grey-green `#e9eae5` in chat is replaced by the neutral `soft` grey.
- Rule: the accent colours (`lime`, `lime2`, `accentSoft`, `brand`, `onAccent`) are read while drawing. They are never put inside `StyleSheet.create`, so a new branding colour reaches every screen.

---

## 3. Branding from the server (DESIGN-CHANGES section 2)

New file: `src/ui/brand.ts`. Start-up and refresh: `src/app/runtime.tsx`.

### 3.1 Where it comes from
- `GET public/branding`, no sign-in, the same call the web's `boot.js` makes.
- The last copy is kept on the phone and applied **before the first screen is drawn** (no flash of the old colour).
- The newest copy is fetched at start, when the connection returns, and when the app comes back to the front (at most every 10 minutes).
- When it changed, every screen is drawn again at once.
- An older server without this call, or no connection: the last look stays. The built-in look is used if nothing was ever saved.

### 3.2 What the phone takes from it
Only known fields with sane values are used. Anything else falls back to the built-in look.

| Field | Phone behaviour |
|---|---|
| `accent` (`#rrggbb`) | The accent everywhere: main buttons, selected chips, switches, progress bars, chart bars, chat send and mic, unread count. **Used exactly as chosen, never darkened.** |
| `ink` (`auto`, `dark`, `light`) | Text and icons on accent buttons. Automatic: relative luminance below **0.179** gives white, otherwise `#121212`. `dark` is `#121212`, `light` is `#ffffff`. |
| `name_en`, `name_ar` | The foundation name (top bar, sign-in, form headers). |
| `logo` | The foundation logo (top bar, sign-in, form headers). A full address, or a path on the server. Anything else is ignored. |
| `currency` (3 capital letters) | Every amount (`PHP 1,234`). Hidden amounts show the currency and dots (`PHP ••••`); the web shows only `••••`. AED is used only until the server sends a currency. Attendance pay keeps the currency the server sends with it. |
| `date_format` (`short`, `long`, `numeric`) | Dates: 3 Nov 2026, 3 November 2026, 03/11/2026. |
| `languages`, `default_lang` | Only switched-on languages are offered. With one language on, the language buttons disappear (top bar, sign-in, Settings). With no own choice, the default language is used. A new default is used from the next open, never in the middle of work. If the System Admin switches off the language a phone was using, that phone changes to a switched-on language at its next open and restarts once to turn the screens the right way (at most once a minute, so it can never loop). |
| `bar`, `favicon`, `icon`, `app_name` | Read but not used on the phone (they belong to the browser and the home-screen icon of the web app). |

### 3.3 Derived colours
- `lime2` (light bars): the accent mixed 45% with white (web `--lime2`).
- `accentSoft` (soft tints, banners): the accent mixed 82% with white.
- `brand` (small text and ticks on white: links, check marks, Cancel, "Applied"): the accent darkened from 42% until it reads at **4.5 : 1** on white. This is only for small text; the accent itself is never darkened.
- With the built-in lime `#9acd32`, the old values are kept exactly.

### 3.4 Live values on 29 Nov 2026
The live server sends accent `#e6ea1c` (yellow), ink `auto`, currency `PHP`, date format `short`, both languages. So the app turned yellow, and amounts show **PHP** instead of AED. Change these in **Branding and settings** on the web if they are not intended.

---

## 4. Components

| Component | File | What it is | Used on |
|---|---|---|---|
| Buttons | `src/ui/kit.tsx` | Main button: accent background, `onAccent` text, **regular weight (400)**, never two lines (a long label shrinks to 80% first). Outline and danger buttons also stay on one line. | everywhere |
| File chooser | `src/ui/FilePick.tsx` | The web's dashed box (`ufb-pick`): dashed border, radius 18, grey icon tile `#f1f1f2` with an upload icon, bold "Choose a file", what is allowed ("ZIP", "images, PDF"), and under the box the chosen file with its size, or "No files chosen yet." After a choice the border turns solid in the accent. | Updates (zip and signature), partner report form |
| Status screen | `src/ui/StatusScreen.tsx` | The web's centred status screen: an animated ring of dots and one line, **no title and no button**. It tries again by itself every 8 seconds and when the connection returns. Red ring of strokes for "could not load", amber ring of dots for "no connection". Stands still when Reduce motion is on. | load errors and offline states on 17 screens (see section 5) |
| Timeline | `src/ui/Timeline.tsx` | The web's activity timeline (`.al`): one white box, a small round icon per item, a thin line joining them, title, time, detail, a chip (Applied / Undone / Failed) and an action. | Updates history, Work activity |
| Hero card | `src/ui/Bento.tsx` | The web's `mo-hero`: title, line under it, big figure with a small unit, a grey "Add New" pill, up to three grey tiles. | Home |
| Mini card | `src/ui/Bento.tsx` | The web's `mo-mini`: icon and label, value, one-line note (red when something needs a look). Two per row. | Home |
| Form header | `src/ui/kit.tsx` (`FormHead`) | The foundation's round logo and name on top of a form (web `wz-brand`). | add-orphan form, orphan report |
| Big text | `src/ui/kit.tsx` (`BigText`) | Forms filled in for the foundation: questions 17 pt, answer boxes 61 pt tall with 22 pt text, long answers 128 pt, buttons 59 pt. Covers text fields, choice fields and date fields. | add-orphan form, orphan report |
| Logo | `src/ui/BrandLogo.tsx` | The branding logo, else the built-in one. | top bar, sign-in, form header |
| Sheets | `src/ui/kit.tsx` | **One scrolling area per sheet.** The inner scroll boxes with a fixed height were removed from 15 sheets, so long lists are no longer clipped. | all sheets |

Sheets keep Apple's layout (Cancel at the start, title in the middle, pull down to close), which was chosen earlier for the app, instead of the web's close button at the top right.

---

## 5. Screens

| Screen | Change |
|---|---|
| Home (office roles) | Hero card "Orphans" (count, Add New, tiles Latest orphans / Applications / Search) and mini cards: Active, Pending, Bank verified, New applications ("to review" in red), Payments, Projects. Chart cards stay below. |
| Home, Security, Website (not loaded) | Only the centred status screen, no page title. |
| Updates | Build and key as two small facts; dashed chooser for the zip; "Upload and update"; a fold-out "Signature file" with its own chooser and "Check first"; history as a timeline with the Undo button inside the item. Undo still asks "Put the previous version back?" (as the live web today). |
| Partners | The report form upload is the dashed chooser. |
| Work | Recent activity is a timeline (time in the foundation's date format and a 12-hour clock). |
| Add orphan | Logo and name on top, step counter, step title 24 pt, big questions and answers, big buttons. |
| Orphan report | Logo and name on top, big questions and answers. |
| Sign-in | Branding logo and name; Sign in button in the accent with `onAccent` text; the "remember me" tick on the accent; language link hidden when only one language is on. |
| Top bar | Branding logo and name; language button hidden when only one language is on. |
| Settings | Language row hidden when only one language is on. |
| Chat | "+" button, selected filter chip, unread count, send and mic buttons (also in the voice recorder): `onAccent` text and icons. The "lime" chat theme follows the accent. The chat's grey-green fills (search, chips, day dividers, system lines, composer bar) are now neutral grey. |
| Letter circles | A person's initial in a circle, and an orphan photo's placeholder, are on the accent with `onAccent` text. |
| Chart cards | The data-set switch under each chart is on neutral grey (was grey-green). |
| Orphans list | "Add orphan" button: `onAccent` text and icon, regular weight. |
| Projects | Budget label shows the foundation's currency. |
| Status screens on | Payments, Reports, Projects, System, Files, Notifications, Chats, New group, Orphans, Applications, Family, Partners, Work, Updates, Security, Website, Home. |
| Dates in the branding format | date fields, audit days, education dates, teacher contracts, files, signed-in devices, attendance holidays, work activity. |

---

## 6. Text (English and Arabic)

New strings, each in `en.json` and `ar.json`:

| Key | English | Arabic |
|---|---|---|
| `fp_one` | Choose a file | اختر ملفًا |
| `fp_many` | Choose files | اختر ملفات |
| `fp_none` | No files chosen yet. | لم تُختر ملفات بعد. |
| `fp_any` | Any file | أي ملف |
| `ss_offline_s` | Check your connection. What you saved on this phone will be sent when you are back online. | تحقّق من اتصالك. ما حفظته على هذا الهاتف سيُرسل عند عودة الاتصال. |
| `ss_error_s` | Something went wrong. Try again in a moment. | حدث خطأ ما. حاول مرة أخرى بعد قليل. |

New icon: `upload` (the web's file chooser arrow).

---

## 7. Decisions made, and what is not done

### 7.0 For the web chat
- **CSV of payments:** the web names the amount column `amount_` plus its fixed `A.CUR` (AED), not the Branding currency. The phone does the same, to match. If the currency is PHP, both should use the Branding currency; change the web first, then the phone (`src/features/money/ReportsScreen.tsx`, `paymentsCsv(rows, currency())`).
- **Hidden amounts:** the web shows `••••`, the phone `PHP ••••`. Say which one you want.
- **Branding call the phone relies on:** `GET public/branding`, answer `{ "data": { name_en, name_ar, app_name, accent, bar, ink, languages, default_lang, currency, date_format, logo, favicon, icon } }`. If a field is renamed, tell the phone side.

### 7.1 Open questions of DESIGN-CHANGES, as decided for the phone
1. **Button text weight:** regular (400), the same as the live web's CSS today. The document says "light"; change `onAccentWeight` in `theme.ts` if light or bold is wanted.
2. **Contrast warning:** not in the app. It belongs on the web's Branding screen, where the colour is chosen.
3. **Dark mode:** the app has no dark mode; it stays light.

### 7.2 Waiting for the server (UPDATE-131 is not live yet)
- One-time codes wording (accounts, orphan accounts, teacher accounts, single reset).
- Undo asking for the person's own password ("Type your own password to confirm"). The live server does not check a password yet, so the phone still asks "Put the previous version back?".

### 7.3 Not built yet on the phone (new pages, not only design)
- Teacher monthly report page (`edu-report` on the web), with the organisation field locked to "الفلبين - مؤسسة الإنسانية الخيرية".
- Face-scan screen with the circle and its hint. The phone clocks in with the phone's own camera for now, so the new "Keep your face in the circle" hint is not shown.
- Attendance new day layout and "Add time" with HR approval.
- Applications inbox with the three-dots menu.
- Files as an expandable folder tree.
- Website editor with vertical tabs.
- Breadcrumbs on orphan and teacher profile bars.
- Gradient file bar on Updates (the live page shows the dashed chooser; the bar was not found in its current code).

---

## 8. Tests and checks

| Check | Result |
|---|---|
| Type check (`tsc`) | passed |
| Lint (`eslint`, no warnings allowed) | passed |
| Unit tests (Jest) | 40 suites, **336 tests passed** (16 new: `brand.test.ts`, `design.test.tsx`; Updates tests changed for the new choosers) |
| Every screen for 10 demo roles, every button pressed (demo server, fictional data) | **10 passed** |
| Offline: download, then no network, every screen for 10 roles | **10 passed**; online-only screens say they need a connection, none crash or show nothing |
| Look | Checked at 390 px wide, 2× density, in the built-in lime, the live yellow and a dark blue accent (white text on dark blue). Browser preview, not a real phone. |

New tests cover: the ink rule (light and dark colours, Black and White choices), unsafe branding values ignored, the accent reaching buttons, readable small text for any accent, language choice, currency and date format, logo address, the file chooser (dashed, then solid with the file name), buttons on one line with regular weight, big text and the form header, the status screen (no button, retries every 8 s, not while offline), hero and mini cards, the timeline.

---

## 9. All mobile patches so far (short)

| Date | Commit | What changed |
|---|---|---|
| 29 Nov 2026 | `80f9332` | **This patch:** web design changes (sections 2 to 8). |
| 25 Nov 2026 | `774ed41` | Chat redesign: chat list (search, All / Unread / Groups, times, ticks, unread), chat screen (day dividers, sender names, system lines, copy, read-only line), group info (Members / Media / Settings), photo viewer. Status, calls and export shown greyed "coming soon". |
| 25 Nov 2026 | `b48f942` | Offline readiness: smart "Download for offline" by role, automatic background run, saved copies for applications, education, notices, partners and chat info. |
| 25 Nov 2026 | `ed57546` | Says how updates apply: checked on open, used on the next open. |
| 25 Nov 2026 | `c8c5045` | Orphan profile: edit one field at a time (tap, edit, Cancel / Save). |
| 25 Nov 2026 | `2bb2172` | Accessibility settings: text size, bold text, high contrast text, reduce motion. |
| 25 Nov 2026 | `5da05a9`, `5aab665`, `e3281ee` | Partner logos: logo-only partner bar, no logo in the partner page header, logos in Departments and the chooser. |
| 25 Nov 2026 | `0b6d9a2` | Settings copied from the website. |
| 25 Nov 2026 | `ae9c1fb`, `e6accbf` | Chart cards on every role's home; President home like the website; chat animation. |
| 25 Nov 2026 | `472bd3d`, `38c4f4b` | Lists and sheets in Apple's style (grouped lists, Cancel, pull down to close). |
| 25 Nov 2026 | `81040a3` | Profile photos beside people; change or remove your own photo. |
| 25 Nov 2026 | `aaaaa05` | Sign-in screen like the website. |
| 24 Nov 2026 | `d3a5be5`, `0b0db70`, `a2f8143` | Automatic updates (EAS Update) with a version check, so an update never reaches a phone build that cannot run it. |
| 24 Nov 2026 | `2ff5927` | Review fixes: voice messages, iPhone keyboard, pull to refresh, swipe back, date pickers. |
| 24 Nov 2026 | `afe23e7` | Phase 7: notifications, links from notifications, push (phone side), accessibility pass, release material. |
| 24 Nov 2026 | `63fde2f`, `d982222`, `f723551` | Phase 6: Website editor, System, Security, Updates, Accounts, Getting started. |
| 24 Nov 2026 | `53dbd6a` | Phase 5: orphan report (PDF, batch ZIP), Files and backup, document viewer, orphan accounts. |
| 24 Nov 2026 | `0abb125` | Phase 4: chat with groups, photos, voice notes, cards, and sending while offline. |
| earlier | | Phases 0 to 3: sign-in, offline engine, Aytam (orphans, applications, family), payments, projects, reports, audit, partners, work, attendance, education. |

---

## 10. Files of this patch

| File | What it does |
|---|---|
| `src/ui/brand.ts` | reads, checks and applies the branding; ink rule; text tint; language choice; logo address |
| `src/ui/theme.ts` | the tokens (section 2) |
| `src/ui/kit.tsx` | buttons, fields, big text, form header, grouped list border |
| `src/ui/FilePick.tsx` | the dashed file chooser |
| `src/ui/StatusScreen.tsx` | the centred status screen and the dot ring |
| `src/ui/Timeline.tsx` | the timeline |
| `src/ui/Bento.tsx` | hero and mini cards |
| `src/ui/BrandLogo.tsx` | the branding logo |
| `src/i18n/index.ts` | foundation name, currency and date format from branding |
| `src/app/runtime.tsx` | loads the saved branding before the first screen, fetches the newest |
| `src/features/**` | the screens in section 5 |
| `__tests__/brand.test.ts`, `__tests__/design.test.tsx` | the new tests |
| `__tests__/admin-system.test.tsx` | Updates tests changed for the new choosers |
| `src/ui/iconData.ts` | the new `upload` icon |
| `README.md` | a short "Design changes" section |
| `docs/MOBILE-CHANGES.md` | this file |

---

## 11. Follow-up patches (after the design patch)

### 11.1 Web screens matched (from screenshots)
| Screen | What changed |
|---|---|
| Home (President) | Attendance card: centred title, "Open attendance", grey area with the figure, label pill and a smooth 7-day line. Summary rows (Staff active now, Orphans in care, Teachers, Projects). "Staff portal" under the name. Bar charts follow the accent. |
| Departments | Partner folders (stacked papers, logo tile, status in capitals, Arabic name, about text); shared cards with the accent tab. |
| Partner page | Department cards; the back bar title is centred on every screen. |
| Education | Breadcrumbs, count, search, rows with initial circle and pills, rows per page and page numbers. |
| Teacher | Breadcrumbs, header card, underline tabs (Profile, Contract & salary, Progress, Report for sponsored), grouped label/value lists, sponsored rows when the server sends them, read-only monthly report. |

### 11.2 FOUNDATION-CHANGES-FOR-MOBILE-APP.md (UPDATE-126 to 134)
| Section | Done on the phone |
|---|---|
| 2 Branding | `cards` (`border` or `white`): white cards with a soft shadow on a light grey page; outlines stay with high contrast. |
| 3 Sign-in | "Ask the office for a new sign-in code" under a failed sign-in with an account name (no @). Sign-out already deletes the offline copy. |
| 3 Attendance line | Never below zero; three equal steps; tap a day (date, clocked in, late); refresh every minute, on return to the front and when online again; note and flat line for an empty week. |
| 4 Photo updates | Menu item (needs `updates.review`), screen with Due / Waiting / Done and counts, search and sort, three-dots menu (copy and share the form link, Edit the form, Schedule for everyone with `updates.form`), update detail (ticks for answers and photos, Approve selected, Reject with note, choose the orphan when none matched), profile schedule (Every month / Every 3 months / Not asked), Home card, push link `photo-update?id=` and the Arabic title. |
| 5 Orphan number | `ref` may be null: nothing is shown, never "null". Lock icon and hint on the profile. Search by `150264` or `ACF-150264`. The number is not in the edit form. "Orphans without a number (N)" sheet and "Orphans that share a number" (`children/numbers`, `PATCH children/{id}/number`, digits only, locked once set). |
| 6 Sort menu | One "Sort by" menu (Default order, Newest, Oldest, Name A-Z / Z-A, Age, Number, Status, Sponsor, Last updated) on Orphans, Teachers, Applications, Families, Files and Photo updates. Done on the rows already on the phone (works offline); empty values last; Arabic compared without vowel marks; the choice is kept per list on the phone. Applications and Families got a search box. |

### 11.3 Not done yet from that file
- The family's public photo-update form (`/orphan/update`) is a web page; the staff app shares the link but has no form of its own.
- Photo cut to 3:4 on the phone is for that public form only.
- Sign-in account tab for sponsored teachers and the one-time code wording (UPDATE-131 pages).
- Keeping one trusted-device key per account is left to the existing session code (not changed).
- The profile's photo-schedule summary (`photo_updates`) is shown from whatever fields the server sends (`every`, `last_at`, `due_on`, `waiting`, `history`); check on a phone with the live server.

---

## 12. UPDATE-136 to 143 (MOBILE-APP-CHANGES-UPDATE-136-TO-143.md)

| Update | Done on the phone |
|---|---|
| 136 Top bar picture | Only the round picture; a person icon when there is none (no letter, no name). The last picture is kept in the app's private folder, keyed by user id and picture version (older copies deleted), so it shows at once and offline. Sign-out deletes it. |
| 137 Gallery | One full-screen viewer (close, title, "2 of 4", swipe and arrows that wrap, pinch zoom on iPhone, strip of small pictures, "not available" message). Opened from the orphan's photos, application photos, photo-update photos (small magnifier on each picture), picture documents and the Files preview. PDFs still open in the system viewer. |
| 138 Settings, bar, Orphans settings | Settings is personal only (no list of places). Tab bar: up to five; with more than four places, three places, More, Settings (always last). Applications and Photo updates are in no menu; Reports only for people without the orphans department. The Departments tab stays lit on orphans, applications, photo updates, reports, profiles and Orphans settings. New Orphans settings screen from a gear on the Orphans list: Applications and Photo updates (with counts from the dashboard), Reports, Orphan accounts. |
| 139 Design preference | `design` (`classic` or `beta`): a switch "New design (beta)" under Language in Settings; sent with `PATCH me/preferences`; a copy stays on the phone so the next start opens in the right look; read from the user at sign-in and refresh; removed at sign-out. Missing or unknown means classic. |
| 140, 141 Beta look | Page `#F6F8F7`, ink `#1C1C1E`, muted `#8E8E93`, grey fill `#F1F3F2`, cards with a 1 px line and a soft neutral shadow (no glow), radii 22 / 16, sheets 30, main button with a light-to-accent gradient, Beta charts in accent light to accent (no dark blend), icons black on grey tiles, round search and sort pills with a darker line on focus, Home in the middle of the tab bar, top bar with only the bell and the profile picture. |
| 143 Parallax | Beta, phones: an accent gradient hero behind the page (half speed, fades), the top bar leaves with the content, the page sheet (rounded top corners) slides over the hero, the status bar follows the accent then the page colour after about 60 px. Reduce motion keeps the layers without moving the hero. Used by every main screen that scrolls (Home, Departments, Settings, lists, admin screens). |

### 12.1 Not done, and why
- **Save to the photo library** (gallery): left out on purpose. The project rule is that private photos never go to the gallery or shared storage. The viewer has no Save button.
- **DM Sans font**: the system font is used (adding a font package is possible later without a new build).
- **Beta on screens opened on top of a section** (profiles, forms, chat room): they keep their normal top bar and have no hero; only the main sections have the Beta header.
- **Partner bar on Applications in Beta**: not shown in the Beta header.
- **Import from Excel and Update from the form sheets** (Orphans settings): web sheets, not in the app yet.

### 12.2 UPDATE-144 (MOBILE-APP-CHANGES-UPDATE-136-TO-144.md)
- **Application documents and photos are two separate galleries.** A tap on a document opens the documents gallery (`applications/{id}/documents/{n}`) at the tapped one, each titled with its type, with "Documents sent · 2 of 3" under the title. A tap on a photo opens the photos gallery. A document that is not a picture (a PDF) opens in the system viewer instead.
- **Beta bottom bar:** always visible; the hero's gradient (160°, light accent to accent at 80 %), no border and no shadow; icons in the readable ink from Branding; the open place is a white round pill with its icon in accent-d2 (`mix(accent, black, .42)`). Checked on lime, green, dark blue and yellow.
- Room under the last item of every Beta screen (100 px plus the safe-area inset), so the bar never covers content.

### 12.3 UPDATE-145 to 147 (MOBILE-APP-CHANGES-UPDATE-136-TO-147.md)
- **145 Gallery:** the arrows sit outside the zoom area (their own touch), and the title, picture and strip follow the picture you moved to. Tested: arrows, wrap, thumbnails.
- **145 Beta shell:** a page-coloured fade behind the bottom bar runs to the very bottom edge; the status bar keeps the accent until about 150 px of scroll, then takes the page colour; the header behind the page has no curve of its own; the page sheet runs edge to edge with a 28 px top radius.
- **146 Chat field:** one rounded pill in the accent colour with Plus, the message field (no border or fill of its own), Smiley (an emoji sheet with the website's list) and Mic; outside it a Thumbs-up that sends 👍 at once and turns into Send as soon as there is text. The camera button left the pill; photos are in the Plus menu.
- **146 Education settings:** a gear next to "N teachers" opens a sheet. "Teachers without a number (N)" (Education manage; only when some active teachers have none) lists them with a numeric field and Save (`edu/teachers/numbers`, `PATCH edu/teachers/{id}/number`; KFT-, ALM- and MAT- are dropped), and lists teachers that share a number. Submitted reports, Import from sheet and Accounts for all sponsored teachers stay on the website for now.
- **146 Public pages:** the sign-in and welcome screens already have no staff header or hero (Apply and Send new photos are web pages).
- **147:** the new `attendance.kiosk` permission (and the photo-update permissions) have English and Arabic labels in the account permission list. The door-tablet HR pages are not in the app (the file says the app need not copy them).


## 13. Fixes after UPDATE-147 (from the phone screenshots)

### 13.1 Bottom bar colour (Beta)
- The accent gradient now fills the whole bar on iPhone and Android (it is drawn on a fixed 100 × 100 grid that stretches to the bar, instead of percent sizes that some phones drew only partly).

### 13.2 Notifications open again (NOTIFICATIONS-GUIDE-FOR-MOBILE-APP.md)
- **Links:** the server now sends links without ".html". The app reads both forms: `application?id=N`, `photo-update?id=N`, `room?c=N` and `room?id=N`, `edu-teacher?id=N`, `security?ip=…`, `attendance`, `attendance-door` (opens Attendance; the door-tablet pages are web only), `settings`, `family` and the other section names. A leading `/` or `/app/` is accepted. Web addresses with a scheme are never opened. An unknown link keeps the person on the Notifications screen.
- **Tapping a row:** marks that notice read, refreshes the list and the bell, then opens the link. A section the person may not open shows "You do not have access to this." and stays on the list.
- **Icons:** chat bubble, document, camera (photo update), book, shield, bell (unknown types too).
- **Arabic:** the known English titles are shown in Arabic (the guide's pairs, for example "New orphan application" → "طلب كفالة يتيم جديد", "N not arrived" → "لم يصل N"); bodies are shown as sent.
- **Push:** the phone registers its Expo push address with `POST me/push-token` (`provider: expo`, platform, device name, app version) after sign-in, at every app start and when the address changes; `DELETE me/push-token` at sign-out before the session ends. Android channel `default` with high importance. A push that arrives while the app is open refreshes the bell; the app icon number follows `notices/count → total`. A push tapped while signed out opens its screen after sign-in (kept in memory only).
- **Settings:** new switch "Notifications on this phone" (`PATCH me/preferences {"push": …}`); when the phone itself blocks notifications for the app, a short hint says to turn them on in the phone's settings.
- **Note:** pushes arrive only after the System Admin turns on Expo push in the web app (System → Push). Expo Go on Android cannot receive pushes; the installed APK can.

### 13.3 Waiting for the server code
- (Done in section 14: Submitted reports, Accounts for all sponsored teachers and Import from sheet are now in the app.)


## 14. Items from INSANIA-FULL-FEATURE-REFERENCE.md (UPDATE-4 to 149) that were missing

Built from the live website's own pages. The local demo server is older and does not have these endpoints, so they were tested with recorded answers (Jest), not against the real server yet.

### 14.1 Monthly performance report of a sponsored teacher
- **Teacher:** "My report" in the menu (`teacher.self`) and a row in Settings. `GET me/teacher`, `GET/PUT me/reports/{YYYY-MM}`.
- **Education staff:** teacher page › Report tab › "Open the report"; `GET edu/teachers/{id}/performance`, `GET/PUT …/performance/{month}`, `POST …/review` (Mark reviewed, in the ⋯ menu with the log of who sent, corrected or reviewed).
- The form is in Arabic only, in the same order, wording and rules as the website: one question per page, progress bar, notes on the first page, the organisation fixed ("الفلبين - مؤسسة الإنسانية الخيرية"), the country list, 0–5 for sermons, Yes/No cards, numbers with − and + (Arabic digits become 0–9), follow-up questions only when the answer before says there is something. Every Next saves the draft. The check page shows each part with "n of m answered" and Edit. Sending needs every asked answer, «نعم» on the pledge and at least one photo; the first problem is opened. Photos: up to 10, made smaller (1600 px, JPEG) before sending, shown with the sign-in only (never saved to the phone's gallery), deleted with a confirm.
- A sent report is read only for the teacher. Staff can correct a sent report ("حفظ التصحيح"; moving between pages does not save) and mark it reviewed. The layout stays Arabic even when the app is in English.
- Notice links `edu-report?id=&month=` and `edu-reports` open these screens.

### 14.2 Education settings (gear)
- **Submitted reports** (`education.view`): month arrows, "n of m submitted", drafts and not started, filter pills, search, rows with number, date, who filled it, corrections and Reviewed; Edit/Add opens the report; "Add a report" picks a teacher; "Download as a spreadsheet" (the website's columns; shared once, the file is deleted after).
- **Import from sheet** (`education.manage`): sponsoring partner, "Use the list that came with this update" (`edu/teachers/import-bundled`) or a sheet file (xlsx/csv, `edu/teachers/import`); the server first checks (nothing added) and shows new / already in / repeated / no number / left out, the columns it used (can be changed and checked again) and the first ones to be added; then "Import N teachers".
- **Accounts for all sponsored teachers** (`education.manage`): "w of t have an account", my password, made in batches; the passwords are shown once and can be shared as a spreadsheet; people who got no account are listed with the reason.

### 14.3 Done earlier in this round (published together with this patch)
- Chat: long-press actions (six reactions, reply, forward, star, copy, delete), Favourites filter.
- Name change requests (family/teacher accounts ask, staff approve on the person/teacher page), accessibility choices saved on the account, "My card on the website", one-time codes for many accounts.
- Attendance: "Add time" requests and approvals, pay rules per person, door-tablet method chip; shimmering loading placeholders.

### 14.4 Left out on purpose
- "Save to gallery" of private photos (the safety rules say private photos never go to the gallery).
- The website's print/PDF page of the monthly report and "copy link for the teacher" (web only).

### 14.5 Tests
- `__tests__/perf-report.test.tsx` (12): form rules, draft on Next, sending, photo required, read only after sending, staff correction and review, Submitted reports, spreadsheet safety, accounts in batches, bundled import. Full suite 393 passed; live press pass 10 of 10 (the live check now expects 404 from the older demo server for `attendance/requests` and `me/name-request`).


## 15. Round bottom bar (RN-ROUND-BOTTOM-NAVBAR.md, the web's UPDATE-150)
- The floating pill is replaced by a bar flush with the bottom of the screen in the **accent colour** (solid, no shadow), in both the classic and the beta design. Each place has its **icon (25) over a small label (11)**; the open place is full ink, **bold (800)** and drawn with a thicker line (2.3); the others are the same ink at 62 %. No circle behind the open icon. Ink follows Branding (black on a light accent, white on a dark one), so a new accent in Branding changes the bar without an app update.
- Sizes: bar 70 + the phone's bottom inset; padding 10 top, 6 sides, 6 + inset bottom; each column is a tap area of at least 44.
- The page is a sheet that ends above the bar in **deep rounded corners (52)** with the accent behind it; the offline / "sign in again" notice sits just above the curve.
- Same places as before: 4 or fewer, all, then Settings; more than 4, the first 3, More, Settings; Beta puts Home in the middle; Arabic mirrors the order. Unread chat badge on the Chat tab.
- Hidden on full-screen pages (chat conversation, chat info, new group, add forms, Submitted reports, gallery, sign-in) and while the keyboard is open.
- Not done: colouring Android's own system navigation bar (needs a new native module, so a new APK); on current Android the app already draws behind it, so the accent reaches the bottom edge. No haptics (optional in the spec; also native).
- Checked: screenshots classic and beta (lime, black ink), blue accent (white ink), Arabic labels; 393 unit tests; live press pass 10 of 10.


## 16. UPDATE-149 to 157 (MOBILE-APP-CHANGES-UPDATE-150-TO-157.md)
- **149 Submitted reports:** each row is the teacher's name (wraps, never cut) and a status pill; no "Edit" text or arrow.
- **150 / 157 bottom bar:** icons only (27), bar 59 + the phone's bottom inset; Home in the middle in both designs; red badges (`#EF4444`, white 2 px ring) on their own icon.
- **152 to 155 ACF assistant** (`src/features/acf`): round button on staff screens only when `public/branding → acf.staff` is true; not for family or sponsored-teacher accounts, not on full-screen pages, hidden while typing.
  - Questions `acf/questions?page=&lang=`, answers `acf/answer/{key}?lang=` (numbers, rows, link opened inside the app, follow-up questions). Badge = Home group "today" count.
  - Picture or letters on the accent circle; name and welcome card from `branding.acf.intro` (built-in text when not loaded). "Got it" saves `acf_intro`; "?" shows it again.
  - Drag (under 8 px is a tap), snaps to the nearest side, place kept in `acf_fab_pos`. Past 20 % off screen it tucks to a 5×46 line 7 px from the edge, pulses every 4.2 s; tapping the line shows a ring and opens after 230 ms. Reduce motion turns the movement off.
  - Footer: "ACF · answers come straight from the system". No typing, no outside AI.
- **156 notifications:** opening the list marks everything read (`POST notices/read`), the bell drops to unread chat only, the new-markers fade after 1.6 s. "Mark all as read" and its strings removed.
- **6.2 language:** globe on screens other than the dashboard in both designs; none on the dashboard.
- **157 chat screen:** one background for header, list and type bar (theme tint, or 12 % accent over `#f7f8f4`), doodle pattern at 8.5 % tiled every 240 px, white received bubbles with a hairline shadow, dates on white pills, round arrow to the newest message when more than 320 px up, with a red count of new messages.
- Tests: `__tests__/acf.test.tsx` (16: helpers, panel, button), chat arrow, notifications, menu. Full suite 410 passed. Not checked on a real phone: drag feel, tuck animation, pulse timing.


## 17. Orphans list in the website's design (filters, Bank or Cash)
- Copied from the website's data table (`data-table.js`, `people.js`): the search bar has a **filter-plus** button that opens **Filter by** (the count, **Actions**: Orphans without a number, Dar Al Ber reports, Orphan accounts, then the fields **Status**, **Payment**, **Payment > Bank account** with a small search).
- A field opens a picker with its values as toggles (green line and tick; several can be on); the list changes as you tap. Each field in use shows as a chip **[icon Field | is | value | ⋮]**; ⋮ = Change the value / Remove this filter; **Clear** removes them all. Works offline (runs over the saved list).
- **Sort by** is now one white pill (label left, choice right) that drops a menu of the sorts, the current one ticked. The old Show tabs and the two payment sorts are gone: Payment is a filter, as on the website.
- Rows: round grey avatar with the letter, name, `age · number · guardian`, and the status badge with a coloured dot (green Active, amber Pending, grey Ended). No arrow.
- New shared pieces: `src/ui/filters.ts` (logic), `src/ui/FilterUI.tsx` (pill, chips, sheets), `filterplus` / `dotsv` icons; other lists can adopt them later. Arabic strings from the website.
- Tests: `server-changes` (filter logic) and `screens` (sort menu, sheet, chip, remove, Clear); 412 passed. Not checked on a real phone.

## 18. Push token and retries: the app stays calm (MOBILE-APP-FIX-PUSH-TOKEN-AND-RETRIES)
Cause: `PushSetup` re-sent `POST me/push-token` on every online/offline change and on every start; the "already sent" mark lived in memory only, and 429 answers were not respected.
- **Push** (`src/features/notifications/push.ts`): a saved record `push_registration_v1` = `{token, userId, appVersion, at, blockedUntil}`.
  Sent only when the token, the person or the app version changed, or the last send is older than 24 h. One send at a time, at most 3 per app session.
  429/503 → `blockedUntil` = now + Retry-After (default 3600 s), kept across restarts. 401/422 → not repeated this session. `PUSH_NOT_READY` → silent, not again for a day.
  Triggers: 3 s after sign-in/start, a token change, the app coming to the front (all pass the rules above). No longer on connection changes.
  Sign-out: one `DELETE me/push-token` with the saved token, then the record is cleared.
- **One retry helper** (`src/api/retry.ts`): retry only network/408/425/429/500/502/503/504/520/522/524; wait Retry-After, else 30 s × 2^(n−1) up to 15 min, ±20 % jitter; at most 5 attempts; 401 stops; waits use the wall clock (no burst after resume). `once()` keeps one identical request in flight; the API client uses it for reads.
- **Server busy** (`serverBusy`): set by the API client on 429/5xx (with Retry-After), cleared by the next good answer. While set, polls, the outbox timer, the offline download, the connection probe and refreshes are skipped.
- **Polling**: foreground only. `notices/count` 20 s, `chat/unread` 45 s, `/me` at most every 10 min on foreground, branding every 3 h. Back-online refreshes at most every 5 min.
- **Outbox**: each item has `tries` and `nextAt` (new SQLite column `next_at`). A 429/5xx stops the queue until `nextAt`; after 8 tries the item is failed (Retry / Discard). The Idempotency-Key never changes.
- **Connection probe**: while offline the re-check waits 15 s, 30 s, 60 s … up to 5 min.
- **Messages**: 429/503 → "The system is busy. The app will try again soon." A firewall 403 keeps its message and is not retried.
- Tests: `__tests__/push.test.ts` (spec cases 1–14), `__tests__/retry.test.ts`, outbox wait tests in `engine.test.ts`.
