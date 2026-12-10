# The Howler Pack: notes for Claude

The Ortiz family's fitness app: Chris and Kat (parents, "Praetorians"; the internal role id stays `proctor`) and Sedona (13) and River (10) (kids, "Pups"). The family follows the family-app standards skill (`family-app-standards`); read it before changing anything. This file covers what is specific to this repo.

## Deploying = pushing to `main`

GitHub Pages serves `main` at https://ortizzle.github.io/howler-pack/. **Every push to main is live for the whole family.**

- **Chris's standing instruction (Nov 25, 2026): always publish** once a change is finished and every test suite passes. Don't wait for an OK.
  - **Exception:** if his message asks questions, answer them first and publish only after he responds.
  - Still mention alternatives worth considering when reporting what was published.
- Do the work on a branch, test it, then fast-forward `main` to it.
- After a deploy, remind him that Pages takes about a minute. The service worker fetches the page network-first, so closing and reopening the app picks up changes.

## Shape of the code

- **`index.html` is the whole app**: inline CSS and JS, no build step, no framework. Sections are marked with `// ────` banners: helpers, store, dates, sync, data, rules, scoring, race, primus, goals, awards, AI, UI, logging, reader, screens, settings, boot.
- **`sw.js`**:
  - offline shell
  - the share target: Peloton app → Share → Howler Pack, posted to `./share-target` and handed over through the `pack-share` cache
  - Periodic Background Sync checks (cheers, evening nudge)
  - Bump `SHELL` when the cached file list changes.
- **`ortiz-drive.js`** is shared by every Ortiz app. Copy it from another app; don't fork it.
- **DOM:** build with `h()` / `s()`, attach events with `addEventListener`. No `innerHTML` with data, no inline `onclick`, no `alert`/`confirm`/`prompt` (use `openModal` / `confirmModal` / `toast`).
- **Dates:** always `AZ.today()` (America/Phoenix) and the key helpers (`addDays`, `weekKey`, …). Never `toISOString` for dates.
- **Primary target:** Pixel phones in Chrome. Keep 44px tap targets and test at Pixel 7 size (412 px wide).

## Data and privacy rules (don't break these)

- **Sync:**
  - One private Gist file, `howler-pack.json`: `{ records: { id: {...} } }`.
  - Every record has `type` and `updatedAt`. Change records only through `put` / `putMany` / `del`; they stamp `updatedAt` monotonically.
  - Deletes are tombstones. Sync is fetch → merge (newest wins) → write. **If the fetch fails, nothing is written** (retry later rather than overwrite other phones). A `pack_dirty` flag marks unsent changes; the next successful pull sends them.
- **🩺 Sync check** (Chris, Dec 1, 2026: River's phone wasn't syncing or updating): Settings → Family sync → **Check sync & app** (`openSyncCheck`), for everyone including Pups. Plain-language lines: app version (`APP_VERSION`, bump it with notable releases so phones can be compared), online, whose phone, joined or not, last good sync (`pack_last_sync_ok`), last problem (`pack_last_sync_err`), and a live read of the Gist (refused key / not found / unreachable / counts vs this phone). Buttons: **Sync now** and **Refresh the app** (clears `pack-shell-*` caches, updates the service worker, reloads).
- **Weigh-ins never leave the phone** (`pack_weighins` in localStorage):
  - Only the derived Merit `award` records sync, plus a `pct` record when that parent turns sharing on.
  - **Goal weight** (Chris, Nov 26, 2026): set in pounds in Settings → My weight goal and stored only on the phone (`pack_goal_lb`, `goalLb()`).
    - The member record syncs just the % from the season's starting weight (`goalPctFor` / `syncGoalPct`). The % stepper stays as a fallback when no pounds goal is set.
    - The Pack is the one place to set it: Fuel reads `pack_goal_lb` for its protein target and shows its own box as "set in the Howler Pack".
  - Never put pounds in a synced record, a label or an AI prompt about someone else.
