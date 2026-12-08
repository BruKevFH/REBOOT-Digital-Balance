# Notification Ninja

**Released and verified live: 3.18.0**. Twelve distinct props and multi-phase signature actions, independent cosmetic squad phases, and a privately provisioned admin test account. [Changes, German](PATCH_3_18.md) · [Evidence](QA_3_18.json) · [Historical 3.17 evidence](QA_3_17.json).

756 repository tests with actual PostgreSQL 17 and SQLite passed without failures or skips, alongside 540 squad cases, 1,008 grounding cases, 64 homepage cases with 428 language flips, 446 menu-switch checks and six actual local guest dojo rounds. All 15 [CI jobs](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/48147658801), [build and asset publication](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/48147658800) and the [public read-only acceptance](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/48147658901) passed. **https://notification-ninja.onrender.com/** serves runtime revision `9d2ca450458f7ccc5e8e3142be0d19848b49afd4`; all 88 public files match the tested build by SHA-256 and 126 public guest states passed.

The production admin account passed server-owned password, role, wallet and inventory verification; its temporary session was revoked, all three bootstrap variables were removed, and the clean API process is live at the same revision. Separate HTTP/browser UI checks used synthetic local accounts in two contexts, including all twelve skins and six supers, an actual server restart and logout. Production admin HTTP/browser UI testing is not claimed.

Physical device/frame-rate measurements, actual youth playtests and new human voice recordings remain outstanding.

Opening the homepage and starting a guest game require no API requests. Account readiness and saved-session restoration happen in the background; sign-in preserves fields and supports cancelling the read-only connection check. The account database and existing guest saves remain intact. Optional migration from old sites requires explicit consent and never transfers session tokens.

The [3.13.2 UI acceptance](PATCH_3_13_2.md) and [24 November production two-account/restart test](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/45445114118) remain separate historical evidence. The new production admin provisioning and subsequent clean API restart are separately documented in [QA_3_18.json](QA_3_18.json); they do not establish a new public two-account/restart acceptance or physical-device performance. Instant search-engine indexing is not claimed.

## Run the complete application locally

Requires Node.js24 and npm; Python3 only for ZIP packaging.

```sh
npm ci
npm run build:ninja
npm run serve:ninja
```

Open **http://127.0.0.1:8083/**. One process serves the frontend and `/api/v3`, and creates the persistent SQLite database at `server/data/ninja.sqlite`. No external credentials or database process are needed. Restarting with the same DATA_DIR preserves accounts and progress.

For static hosting, use `npm run serve` and open port8000. That process provides no account API itself; the website configuration can connect to the public backend. The ZIP includes the complete guest runtime with account connections explicitly disabled; extract all files, then open home.html or serve them over HTTP if the browser restricts local files.

## Play

Guest play needs no name, email or registration. Choose a free short Study, Gaming or Sleep round. Hold the mouse button or swipe with a finger across distractions; leave useful signals untouched. A wrong cut or missed distraction costs a heart. NIM introduces rules in training; only training displays answer hints. Help also includes untimed, unranked button/keyboard practice.

Pause freezes gameplay. Resume or deliberately stop; the result displays actual points, correct decisions and mistakes. Reflection is optional, local and unrewarded. Starting again and taking a break are equally available.

There are **18 main missions**, six per world, with varied goals and short authored durations. Chapter completion unlocks further worlds; old purchased access remains. Eight additional challenges and three Autoplay bosses remain. The collection now has **36 achievements, 18 skills including six Supers, twelve outfits and five cosmetic rarity levels**. Skills are unlocked through **Bazaar → Abilities**, following three branches with six prices each: 35/90/180/240/360/480 coins. Five ranks and daily/weekly tasks remain. Claim rewards explicitly; buying and equipping are separate choices. The first purchased Super becomes the default; later Supers are deliberately selected. Viewing one notification removes it from unread messages without claiming its reward.

**Open Run** is a single mode with three hearts, two throwers, no time limit and gentle continuous acceleration. Purchased skills and Supers are disabled. An early exit is unranked. Completed account runs are replayed on the server before rewards become spendable; new eligible account scores are ranked automatically after validation. The pre-run notice explains this. A user-bound local outbox stores run IDs and retries the protected API request if a connection fails; it never supplies trusted scores or publishes the entire run history.