- **Kids:** no weight, food or body talk anywhere on a Pup's screen, card or coach prompt. That includes a parent's Pack card viewed by a Pup (the progress block is skipped) and the Codex (Pups see "Growth points" only). `fixes-test` sweeps both.
- **Secrets:** the Gist token (`pack_gist_token`) and Claude key (`pack_anthropic_key`, falling back to Fuel's `fuel_anthropic_key`) live only in localStorage. Never commit a key or token.
- **The join link** (`#join=` + base64 of the gist id and token) carries the token; it is only shared within the family.
- **Fuel** (https://ortizzle.github.io/fuel/, repo `ortizzle/fuel`) reads this app's data read-only through the shared origin's `pack_gist_id` / `pack_gist_token` / `pack_me` keys. Don't rename those keys without updating Fuel. **Fuel also reads `pack_data`** (this app's own copy of the records on the phone) since Dec 7, 2026, so a workout shows in Fuel the moment it's logged here: keep its `{ records }` shape and the workout fields Fuel uses (`member`, `date`, `act`, `min`, `detail`, `title`, `updatedAt`, `deleted`).

## Game rules (where to change them)

- **The points are called Laurels on screen** (Chris, Nov 30, 2026: "similar to the book"; icon 🌿). Code and these notes still say Merit (`score()`, `openMeritBreakdown`, `weekMerit`…); only user-facing text changed. Use "Laurels" as a plural ("Laurels are", "1 Laurel").
- **Rules and Merit values:** `RULES`. **One Merit scale for everyone** (Chris chose this, Nov 25, 2026):
  - Showing up pays the same: Active Day +15, Standard +50, chain, together, cheers, goals, Primus, race.
  - **No cliff at 20 minutes** (Chris, Nov 26, 2026): a day short of an Active Day earns part of the +15, about ¾ point a minute (or by MET-minutes for parents), as "Showing up · N of 20 min". The 20-minute line still decides Active Days for the Standard, Primus and the race.
  - **Stretching never makes an Active Day by itself** (`gentle: true` in `ACTIVITIES`). It earns its effort points, and it tops up real movement up to as many minutes as you actually moved (10 walk + 10 stretch = an Active Day; 30 stretch alone isn't). Meditation still doesn't count at all.
  - Re-ran the Dec–Mar fairness simulation after this change: equal effort still gives equal Merit within ~10%.
  - **Parents' bar is higher: 5 Active Days of 30+ minutes** (Chris, Nov 30, 2026: "5 days and 30 minutes. So 150 for a week", the adult guideline). `RULES.proctor`: `activeMin: 30`, `activeMetMin: 150` (a hard short workout, e.g. 20 min running, still counts), `standardDays: 5`. **Pups: 5 days of 20 minutes** (Chris, Nov 30, 2026: "push everyone to put in more effort"). Same rules every season for consistency; change them only if they prove too easy or someone finds a loophole. Holiday weeks are 3 days for everyone. In the Dec–Mar simulation at the parents' current habits, their Merit fell about 15–20% and the kids took 13 of 17 crowns; Chris expects the parents to do more, so watch December.
  - (Earlier, Nov 26, 2026) **The Standard was 4 Active Days a week for everyone, kids included**. A Dec–Mar simulation showed that with the old 3-day kids' Standard, the kids earned nearly twice the adults' Merit for the same workouts at 3 days a week and took almost every Primus crown. At 4 days for everyone, equal effort gives equal Merit (within ~10%) and the crowns spread out. Don't reintroduce a separate kids' Standard without re-running that comparison.
  - **Holiday weeks** (`HOLIDAYS`, `holidayFor` / `stdDays`): the Standard drops to 3 days for everyone, and missing it doesn't cost a chain link. Dec 21 – Jan 3 is listed; add the girls' spring break when the dates are known. Cards show "of 3 days 🎄" and the Codex lists them.
  - Effort: Praetorians use MET × min ÷ 10; Pups use 1 point per 2 minutes. **Both cap at 60 a day** (raised from 40, Chris, Nov 26, 2026), so a 30-min kid workout ≈ a 30-min adult one at average intensity.
  - **Intensity matters for the adults; volume for the kids** (Chris's goal). Harder efforts should clearly out-earn easier ones (a 60-min run ≈ 59 vs a walk ≈ 26), so don't flatten MET differences for Praetorians. Pups' effort stays minutes-based.
  - **Praetorians' best effort week yet** (+25, `RULES.growth.bestWeek`) rewards beating your own weekly effort (MET × min ÷ 10, uncapped), from your 3rd week on. A harder week counts as a better week.
  - **Pups' growth points** (`RULES.growth`) balance the parents' weight-progress points: best week yet (by minutes), longest outing yet, taekwondo stripe/belt and personal bests. `milestone` records are added via `openMilestone`.
  - Kid bonus points may come later; Chris expects the kids to push harder instead.
  - **Motivation package (Chris, Dec 1, 2026: "What's the best method to keep folks motivated?" → build 1–3):**
    0. **No goal Laurels in The Passage** (Chris, Dec 8, 2026: "I got 150, and it feels too rich and puts me at too far an advantage"). `goalPts(id, scope, day)` is 0 in a `trial` season, so goals there are for pride (rows say "for pride · no Laurels this season"); awards already written (`GOAL_FREE`: `_goal_season_s0_` / `_goal_month_2026-12_`) are ignored by `score()` and tombstoned by the owner's next award sync. January's monthly goals pay +50; season goals from Season 1 still pay +150 unless Chris changes it. The launch-month item below is history.
    1. **🚀 Launch month:** The Passage's goals stay at +150 each (up to 450). The Goals card and the Codex call it the launch month; from January monthly goals pay +50.
    2. **Goal floor:** a goal earns Laurels only if its target is at least 80% of your usual pace (`RULES.goalFloor`, `goalUsual` / `goalFloor` / `goalPays`). Active Days and weight use the suggestion numbers; the rest scale your last 4 weeks (needs 14+ days of history, else no floor). `saveGoals` stores `floor` on each goal and keeps an earlier floor for the same type, so it never moves under you; goals saved without one (before this) still pay. The editor shows "Earns +150 Laurels · N+ counts" or a ⚠️ warning; the goal row says "below your usual pace (N+), so no Laurels". Suggestions are now sized to the goal's window.
    3. **💪 Comeback week** (`RULES.comeback`, +25, cat `bonus`, so not in Primus points or the chain base): meet the Standard the week after missing it (a season's first week looks at the previous season's last week; never Practice Week). It's on the Chronicle as "made a comeback" (`ms_back_…`). Consistent weeks still out-earn alternating ones through the chain.
  - **Keep reminding** (Chris, Dec 1, 2026): `ruleTip` (v2 counters) shows on the next 3 opens after this change, then on the first open of every week, plus once from Thursday if the Standard is still short. It carries a gold spotlight (`tipSpotlight`): comeback week → "You made your comeback" → set your goals → a goal below your pace → your closest goal. `motivate-test` covers all of it.
- **Merit breakdown for anyone** (Chris, Nov 30, 2026: "click on someone's name … see the exact breakdown"): an open Pack card starts with **🧾 See how Kat earned N Merit ›** (`openMeritBreakdown(id, by)`), and every Primus sheet links to it.
  - This week / This month / All year; five category chips (Showing up, Effort, Together & cheers, Progress or Growth, Bonuses) and every ledger line (`meritLedger`, the same entries `score()` totals, so "All year" always equals the card's number).
  - Weight-progress lines become "Progress milestone" under "Personal progress" for Pups, and for parents who don't share their %. Only the owner sees their own trend labels.
- **🧾 Your points, day by day** (Chris, Dec 8, 2026: "the girls wanted to know how they could see their points and what they got credit for"; option F from mockups A–G, "this is the winner"). `openPoints(id, { day })`:
  - **Coins:** the week's total, Active Days (x of 5) and a gold coin per day with its Laurels (green ring = Active Day, later days greyed). Tap a coin; ‹ › steps back through earlier weeks (`ptWeek(id, back)`).
  - **The day card** under it, with an arrow to its coin: a 💡 plain-words line (`ptInsight`: best day, Active Day, minutes short, Standard met, extras), a split bar, and the lines **By kind** (🏃 Moving / 📅 Showing up / ⭐ Extras, with subtotals) or **By workout** (each workout's own total: its effort plus Together when done together; then "For the whole day": the Active Day, chain, cheers and extras, which no single workout earned). The choice is remembered per phone (`pack_pt_view`).
  - **This week, by kind** tiles (Moving, Active Days, Standard & chain, Together, Cheering, Extras), then **This month** / **All year** (the old list, now `openMeritList(id, by)`).
  - Labels are plain words (`ptLabel` / `ptIcon`): "Active Day: you moved 20+ minutes", "Moved together with Chris & Sedona". Pups never see MET; weight lines become "Progress milestone" as before. Effort and Together ledger lines carry the workout id (`w`) so By workout can group them; `ledgerMap` keys ignore it.
  - **Opens from:** `openMeritBreakdown(id)` / `(id, 'week')` (Pack card "🧾 See how … earned … Laurels, day by day ›", the celebration splash, edit points, weekly Primus rows), and **tapping your own Laurels number on your Pack card** (`.card-qstat.pts`, the summary button checks the tap target). `'month'` / `'year'` still open the list.
  - On your own card, when you hold the weekly Primus, "(you)" moves to the line under the name so the crown medal fits (it used to spill over the Laurels number).
- **The Codex** (`openCodex`) shows every rule and number. **It opens with "Two things to know first"** (Chris, Nov 27, 2026): Merit (the whole year, never resets, climbs your rank; "like a piggy bank") and the Primus (since Dec 4, 2026: whoever has the most Laurels right now; "like king of the hill"), in kid words, before any numbers. Keep it first and keep it kid-readable. It's generated from `RULES` / `RANKS`, so it can't drift. Linked from the Pack tab, Settings, and "How points work ›" under The Pack.
- **Activities and MET values:** `ACTIVITIES`.
- **Taekwondo is about 35 minutes of actual training** (`TKD_MIN`), used by the kids' big button, the TKD check-in and sample data.
- **Ranks:** `RANKS`, **one ladder for everyone, built all year** from Dec 1 and never reset (`score().year` = this season plus earlier seasons; Practice Week stands alone).
  - **Names** (Chris, Nov 26, 2026): 🔗 Lowborn → 🐺 Howler → 🗡 Lancer → 🛡 Centurion → ⚔️ Legate → 👑 Gold → ✦ Peerless Scarred. They're book-flavored but explain themselves to non-readers: each has an icon and a one-line `motto` shown in the tour, the Codex and the badge tooltip.
    - They replaced the old color names, which clashed with everyone's chosen Color, and the original Howlers' Latin ranks (Tiro, Decurion…), which meant little to non-readers. Keep `Gold` as a rank name: `goldEarned` looks for it.
  - It's progressively harder, like the original Howlers: 0 / 600 / 2,000 / 4,500 / 8,000 / 12,500 / 18,000. Peerless by year's end takes beating the Standard (~300 Merit a week).
  - Seasons keep things fresh with races, monthly and season goals, and the Hall of Honors (the color at each season's end).
- **The Pack heading** is just "The Pack" with **How points work ›** on the right (Chris, Nov 27, 2026: the two-line explainer under it took too much room). Don't add an intro paragraph back.
- **Pack cards** are sorted by year Merit and show it with the place ("Merit · =1st" on ties), plus progress to the next rank (`nextRankStat`, e.g. "18 to Howler" with a bar in that rank's color). The % to Peerless is inside the expanded card.
- **📜 The Chronicle tab** (Chris, Nov 30, 2026: "the cheer section has every logged exercise… a feed like the old Howlers"). A 5th tab, `renderChronicle`, replaced the Pack tab's "Cheer someone on" list and Cheer Wall.
  - **Posts are derived, never stored** (`chronoPosts`, last 21 days): one post per person per day (`day_<id>_<date>`) listing that day's workouts with a tappable "+N 🌿 ›" breakdown (`dayLaurels`), plus milestone posts (✦ Standard met, 🔥 best week, 🏅 longest outing, stripes/belts, ♛ Primus, rank-ups; never weight). A day made only of workouts done together is **one shared post** (`day_<a+b+c>_<date>`, `members`, `aliases`).
  - **Likes and comments are records**: `like` (`lk_<post>_<from>`, toggled with `del`) and `comment` (`rid('cm')`), both with `to`, `tos` (everyone on the post), `about`, `aboutDate`. Old `cheer` records show as comments on the matching day post (`cheerPost`) or as a small note post.
  - **Post layout** (Chris, Nov 30, 2026: "the read format looks broken"): the day breakdown uses its own full-width rows (`.post-bd-row`, not `.pb-row`, which has a 3-column grid). Other people's emoji-only cheers collapse into one line ("💪 ×18 River · ❤️ ×3 River"); your own stay as rows so you can take them back. Only the latest 3 comments show, with "Show all N comments"; the 💬 count counts real comments only.
  - **Points go to the giver only** (Chris: "Person getting should not get points"): ❤️ +1, 💬 +3 (needs a few real words, `goodComment`), old cheers +2, **10 a day combined** (`RULES.like / comment / praiseDailyMax`). Nothing for praising a post you're on (replies/thanks are free).
  - New likes/comments feed `unseenCheers()` (badge on the Chronicle tab, the big card "Chris commented on your day!", Needs you, Android notifications). Visiting the Chronicle marks them seen and outlines those posts. Filter chips: Everyone or one person. "💬 Cheer Kat" on a Pack card opens her newest post with the comment box open (`cheerOn`); the Cheers tile opens her Chronicle.
- **Cheers** go through `sendCheer` (5 s Undo). Your own cheers can be taken back from the Cheer Wall; the +2 goes with them.
  - **Cheers point at a workout** (Chris, Nov 27, 2026: "clear what is being praised"). A cheer record carries `workout` (the recipient's own copy), `about` (a label like "🚴 Peloton Bike · Ride · 30 min", kept even if the workout is deleted) and `aboutDate`. `cheerFor(c)` renders "for your … (Tue)".
    - The Pack tab feed's emoji buttons cheer that row's workout. Each workout row can be cheered on its own.
    - "Cheer Kat" (`openCheerNote(to, pick)`) asks **What are you cheering?** with their last 3 days of workouts (`recentFor`), the newest picked, plus "🐺 Just cheering Kat on".
    - The cheer card, the cheers lists, the phone notification (`sw.js`) and the Annals entry (`cheersOn(w)`) all show what was cheered. Scoring is unchanged: still +2 per cheer you start.
  - **A ❤️ back points at the cheer it answers** (`replyTo`, `heartBack(cheer)`, `heartFor(cheer)`). The sender gets the big card "Kat sent you a ❤️ back!" with "for your 👏 cheer on Kat's Pickleball", plus a notification. Their cheer shows "❤️ from Kat" in lists. The person who hearted sees "❤️ sent" instead of a second button. A ❤️ back can't itself be ❤️'d back. **One ❤️ back per cheer** (Chris, Nov 27, 2026: he could send several): `heartBack` refuses a second one and swaps the tapped button for "❤️ sent" at once, since open sheets aren't redrawn by `render()`. Older hearts with no `replyTo` count for that person's earlier cheers, and `migrateHearts()` once trims old duplicates to one per person per day on the sender's phone.
  - **Only cheers you start earn the +2** (Chris, Nov 27, 2026). Every **❤️ back** button goes through `heartBack`, which saves a cheer with `reply: true`. It still shows and notifies, but scoring skips it and it doesn't use up the daily cheer limit.
  - **New cheers must be impossible to miss** (Chris, Nov 27, 2026; he got none of his on an iPhone).
    - `unseenCheers()` (since `pack_cheers_seen_at`, last 7 days) feed four places: the top of Needs you ("📣 2 NEW CHEERS!" with ❤️ back), a red count on the Pack tab, the app-icon badge (`navigator.setAppBadge`, while the app is open), and and **a big cheer card** (`cheerToast`: slides down from the top with the emoji, who, their message, ❤️ back and See all; ✕ or 10 s to dismiss; it sits above small toasts) shown once per new cheer, when the app opens or a sync brings one in (`toastNewCheers`). Chris asked for it big, Nov 27, 2026.
    - **The Pack tab opens with a banner** (`packBanner`, same style as Today's; Chris said the top looked empty, Nov 27, 2026).
      - New cheers lead it. That's where the Pack-tab badge points, so visiting marks them seen and the badge disappears right away. They stay listed for that visit.
      - Otherwise it shows the family's week ("N Active Days between you, M of 4 met the Standard, K together") with the count of cheers this week.
      - Below it are three small tiles: active days → Explore (Active Days, everyone), met the Standard → this week's recap, together → Explore (Together, everyone). They replaced the old wrapping "ACTIVE DAYS THIS WK" tiles.
    - The **Cheers** tile on a Pack card opens `openCheersFor(id)`: your cheers (opening them marks them seen), or someone else's plus "📣 Cheer them".
  - **Background notifications only exist on Android Chrome** (Periodic Background Sync in `sw.js`; Chrome picks the cadence). iOS has no periodic sync, and real push would need a small push server, which the app doesn't have. `enableNotifications` says so on iPhone.
- **Practice Week:** `PRACTICE` (Mon Nov 23 – Sun Nov 29, 2026). **The Passage starts Mon Nov 30** (Chris, Nov 30, 2026: "consistency and simplicity"), so every week is a whole Mon–Sun week. User-facing dates come from `SEASONS[0].start` / `PRACTICE`, not hard-coded "Dec 1".
  - It's deliberately not in `SEASONS`. `seasonFor` / `currentSeason` return it for those dates.
  - Points, ranks, Primus and a 15-step warm-up race work, then everything restarts Nov 30 with The Passage.
  - **December and The Passage share one set of goals** (Chris, Dec 1, 2026: "Shouldn't December's goals be the same as the passage?", option 1). While the month sits inside the trial season (`passageMonth`), the Goals tab shows one "December · The Passage" card (Nov 30 – Jan 3, up to 3 goals, `goalMax`, `goalTitle`), paid once at the season rate (+150). `goalsOf(id, 'month')` returns null then, `saveGoals(…, 'month')` saves to the season, and `mergePassageGoals()` (from `render()` and the award sync) folds any old December month goals into The Passage's once and tombstones the month record. Suggestions are sized for 5 weeks. Monthly goals start in January; Jan 1–3 shows January plus the finishing Passage card. `passgoal-test` covers it.
  - (Before that) **December's month goals include Mon Nov 30** (`windowOf` starts Dec 2026 at `SEASONS[0].start`; `goalDay()` never returns a November date), so the first day counts. Every other month is a plain calendar month.
  - `practice()` is true during it. Goals point at December (`goalDay`).
  - Practice Primus crowns don't count in `primusCount`.
  - Practice workouts stay in the Annals.
- **Seasons, races, lore:** `SEASONS`.
  - **Seasons run whole Mon–Sun weeks** (Chris, Nov 28 and 30, 2026). The Passage is Mon Nov 30 – Sun Jan 3. After that, the week holding the 1st of a new quarter starts the new season: Season 1 Jan 4 – Mar 28, Season 2 Mar 29 – Jun 27, Season 3 Jun 28 – Sep 26, Season 4 Sep 27 – Sun Jan 2, 2028 (the New Year week stays with December, like this year). Each season scores its own weeks, so keep boundaries on Mon/Sun; `weeks-test` checks it. The Codex lists the dates from `SEASONS`.
  - **Reporting is by calendar month** (Chris, Nov 28, 2026: "month based regardless of weekly goals"): monthly goals, the explorer's "by month" and any monthly summary use the 1st to the last day of the month, whatever the season weeks do.
  - The chain still restarts each season; Chris hasn't asked to carry it over.
  - Monthly goals can span two seasons (January): `seasonsIn(a, b)` sums across them.
  - Seasons 2–4 have `loreDraft: true`. The family is still shaping that lore, so adding or rewriting stations is welcome.
  - Keep lore kid-friendly, accurate to the books, and short. "Real Mars/Moon fact" stations must be true.
  - Race goals assume about 2.5 Pack Steps a day when everyone meets their Standard. Holiday checkpoints (`by`) sit at or just under that pace.
- **Peloton class types** (Chris, Nov 25, 2026): Tread and Bike carry `types` in `ACTIVITIES` (Tread: Run, Walk, Hike, Bootcamp; Bike: Ride, Low Impact, Bootcamp), stored as `detail.cls`.
  - The type sets the effort baseline when no numbers are entered; speed/incline (Tread) or watts (Bike) still replace it. Walk and Hike use the ACSM walking equation up to 5 mph, Run the running one from 4 mph (`acsmMet(mph, grade, gait)`).
  - Tread speed comes from distance ÷ time when only miles are entered. A Hike with no incline uses whichever is higher, the equation or the class baseline.
  - Bootcamps count as half machine, half floor (MET 5). They ignore kJ, because total output covers only the machine half.
  - The log sheet shows "Class type" chips under "What" (kids too), defaulting to your last type for that machine (`lastCls`). Usuals can carry `cls`.
  - Older Tread entries without a type read it from their speed (`clsOf`). The CSV import sets the type from the discipline and title. Tread/Bike Bootcamp rows keep their old `_bootcamp` id suffix, so re-imports still match.
  - A changed class type on an imported record is an override, with ↺ Peloton.
- **Outdoor distance never drags a walk below its easy level** (Chris, Nov 30, 2026: a 45-min Costco trip logged at 0.62 mi scored 1.6 MET). In `metFor`, a Walk/Dog Walk/Run/Hike pace under 2 mph (stop-and-go; the walking equation only holds from about 2 mph) uses the activity's usual MET for how it felt, and any faster pace is floored at the activity's easy MET (`met[0]`).
- **Adult workout stats:** `STAT_FIELDS` / `STATS_FOR` / `STATS_ALL`.
  - Speed, incline, watts (or kJ → watts) and distance refine MET.
  - Heart rate and device calories are stored and shown but never scored; keep it that way for fairness across bodies.
  - Kids never see the stats section.
- **Activity groups and "With anyone?"** (Chris, Nov 25, 2026): two groups in `ACTIVITIES`.
  - **Peloton** (Tread, Bike, Strength, Yoga, Stretch, Meditation, Bootcamp) is solo: no who question (`isSolo`).
  - **Outside & Classes** (everything else) asks **"With anyone?"**: starts as Just me; tap names to add people, or one-tap **↻ Same as last time** (`lastCrew`, from your last group entry of that activity). Nothing is pre-selected.
  - One entry becomes one `workout` per person, sharing a `group` id. Non-Peloton quick usuals open the sheet instead of logging in one tap.
  - **Already logged?** (Chris, Nov 28, 2026): logging a non-Peloton activity for someone who already has that activity that day asks first ("Same one · log for Sedona only" / "A new one · log it"), so a family walk logged by two parents isn't counted twice. Peloton classes skip the check.
    - **Walk, Dog Walk and Hike count as one outing** for this check (`OUTINGS`, `sameOuting`; Chris, Dec 9, 2026), and times or lengths never matter: same person, same day, same outing.
    - **Same outing · use my N min** (Chris, Dec 9, 2026: Kat timed their walk at 30 min, he logged 28, so she missed her 30-minute Active Day): when your own copy is already there with a different time, this updates your copy (`ownMin`, and `ownMiles` if you entered miles) instead of adding a second one, and still logs anyone new. If your time is more than double the logger's (`groupMin`), a warning line points to A new one, which is then a plain button.
    - **The phone pulls the family's latest first** (`freshen`, up to 4 s; the Log button reads "Checking the pack…"), so a walk logged on the other phone a minute ago is seen. Offline or slow, it checks what the phone has. Not yet built: a Needs-you "logged twice?" merge card for doubles that still slip through.
  - People something was logged for see "📬 Added for you" with **I wasn't there** (removes only their copy). The service worker also notifies them.
  - **Cardio and Mobility** (Chris, Dec 8, 2026: Kat does Peloton mobility and cardio classes; the kids wanted a general cardio option). Both sit in the Peloton group (solo). **Cardio** (`cardio`, 💥, MET 5 / 6.5 / 8: HIIT, dance, boxing, jumping, sprints) is also a Pup big button, and Pups earn **1.5× effort per minute** for it (`kidBoost`, still capped at 60 a day; Active Day minutes unchanged). This is the one exception to "volume for the kids": Chris wanted harder cardio graded higher. **Mobility** (`mobility`, 🌀, MET 2.3–3) is `gentle` like Stretch. The Peloton CSV maps "Cardio" to `cardio` (was Bootcamp) and Stretching titled "mobility" to `mobility`, keeping the old `_bootcamp` / `_stretch` id suffixes so re-imports still match.
  - **Park was folded into Active Play** (Chris's call). `park` stays in `ACTIVITIES` with `hidden: true` so old entries still read; don't show it in pickers.
  - **Meditation** (`mind: true`) earns 1 point per 10 min and is never movement: `moveMin()` returns 0 for it, so it doesn't count toward Active Days, week minutes, minutes goals or growth. **Stretch** is MET 2.3 (2024 Compendium). **Pickleball** is 4.1–6.5.
  - **Weekly classes** (`member.weekly: [{act, days, min}]`, Settings → My weekly class): `classPrompts()` checks in after noon on the day, or for up to two days after. Kat's Sunday pickleball is pre-set at 45 min (`migrateWeekly`; it also fixes the first 90-min preset once). **The check-in learns the real length** (`learnedMin` / `classMin`): once you've logged that activity 3+ times in 60 days, it uses your most common length (rounded to 5 min) instead of the preset, and Settings shows "(your usual)".
  - **Usuals are suggestions, never blind logs** (Chris, Nov 25, 2026): tapping one opens the log sheet pre-filled (`quickUsual` → `openLog({ act, min, cls })`).
  - `topUsuals(id)` ranks your most-logged activity + class type over the last 60 days (2+ times, at your most common length, rounded to 5 min). Usuals saved in Settings fill the spare spots, 6 in all; a saved Tread/Bike usual with no class type gives way once history has that machine.
  - `migrateUsuals()` adds a Walk usual once per parent.
  - **★ Pinned usuals** (`pin: true`, toggled in Settings → My usuals) always come first.
  - **Pups get their own favorites:** their top 3 from history sit above the big buttons in `openPupChooser`.
- **"⏱ Got a few minutes?" calculator** (`openCalc`, Chris, Nov 25, 2026): ranks every activity and class type by the Merit it would earn *today* for the chosen minutes.
  - `previewGain` does a dry run through the real scoring (temporary `__calc` record, never saved), so Active Day, Standard, chain and the 60/day cap are all included.
  - It uses your own pace from your latest entry with speed/incline/watts (`myPace`).
  - Tapping a row opens the log sheet pre-filled.
  - When the 60/day effort cap makes several rows tie, it says so ("N left today") and each capped row shows **maxes out in N min**. Ties sort by that, so the hardest workout comes first.
  - Pups see one line ("any N minutes = +X"; every activity counts the same for them) plus their favorites, with no MET talk.
  - **🔎 Preview is the first mode for parents** (Chris, Dec 7, 2026: "a way to preview a workout I want to do"): pick the activity, class type and minutes (`calc_pv`, remembered per phone), and a card shows exactly what it would do today: Laurels with the same breakdown rows as the celebration splash (`previewBreakdown`: a dry run diffed through `ledgerDiff` / `celebRows`, temporary `__calc` record, never saved), ≈ kcal burned and "+N to eat in Fuel", MET and your pace, then Active Day, Standard, Primus gap, a new rank, and +5 if someone joins. **Log this …** opens the log sheet pre-filled. Pups keep their simple view (One workout / Add up a plan).
  - **🏆 Compare** is the ranked list (the old "One workout"). Each row shows "≈ N kcal" beside its Laurels and **Show all N** opens the rest past the top 10. A Most-calories sort was tried and dropped the same day: the order barely changes.
  - **Calories** are parents only, never Pups. `calcKcal` is gross burn, MET × kg × hours, the formula Fuel uses for an estimated workout, with the row's own MET (your pace included, `calcRec`). Weight (`calcWeightLb`) is your latest private weigh-in, else Fuel's profile weight read from the shared origin (`fuel_settings`); it stays on the phone and is only shown to you. No weight: a hint points to the weigh-in. Plan adds "≈ N kcal burned · +M in Fuel" (`FUEL_EAT_BACK` 0.5, matching Fuel's `EAT_BACK`). Nothing is saved: a logged workout still carries no calories unless you type the device's number.
  - **🧮 Add up a plan** (Chris, Nov 30, 2026: "add up some workouts to see how I might do"): a second mode in the calculator. Stack activities + minutes for today; `planGain(id, items)` dry-runs them together (temporary `__plan<i>` records, never saved) and shows what each line adds, the total Laurels and Primus points, whether today becomes an Active Day, and Standard progress. "Log the first one" opens the log sheet.
- **Where & how far** (Chris, Nov 25, 2026): every log sheet, kids' included, shows a route/place box (`title`) and, for distance activities, miles (`detail.miles`) right after "When". They're visible, never required, and recent places (`recentPlaces`) are one-tap chips so they're nearly always answered. These fields are not in "More stats".
- **The Annals scroll inside the Pack card** (Chris, Dec 3, 2026: long records made the cards huge): the last 30 workouts sit in `.annals-scroll` (max 360 px, fades at the bottom, `overscroll-behavior: contain`), with "Last N workouts · scroll for more" under it when there are more than 4.
- **Editing:** tapping an Annals entry calls `openLog({ edit: record })`, which updates that record in place.
  - **Heart rate and device calories stay on the logger's copy only** (Chris, Dec 8, 2026: Kat's copy of a shared walk showed his heart rate). `logGroup` strips `BODY_STATS` (hr, hrMax, kcal) from everyone else's copy (`bodyless`); `migrateBodyStats()` (once per phone, after a sync) removed them from older group copies where they still matched the logger's exactly. Every Chronicle post row has **✎ Mine** when you have a copy of that workout, which opens your own copy (`openLog({ edit })`) to set your heart rate, calories, felt and notes.
  - **Your own time on a shared workout is yours** (Chris, Dec 9, 2026). The locked sheet has **Your minutes** (and **Your miles** for distance activities) for the copy's owner, kids included; saving sets `ownMin` / `ownMiles`, and the logger's Apply to everyone leaves those alone. More than double the logger's time asks "🐾 A different one?" (Same one · use N min / A different one · log it). The group, `by` and Together points are unchanged.
  - **Only the person who logged a workout (`by`) can change its shared facts** (activity, class type, date, place, dogs; minutes and distance too, except on a copy whose owner set their own) and use Apply to everyone (Chris, Nov 25, 2026). `canChange` / `canApplyAll`.
  - Anyone else opening their copy gets a locked summary ("Logged by Chris…"). They can still set how it felt, heart rate, calories and notes, or tap **I wasn't there** to remove their copy.
  - **Parents keep fix-up rights on the kids' entries.** When a parent fixes a kid's copy of a group someone else logged, the change stays on that copy.
  - For a group activity, **Apply to everyone who joined** (on by default) copies the shared facts to the others: activity, minutes, date, dogs, title, distance, elevation.
  - Heart rate, calories, felt and notes stay personal.
- **Peloton CSV import** (`pelotonRows`):
  - Ids come from the row timestamp (`w_pel_…`).
  - A hand-logged entry on the same day, same activity and about the same length (±25% or 10 min) is **filled in** (`pelotonId` set) instead of duplicated.
  - **Peloton is final by default, with overrides.** Imported records keep `peloton: { min, detail }` (what Peloton said) and `overrides` (fields the person changed; `pelotonDiffs()` recomputes it on save).
    - When a hand-logged entry disagrees, the import preview shows both and defaults to "Use Peloton"; "Keep mine" stores the person's numbers as overrides.
    - Editing a Peloton record marks changed fields "edited" with a per-field ↺ restore and a "Restore all Peloton numbers" button.
    - This matters most for outdoor workouts, whose GPS numbers often need fixing.
  - Re-importing adds nothing and never undoes an override.
- **Photos and pasted text are always checked before saving** (Chris, Dec 3, 2026: two Peloton screenshots each lost half their numbers, and the class showed as his username).
  - `WORKOUT_SCHEMA` makes every stat **required but nullable** (`NUMQ`), so the reader has to look for each tile instead of skipping optional ones; photos read at effort `medium`. The prompt names each Peloton tile, says the big name on a workout page is the username (never the class), and takes minutes from the timeline's last mark.
  - The log sheet starts with **📷 Fill from a photo** / **✨ Paste text** (adults, new entries). A photo fills the sheet in place (`readToPreset`) and a gold box (`.photo-read`, `photoFound`) lists what was found and what wasn't, with More stats open, so anything can be fixed before Log it.
  - **Reading a photo shows a crimson card** (Chris, Dec 7, 2026: "bold in crimson or something clever"): `readingCard` has a thumbnail of the photo with a gold line sweeping over it, "📷 READING YOUR PHOTO", a step that changes every few seconds and the seconds so far. Failures show `readingErr` (a crimson-outlined box). The share target shows the same card in a sheet while it reads.
  - The reader (and the Peloton share target) sends a single workout straight to that sheet; several show a list where ✎ opens each one in the sheet and `onDone` brings back the rest.
  - The Tread keeps elevation, total output and average output now (`STATS_FOR.tread`), so edits no longer drop them. They're stored and shown; Tread effort still comes from speed and incline.
- **Every workout gets a confetti splash** (Chris, Dec 4, 2026: "every effort is a celebration… broken down into the different score types"). After you log for yourself (the log sheet, the weekly-class check-in, the TKD check-in), `celebrateLog` replaces the "+N Laurels" toast with `openCelebration`: the Laurels split into This workout (effort; Pups see "Your minutes", never MET), Active Day or Showing up (an Active Day that replaces earlier showing-up points says "15, minus the 10 you had"), the Standard, Together, Chain bonus, best/longest/comeback. It's measured by diffing your own ledger (`celebSnap` → `ledgerDiff` → `celebRows`), so it always adds up to the real total; rounding leftovers go on the biggest line. Under it: days to the Standard, minutes still needed for today's Active Day, the Primus gap, and "Also logged for …" for group logs. **Big moments** (the Standard, a new rank, taking the Primus, best/longest/comeback) get a gold kicker and twice the confetti. Undo is on the splash. Logging only for someone else keeps the toast. Pups get the orange, Baloo, kid-cheer version.
- **Points that land later get their own splash on the next open** (Chris, Dec 4, 2026: "if they earn it on Sunday and open the app Sunday or Monday… that splash"). `laterSplash` (boot, 1.2 s, before `ruleTip`) lists ledger lines dated before today that aren't per-workout (chain bonus, best week, comeback, goals, quests, race checkpoints; never weigh-ins, which show at the weigh-in) and haven't been shown (`pack_celebrated`). The first run marks everything already there as seen, so history never floods in; lines a log splash already showed are marked too. Skipped in sample mode and automated browsers unless `pack_celebrate_test` is set (`"fresh"` also skips the quiet first run).
- **Edits say what they were worth** (Chris, Dec 3, 2026: "if I edit retroactively… see points earned"). `editPoints` measures the year Laurels and that day's Laurels before and after the save; the toast reads "Saved … · +17 Laurels" with **See points** (`openEditPoints`: the change, the day now vs before with its lines, the year total, **Undo the change**, **All my Laurels ›**). Undo lives in that sheet now.
- **Taekwondo minutes** (Chris, Dec 3, 2026: classes are 35 minutes). With Taekwondo picked, the log sheet's minute chips are 10 / 20 / 35 / 60 / 90 (no 30 or 45 to tap by mistake), and switching to Taekwondo from an untouched 30 or 45 sets 35.
- **Redraws from a field's `change` event go through `redraw()`** (setTimeout 0). `change` fires on blur, and rebuilding the sheet mid-blur throws `removeChild` errors.
- **Two titles: the Primus (this week) and the Arch Primus (this year)** (Chris, Dec 7, 2026: "top point earner be Arch Primus … a weekly Primus … so the kids and Kat can get more involved week to week, like the old Howlers"). The **Primus** is whoever has the most Laurels Mon–Sun, any kind of points (`weekScores` / `weekLeaders` / `isWeekPrimus` / `weekGap`, from `weekMerit`). It's a title only: derived, never stored, no bonus Laurels, ties share it, nothing before `SEASONS[0].start`. Finished weeks post "was the Primus for the week of …" in the Chronicle (`ms_wprimus_<id>_<wk>`; weeks with an old `aw_primus_*` crown skip it). Chris may adjust it later to give the kids a better shot; don't change the rule without asking.
  - **Keep the weekly Primus light** (Chris, Dec 7, 2026: "I don't like the Primus gui changes … only weekly Primus will get a notice in the This week section"). A full weekly leaderboard card was built and rejected. The Primus tab under This week is **this week only** (Chris, Dec 7, 2026, after seeing the Arch list there: "show only the primus for that week … who she's followed by in this week's count, not in the total. Otherwise, it's redundant"): the gold notice (`weekPrimusNotice`: who holds it, their Laurels, your gap, days left, last week's winner; tap → the Primus of the Week badge) and the week's standings under it (`weekPrimusList`, week Laurels, others as −gap, rows open the week breakdown). The year order stays on the Pack cards, the ARCH PRIMUS pill and the banner tile (Arch place); `primusCard` is only used before the season starts. On a Pack card the weekly Primus wears the **crown medal beside their name** (`.card-wbadge`), and the header pills are **♛ ARCH PRIMUS** then the rank, so the title sits left of the rank. The celebration splash, Preview, Plan, recap, Codex, glossary, tour and `ruleTip` name both titles.
- **The Arch Primus is the live year leader** (Chris, Dec 4, 2026, then called just "the Primus": "whoever has the top points or Laurels gets the Primus spot … maintain the top scorer is the Primus, no matter what"). It replaced the old weekly crown.
  - `primusScores()` ranks everyone by `score(id).year` (year Laurels, everything counts); `primusLeaders()` is everyone tied at the top (ties share it, never broken alphabetically); `isPrimus(id)`, `primusPlace`, `primusGap` (the gap to *pass*, so leader +1). The old `wk` arguments are ignored.
  - No more `aw_primus_*` awards: `syncGoalAndPrimusAwards` writes goal awards only. Crowns already awarded (+25 each, Practice Week through Dec 3) stay in everyone's Laurels, in the Chronicle ("won the weekly Primus crown…") and in a **Weekly crowns** card on the Pack tab, shown only if any exist. A phone still on the old version may write one more crown on its next Monday/Tuesday sync.
  - Screens talk in Laurels, never "Primus points" or "this week": the Primus tab (`primusCard`, "most Laurels this year · live", others as −gap, rows open `openMeritBreakdown(year)`), the Pack card block ("♛ The Primus, N Laurels ahead" / "N Laurels to ♛ Primus"), road to Primus (`openPrimusPath`), the banner tile, coach notes, the recap line, the plan calculator, the Codex, the tour, the glossary and `ruleTip`. The Explore and Month-in-review crown counts are gone.
  - The simulation (Dec 4, 2026) showed the year leader holds the title 71–98% of the year, and in a Chris-dominant family it's settled by about Dec 9. Chris accepted that. **Parked for later: a seasonal restart** (everyone back to 0 each season for the Primus only; Laurels and ranks untouched), which in the simulation changed hands 16–24 times a year. Catch-up challenges only helped at ~600 Laurels a month, which inflates totals ~40%.
  - (Before Dec 4, 2026) The Primus was a weekly crown (+25) for the most workout-only "Primus points" Mon–Sun, re-decided on Monday/Tuesday syncs, with shared crowns on ties.
- **Coaches:** `COACHES`. Dancer, Mickey and Matteo come from the original Howlers; **Sevro** (loud, funny, loyal, loves a rivalry; never swears) was added Nov 26, 2026 to fill the "hype and fun" style the girls may want.
  - **Everyone picks their coach by how they like to be encouraged** (`openCoachQuiz`): 4 questions, each answer pointing to one coach's style (`COACH_QUIZ`). The majority wins, ties go to the "after a great workout" answer. The result shows the match first plus all coaches (`COACH_FOCUS`: style, blurb, focus), and any of them can be picked.
  - The quiz is offered on Today until done (`coachPrompt`, `member.coachPicked`) and anytime from Settings → My coach. The model is `claude-opus-5-5` with effort `low`, browser-direct, with server-side fallbacks.
  - **Coaches follow the books as the family reads them.** All four appear in *Red Rising* (book 1). **Ragnar** (calm, wise strength) is saved for year 2, once the story reaches him (Chris, Nov 26, 2026). Don't add characters from later books before then.
  - **After Practice Week the coach lives in the season banner** (`coachBanner`), the place Chris hopes everyone reads daily (Nov 26, 2026).
    - **Split layout (option 1, Chris, Nov 26, 2026):**
      - **The banner keeps the Practice Week banner's look** (Chris preferred it, Nov 26, 2026): the season as the title, the coach's note as the one sentence (its minutes come from `R(id).activeMin`, so parents read 30 and Pups 20) (`coachWord`: one Claude message a day saved in `pack_coach_day` when there's a key, else the built-in `coachLine`), "— Dancer · notes ›" underneath, and the days-left counter on the right (`.cb-classic`). Tapping it opens the notes. Don't turn it back into a busier card.
      - **Three tiles that never move:** days this week (✦ when the Standard is met, 🎄 in holiday weeks), Primus place (♛ when leading), and **a goal** (Chris, Nov 26, 2026; it replaced "Merit to next rank").
        - The goal tile (`goalTile` / `bannerGoal`) shows the goal you 📌 pinned on the Goals tab (`pack_banner_goal`, per phone), else your first unfinished monthly goal, else a season goal, e.g. "3/8 🐕 dog walks".
        - With no goals it shows "🎯 Set a goal".
      - **The tiles are small shortcut buttons** (44px, `jumpTo`). Days opens My week on Progress (`.my-week`), Primus opens the Primus tab under This week, and the goal tile opens that goal on the Goals tab (`.goal-<scope>-<type>`). The target flashes gold.
    - Tapping the banner opens `openCoachNotes`: the note, every insight (`bannerInsights`: holiday week, Standard, challenge, family quest, next rank, Primus race, chain, race checkpoint) and, with a key, "Ask for a fresh note".
    - The separate coach card shows only before Dec 1. Kids' banner content follows the no-weight/food/body rule.

## Badges (Chris, Dec 7, 2026: "a badge for the weekly [Primus] … other achievement badges … custom and nicely designed for this app")

- **Medals drawn in SVG** (`badgeMedal(b, tier, size)`): a laurel wreath and rim in Bronze, Silver or Gold (`BADGE_TIERS`), a deep field in the badge's own colour, a cream emblem from `GLYPHS` (crown, flag, chain, paw, footprints, three figures, a wolf howling at a crescent moon for Voice of the Pack (Chris asked for it, Dec 7, 2026), rising arrow, hourglass, bone, belt, ball, wheel), and a ✦ on top for Gold. Locked badges are greyed. Each SVG gets its own gradient id (`medalN`). Don't swap the emblems for emoji.
- **`BADGES`** (Bronze / Silver / Gold; raised Dec 7, 2026 when Chris said Gold was "a low bar", so Gold is most of a year): Primus of the Week 1/8/20 weeks won (was 1/4/12 until Dec 10, 2026), Standard Bearer 2/10/30, Iron Chain 2/6/15 in a row (a missed holiday week doesn't break it), Paw Prints 10/60/200 Active Days, Ten Thousand 7/40/120 days of 10K steps (parents), Pack Together 5/30/100, Voice of the Pack 15/100/300 cheers/likes/comments sent, Rise Again 1/3/8 comebacks, Long Haul 2/10/40 workouts of 60+ min, Best Friend 5/40/120 dog walks, plus Black Belt Bound 8/30/80 and Out to Play 5/20/60 for Pups and Saddle Up 10/60/200 for parents (`only`; shown to anyone once they have one). `one` is the singular unit (`unitOf`).
- **Derived, never stored, and worth no Laurels** (`badgeValues`, memoised). It builds a sorted list of dates per badge, so `at[i]` is the day tier i+1 was reached (the date of the Nth item; Iron Chain: the week the run first got that long). `weeksWonDates` counts finished weeks from The Passage, and an old +25 crown counts for its week.
- **Every tier earned posts in the Chronicle** (Chris, Dec 7, 2026: "so we can praise each other"): `ms_badge_<id>_<key>_<tier>`, dated the day it was reached, with the medal (tap → `openBadge`), and likes and comments like any post. The first release posted the badges already earned since Nov 30 too.
- **Where they show:** the 🏅 Badges case on Progress (`badgeCase`, everyone, replaced the Pups' emoji "My badges"), earned medals in an open Pack card (`badgeStrip`), a sheet per badge (`openBadge`: big medal, the three tiers, how far; the Primus one adds this week's standings in one line), and the celebration splash when a log moves a badge up a tier (`celebSnap.badges` → `newBadges`, kicker "🏅 NEW BADGE", the medal in the splash's circle).
- Nothing in a badge is about weight, food or bodies, so the Pups see all of them.

## 🃏 Cards and the binder (Chris, Dec 10, 2026: "a graphic to share for weekly Primus … so the girls can see when they are having a great week"; designed through mockups v1–v3)

- **Three kinds of card, all derived (`allCards`, memoised), never stored, and worth no Laurels** (Chris asked; a card is a keepsake of something already scored, and points would double-count):
  - **♛ Primus card**: one per finished week since The Passage, for whoever won it (`primusWeeks`; an old +25 crown counts for its week). A tie deals one to each winner and they show **stacked**. Rainbow foil frame, a glittering gold "Primus of the Week" label, the declaration ("… N Laurels clear of the pack"), the week's coins (gold = Active Day, silver = some Laurels, dashed = none, the best day bigger with ✦), Active Days / Minutes / Best day / **Primus ×N** (weeks won up to that week), up to 6 badges held then, and the family's week Laurels. Every number on it is that week's, never the year's.
  - **🏅 Badge card**: one per badge level reached (`b.at`). Frame and label in the level's metal (bronze, silver); **Gold is the super-gold card**.
  - **♛ Arch Primus card** (`archTakes`): checked **Sunday night only** (Chris chose option 4: "it requires everyone to work extra hard on the weekend to claim, or reclaim"). If the sole year leader at the end of a week (`yearAt(id, date)`) is a different person from last Sunday's, they get the card. No card for whoever just starts out holding it; a tie changes nothing. Super gold with an obsidian label; it's meant to be rare. The live Arch Primus title itself still changes any time.
- **Ordinary weeks get no card** (Chris: "Weekly card would only be for Primus. That's the big win"). A "Standard Met" card was tried and dropped: meeting the Standard is the goal, not a win.
- **Primus of the Week badge is 1 / 8 / 20 weeks** (Chris, Dec 10, 2026: was 1 / 4 / 12; Bronze stays at 1 so nobody loses one already earned, Silver and Gold pushed so a badge on top of the cards is still an honour).
- **The card** (`drawCard(c)`) is 360 × 504, trading-card shape, everything under `.hc-*` with its CSS in `CARD_CSS` (injected once as `#card-css`), so the same CSS goes into the shared picture. The foil sweep is an animated `@property --sh`; the glitter twinkles (`.hc-gl`, phase `--ph`, seeded per card id so a card always looks the same). Reduced motion stops both. Names, emoji-free labels and the rank as it stood that day (`rankOf(yearAt(...))`). No weight, food or body words, so the Pups see everything.
- **Share** (`shareCard` → `cardPNG`): the card is drawn to a 1080 × 1512 PNG on the phone (SVG `foreignObject` → canvas), with the latin Google-font files fetched once and folded in as data URLs (`hcFonts`), then the Web Share sheet, or a download where sharing files isn't supported. Only your own cards have Share.
- **The binder** (`openBinder(id, tab)`): **♛ Primus** (every week's Primus card, newest first, with a "?" slot for this week; the binder owner's wins in colour, everyone else's dull grey; Arch cards too), **🏅 Badges** (theirs, then the next level of every badge as a greyed slot with "N to go"), **🐺 The Pack** (everyone's cards; the owner's shine, the rest dull). Tap any card → `openCard` (full size, ‹ › through a tie's stack). Opens from the 🃏 CARDS card on Progress (`cardsEntry`, above Badges), "🃏 Cards ›" on every Pack card's badge strip, and "🃏 See the card ›" on Chronicle posts (weekly Primus, badge levels, and the new "took the Arch Primus" post, `ms_arch_<id>_<wk>`).
- **New cards get a reveal on open** (`maybeCards`, boot at 1.1 s, after What's new): a flip-in, "🃏 A new card!" / "N new cards!", Share and Open my binder. Seen per person per phone (`pack_cards_seen`). The first run marks what's already there (the v2 What's-new cards introduce the binder). Skipped in sample mode and automated browsers unless `pack_cards_test` is set (`"fresh"` also skips the quiet first run).
- **What's new v2** (`newsCards2`, everyone): cards, the binder, the Arch Primus card and the new Primus badge levels; the dot sits on Progress.

## 👟 Steps (Chris, Dec 7, 2026: "10k step idea I like … include that in goals section … 10L … with an extra point for each [1,000] over")

- **Parents only for now** (Chris, Dec 7, 2026: "not sure how kids enter steps"): no steps card, goal type (`who: 'proctor'`), Laurels or badge for Pups, and the Pups' Codex leaves steps out. Steps don't go to Fuel either (Chris: it would mostly double-count exercise).
- **Typed in, on the Goals tab** (`stepsCard`, top of Goals): Today / Yesterday / the day before, a number box, Save or Update, a live "= +12 Laurels" line, and a Mon–Sun strip. A web app can't read Health Connect or Apple Health, so it's the number from the phone's step counter. Toast with Undo.
- **🔔 Needs you asks** (Chris, Dec 7, 2026: "need you for entering steps, but also an option to ignore if … there aren't going to be more than 10,000"): `stepsPrompt`, parents only, from 5pm for today and until noon for yesterday, unless that day has steps or was waved off. It has the number box + Save (`saveSteps`, shared with the Goals card) and **Under 10K · skip**, remembered on this phone (`pack_steps_skip`, kept 14 days). **The Goals card has the same skip** (`skipSteps` / `stepsSkipped`; Chris, Dec 7, 2026, looked for it there at 4:56 pm, before the reminder starts): any time of day, for today, yesterday or the day before while that day has no steps, with "undo"; a skipped day shows "–" in the week strip. The picked day survives the redraw after Save / Skip (`stepsPick`, 5 minutes); before, the card jumped back to Today and a skip for yesterday looked like it hadn't happened. The skip button sits 18 px from the line above and the week strip below (Chris, Dec 8, 2026). Steps aren't required every day: only 10K+ days earn anything. Reading steps from a health-app screenshot was offered and declined (typing is easier).
- **One synced record per person per day**: `steps_<id>_<date>`, `type: 'steps'`, `steps`. Steps aren't private.
- **Scoring** (`RULES.steps`, `stepPts`): 10,000 = +10, +1 per 1,000 more, **capped at +20 a day** (20,000 steps; the cap was my call, ask before changing it). Category `bonus`, ledger line "👟 12,480 steps". It counts toward the weekly Primus like every Laurel, but never adds minutes, effort or Active Days, so a logged walk isn't counted twice. `laterSplash` skips 👟 lines (shown at save).
- **A goal type**: `steps` ("N days of 10,000 steps", `GOAL_SHORT` "10K days"), floors and suggestions work as for the others.
- Sample data seeds steps for the parents.
- **The Codex explains both** (`openCodex`): a 👟 Steps (parents) section, and a 🏅 Badges section listing every badge with its Gold medal, what it takes and the three levels (Pups see only theirs).

## Points reminders (Chris, Nov 30, 2026)

- `ruleTip()` (from `boot`): on each person's next 3 opens, at least 3 hours apart, **a bottom sheet** (not a toast: Chris, Nov 30, 2026, the toast squeezed into a narrow column) titled "How you earn Laurels": three rules (Active Day, the Standard, the Primus: most Laurels this year), "Your week" as a **Mon–Sun calendar** (Chris, Nov 30, 2026: "M, Tu, W… more helpful"): ✓ on Active Days, ½ on days with some minutes, a gold ring on today, later days faded, and "2 of 5 Active Days · 3 to go"; then today's status, and **How points work** / **🧮 Plan today**. Pups get the 20-minute version with no MET talk.
- Long toasts with an action button now use the full width (`.toast { width: max-content }`).
- Counted in `pack_rule_tips`; skipped (not counted) when the cheer card or a modal is showing. Automated browsers skip it unless `pack_tip_test` is set.

## Recovery nudge → Fuel (Chris, Nov 30, 2026)

- **Parents only** (Pups never get food talk). After a parent logs a real workout (20+ min, not stretch or meditation) for themselves, `recoveryNudge` waits for the Undo toast, then shows once a day (`pack_recovery_day`): "💪 Nice hike! A 20–30 g protein snack in the next hour or two helps recovery." with **Ideas in Fuel**, which opens `…/fuel/#protein` (Fuel's protein ideas / recovery protein card). Skipped if the workout was undone.

## Today and Progress layout (Chris, Nov 26, 2026)

- **The floating log button shows on every tab, Today included** (Chris, Dec 4, 2026: logging is what he does most, and the in-page button sat below the Pack cards). `#main` has 96 px of bottom padding so it never covers the last card. The in-page Log a workout button in zone 2 stays.
- **Fuel looks like Fuel** (Chris, Dec 4, 2026): the Progress card (`fuelCard`, `.fuel-card`) and the Settings link (`.fuel-btn`) use Fuel's Harbor navy (`#172236` / `#172a45`), brass `#d2a06f`, bone ink, Manrope and its real app icon (`fuel-icon.png`, copied from the Fuel repo and cached by `sw.js`). Calories fill brass, protein coral, as in Fuel. Parents only, as before.
- **Today has three zones (option A).** Chris also liked B (a Me | Pack switch) and C (choose your own cards) for later.
  1. **The coach banner.**
  2. **The Pack and the log box**: Log a workout, usuals, a two-button tools row (⏱ Got a few minutes? / ✨ Paste or snap). **The parents' weigh-in lives on the Goals tab** (Chris, Dec 1, 2026), a "⚖️ Weigh-in · private · this phone only" card under the banner with "See your trend line ›" (jumps to The Ascent, `.ascent`). Pups never see it on any tab.
  3. **🔔 Needs you** (`needsCard`, a `.zone`, not a `.card`): every prompt in one place, time-sensitive first (added for you, taekwondo, stripes, weekly class, challenge invites, quest ideas, active quests, recap), then setup (Color, coach), then goals. Two show; the rest sit behind "Show N more" (`.needs-more`).
  4. **This week** (`weekTabs`): Primus | Race | Challenges tabs. Inactive panels stay in the DOM but hidden; challenge invites live in Needs you.
  - Cheers moved to the Pack tab. "This week" (`myWeekCard`) and Fuel (parents) moved to Progress.
  - Don't reuse `.more-btn` for anything but the log sheet's "More stats"; tests and the sheet depend on it.
- **Progress starts with 📊 Explore my data** (`exploreCard`), rebuilt Dec 5, 2026 (Chris: "a day, week, month option… instead of creating a report just to show daily data"). One chart, a swipeable row of reports (`EX_METRICS`), and for every report the same controls: **Day / Week / Month** (`S.by`), **Just me / Everyone**, and ‹ › paging (`S.back`).
  - **Periods** (`exPeriods(by, back)`): Day is the 7 days of one Mon–Sun week; Week is 8 weeks; Month is 6 months (via `windowOf`, so December starts Mon Nov 30 and November ends Nov 29, matching Month in review and the goals). The week under way is "This week", others their range ("Nov 23–29"; with more than 4 bars, just the Monday). The period still under way is faded (`.ex-now`); later days are greyed.
  - **One chart, `exChart`.** Just me: one bar per period with its total on top. **Active minutes stack by activity** (`exStack`, colors `DAY_COLORS` by `actSlots`: your 7 most-logged activities ever hold slots 1–7, the rest gray "Other", so a color never changes week to week; validated on `#fbf4e2`, four slots under 3:1, which is why the legend names every color with its total and "Show the numbers" lists the pieces; don't drop either). **Laurels stack by category** (`exCats`, `CAT_COLORS`; Pups see "Growth" for progress). Pieces 15 px+ show their number (`inkOn`). Everyone: a bar per person in their Color, table first (each row's leader bold, a Total row), "Show as a chart" under it.
  - **The tapped bar becomes a card** (`exDetail`, `.ex-day`): a day lists its workouts (color stripe, place, who with, minutes); a week or month lists minutes by activity; Laurels list by category; the other reports list their own `items` (dog walks, together workouts, active days, quests, wins, stripes), up to 8 then "+ N more". With nothing tapped it shows the period under way, else your latest one with something in it.
  - The old **Days of the week** and **Where my points came from** reports are gone: they're Active minutes by Day and Laurels. `exFix` moves saved states and ☆ favorites over (`byday` → minutes/day, `points` → merit, `dw` → `back`). Active Days and Challenges won have no Day option (`noDay`). **⚡ Am I getting faster?** stays a trend line with no period switch (`fastOptions`: mph from speed or miles ÷ time, watts for the Bike; bootcamps skipped; a dashed least-squares trend, plus a plain sentence comparing the first and last up-to-3 workouts).
  - Explore opens on Active minutes by Day unless that phone has a ☆ favorite saved (`pack_explore_fav`). Kids get friendly emoji labels, no Effort report and never weight data.
  - `CAT_COLORS.bonus` is blue (`#2a6fb0`) since Dec 5, 2026: it was a second gold that blurred into Effort in stacked bars.
- **📅 Month in review** (Chris, Nov 30, 2026: "search for July or December"): a Progress card lists every month since December 2026, newest first (`monthsSoFar`). `openMonthReview(ym)` shows a table, one column per person: Active Days, Standards met, minutes, Merit, effort, together, cheers sent, most-done activity (`monthStats`), plus a family line, with ‹ › to step months. Calendar months; December 2026 includes Nov 30. Effort rates stay as they are (Chris, Nov 30, 2026).

## Look: Stone & Paper (Chris, Nov 26, 2026)

- **Parchment cards laid on warm carved stone.** It's one CSS block at the end of `<style>`, chosen from prototypes A–D.
  - Paper cards have a faint fiber texture, a gold inner rule (`outline-offset: -6px`) and hand-cut corners. Headings get a ✦ and a gold rule.
  - Soft carved buttons; a rounded, embossed **Log a workout** (crimson for parents, orange for Pups).
  - Swipe rows (`.ex-metrics`, `.ex-scroll`) fade at the edges.
- **Chris said no rivets, no pennant banners, and a regular button (not a banner shape).** Keep it that way.
- Cards nested in Needs you / This week drop their frame (`.need .card`, `.tab-panel .card`), so there's no double border.
- Textures are inline SVG noise data URIs; no image files.

## Family quests (Chris, Nov 26, 2026)

- **"Something we all do together from time to time."** `quest` records, **designed only by parents in Settings → Family quests** (`openQuestPlanner`; Chris, Nov 26, 2026). Parents can also remove one there; its Merit goes with it. Everyone else sees quests read-only on Today and the Pack tab.
  - **The girls can suggest quests** (`openQuestSuggest`, Pack tab): a `quest` with `status: 'suggested'`, at most 2 waiting per kid.
    - Parents see them on Today (`ideaPrompt`) and in Settings, with **Approve** (`approveIdea`), **Edit** (the planner opens with the idea and saves under the same id) or **Not now** (`status: 'declined'`; the kid sees "maybe another time").
    - `quests()` excludes suggested and declined ones, so only approved quests count or award Merit.
  - **Special outing** (`kind: 'event'`): the listed members do one activity together (a single group entry) by the date. The whole pack earns +50 each; if it ends with only some of them, +15 each for those who came.
  - **Team total** (`kind: 'total'`): the family's minutes reach a target by the date, +30 each for everyone who moved.
  - Values are in `QUEST`.
- `syncQuestAwards()` (run from `renderToday`) writes deterministic `aw_quest_<quest>_<member>` awards and removes stale ones if a workout is deleted.
- Today shows active quests with who's joined and a "Log it together" button that opens the log sheet with the activity, everyone and the place filled in (`openLog` takes `crew` / `title`). The recap and banner mention them, and the Codex lists the values.

## Colors (Chris, Nov 26, 2026)

- **Everyone picks their own Color** from `COLORS` (12 Colors from the books, each with a kid-language meaning). Stored as `member.house`, with `colorPicked`.
  - Picked in the welcome tour, from a Today prompt until chosen (`colorPrompt`), or in Settings → My Color.
  - Brown is left out on purpose.
  - **Pink is #d44a8a and Violet #7b3fb0** (Chris, Dec 1, 2026: the old app's brighter shades; the earlier dark ones read as muddy).
  - **The season banner fades from your Color to gold** (Chris, Dec 1, 2026: "red to gold… River's pink to gold"): `render()` sets `--me` to `houseColor(me())`, and `.season-banner` mixes it in with `color-mix`.
- **Gold can't be picked; it's earned.** Reaching the Gold rank makes you Gold (`goldEarned` / `colorOf` / `colorLabel`), shown as "GOLD · BORN VIOLET", with a gold card. Peerless shows "Peerless Scarred".
  - Chris may adjust when Gold is earned at each quarterly status review.
- **Gold shimmer:** the weekly Primus leader's row and the Primus card shimmer (`.gold-shimmer`, still under reduced motion).

## Weekly recap and challenges

- **Week in review** (`recapCard` / `recapBody`): on Today from Sunday 5pm, and through Monday and Tuesday for the week just ended, until dismissed (`pack_recap_seen`).
  - Shows the Primus line (gold shimmer), each person's days vs Standard, minutes and week Merit (`weekMerit` = `score().byWeek`), challenge results, and workouts done together.
  - **📣 Cheer the pack** cheers everyone who met the Standard (within the daily cheer limit).
  - The Pack tab has "This week so far" / "Last week" buttons.
- **Head-to-head challenges** (`challenge` records: `ch_<week>_<from>_<to>`, `metric` minutes|days|merit, `status` open|on|no).
  - Anyone can challenge anyone for the current Mon–Sun week, once per pair. The other person accepts or picks "Not this week".
  - The Today card shows live standings.
  - **Bragging rights only: no Merit changes hands** (keeps the scoring simulation valid).

## 🆕 What's new, every release (Chris, Dec 8, 2026: "a pop-up card to explain new badges and features for the kids", then "the same for the adults. I like the new dot idea and reuse ideas")

- **`NEWS`** holds one entry per release and audience, newest last: `{ v, who: 'pup' | 'proctor' | 'all', dot, title, go: [tab, selector, button label], cards: fn(id) }`. `newsFor(id)` picks the newest for that person. **Next release: add entries with `v: 2` and a cards function; nothing else changes.** Only the newest unseen release shows, never a backlog.
- `openNews(id)`: swipeable cards in the tour's style (Later / Back / Next, swipe, dots); the last button follows `go`. Seen once per person per phone (`pack_news` → `<id>_<v>`), from `boot` via `maybeNews` (1.0 s, before `laterSplash` and `ruleTip`), once the welcome tour is done and nothing else is open. Replay: the Codex's "🆕 What's new: <title>" button. Skipped in sample mode and automated browsers unless `pack_news_test` is set.
- **The 🆕 dot**: a small gold "NEW" tag on the release's `dot` tab (`newsDot`, `.tab-new`) until that person visits the tab (`pack_news_dot` → `<id>_<v>`). The red Chronicle count wins if both would show.
- **v1 (Dec 8, 2026)**, dot on Progress, last button 🏅 See my badges:
  - Pups (`newsPup1`): Badges (Bronze/Silver/Gold), your badges + the closest next one (`newsMyBadges`), Primus of the Week with a live line (`newsPrimusNow`), cheering badges in the Chronicle. No steps, weight or food words.
  - Parents (`newsAdult1`): Badges, your badges, the two titles (weekly Primus with the live line, Arch Primus), 👟 Steps (scoring, the 5pm reminder, Under 10K · skip, this week's 10K days), and Also new (Preview, photo reading, Fuel's Mon–Sun Insights, the dot).

## Welcome tour

- **`openTour(id, mode)`:** swipeable cards (Back/Next, dots) shown once per person per phone (`pack_tour` → `w_<id>` / `p_<id>`).
  - Pups get 7 kid-language cards: the pack and dogs, minutes → Merit, the 5-day Standard with their own bar, the color ladder, "Yes, you can beat Mom and Dad" (Primus), more ways to earn, and how to log. No weight, food or body words.
  - Praetorians get 3 cards.
- **"The Passage begins"** card shows once for everyone on/after Dec 1. It's appended to the welcome for anyone opening for the first time then.
- **Replay** from the Codex ("▶ Replay the welcome tour").
- **`maybeTour` runs at the end of `render()`.** It skips sample-data mode and automated browsers (`navigator.webdriver`) unless `pack_tour_test` is set, so other tests aren't blocked by the modal.

## Testing

- **Run it locally:** `python3 -m http.server 4410` in this folder.
- **Sample data:** Settings → *Preview with sample data* (or the welcome screen) loads a mid-December family in memory only. It's the quickest way to see every screen.
- **Before any deploy,** run the family-app smoke test (in the skill), using Playwright with a stubbed `api.github.com`:
  - fresh start
  - log, reload, delete, reload (still deleted after sync)
  - two-phone merge through a join link
  - bad token
  - Arizona date after 5pm
  - weigh-in pounds never in the Gist
  - no-key AI paths
  - kid view has no weight words
  - 44px tap targets
  - no JS errors