Settings include language, separate music/effects volume, master mute, calm effects and independent screen shake. Defaults: music40%, effects50%, unmuted, shake enabled; operating-system reduced motion is respected. Browser audio/fullscreen depend on a user gesture and device support.

The intro is an original Canvas/SVG story from the ninja’s perspective: four scenes with a normal running time of 20 seconds, rather than an MP4 asset. Skip, pause and replay are available. Reduced motion uses manual scene advances; eight fixed DE/EN voice clips are delivered with the game. They are synthetic character narration, not a human actor recording. The story is optional in settings; three playable moves introduce first-time players after the time choice. Dojo practice remains separate and unranked.

**Your time in the dojo** retains active-round statistics on this device for each guest/account profile. Separately, the time window chosen at entry counts the visible game, including menus and the intro; hidden tabs do not count. Expiry requires more time or a return to the homepage. The former optional break-reminder controls are removed. Statistics do not change rewards.

## Accounts and data

Optional new accounts require a Ninja name, private email address, confirmed password and privacy consent. Recovery uses a one-time key; email ownership verification and email delivery are not configured. Keep the recovery key; password recovery cannot be inferred from a name. Passwords use salted scrypt hashes. Session and recovery secrets are256bit random, hashed on the server. New v3 account tokens stay in sessionStorage; passwords are never stored in browser storage. A historical v2 device-deletion credential may remain in localStorage so old demo entries can still be removed; it is not a v3 account session.

The server owns wallet, purchases and progress. Transactions and user-scoped idempotency keys prevent duplicate rewards and overspending. A guest can carry safe tutorial/settings information across once; arbitrary local money/XP/unlocks are not imported as verified funds. Existing guest progress remains separately on the original device. Signing out clears the account session; confirmed deletion requires the password and removes related account data.

New account daily/weekly periods use UTC; guest tasks keep their previous local calendar. Reflection answers are not sent to the server. No ads, tracking or medical diagnoses are included.

The new weekly podium runs Monday 00:00 UTC to the following Monday. Runs must finish and be published in the same week; each regular account contributes its best result. After rollover, the server freezes the result and the three distinct winners may explicitly claim 100, 60 or 30 coins once. Admin test accounts are excluded from public rankings and competitive prizes on the server. [Private provisioning and podium rules, German](../server/NINJA_ADMIN_AND_PODIUM.md). Private bootstrap configuration was supplied before the successful service start and then removed. Owner credentials stay outside the repository; interactive production owner login is not part of the public acceptance. Roles, budget and ranking exclusion were verified locally.

The leaderboard accepts server-started, seeded, replay-validated account Open Runs with valid points and an ordinary lost-hearts ending. New eligible regular-account results are published automatically; guests, early exits and admin tests remain unranked. It never trusts a submitted client score. Only the best published run per account appears. Input-log limits bound verification costs; they do not end the playable endless run. Replay validation is not a guarantee against bots.

## Public hosting status

Public v3 accounts use **https://notification-ninja-accounts.onrender.com/api/v3**. The [24 November production acceptance](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/45445114118) verified both accounts and their wallets, inventory and rankings across an actual operator restart, then removed both synthetic accounts and public rows. This was a real-time HTTP/replay check; native automatic browser publication was separately checked locally.

The canonical site is **https://notification-ninja.onrender.com/** as a separate static website, without the former repository path. Accounts still use the existing v3 service and database. GitHub Pages, the previous account-web address and the static website have separate browser storage. An explicit “Bring my guest profile” action opens the new address and requests confirmation before importing the validated guest profile; the original is retained. Account tokens, active runs and device playtime are not transferred. Existing account progress remains on the server and is available after signing in again. This guest transfer does not turn local currency into verified account funds. The previous Render v2 leaderboard remains a separate historical service; its rows were not migrated into verified v3 accounts. [Current migration details, German](PATCH_3_13_3.md) · [Deployment instructions](../server/README_NINJA_APP.md).

## Checks

```sh
npm run test:ninja
npm test
npm run build:ninja
npm run package:ninja
```

Only executed tests are listed as passed in [TEST_REPORT](TEST_REPORT.md). Emulated Chromium touch checks do not replace a physical iPhone/Safari test, teenager usability sessions or frame-rate measurements on a specified real device.
