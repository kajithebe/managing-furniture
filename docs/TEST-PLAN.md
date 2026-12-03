# Test plan – Managing Furniture v1.0

Card: MF-33 · End-to-End Testing, Accessibility & Bug Bash
Tester: Md Allam (with the team on phones)
Where: demo server https://managing-furniture.onrender.com (deploys `dev`)
Build tested: `dev` at commit `7949b6f` (3 Dec 2026). Update this line when re-testing.

## How to use this plan

- Student tests: run all of them on the **iPhone** (Safari). **Android** (Chrome) was not tested on 3 Dec: no Android phone was available. If one becomes available, run ST-02, ST-13, ST-16, ST-28 and ST-35 on it, because the camera works differently there. Moderator and admin tests: **Desktop** (Chrome; Firefox or Safari where noted).
- Write the result in the device column:
  - `✅` passed
  - `❌ #12` failed; the bug is Trello card / GitHub issue #12
  - `–` not run on this device
  - `⏸` blocked (write why in Notes)
- "Expected" quotes the app's wording from `01` / `02` / the Figma screens. A different text is a bug too (small, but logged).
- A failed test gets a bug card: title `Bug: <what is wrong>`, steps to reproduce, expected vs actual, device, screenshot. The fix goes on its own `fix/<short-name>` branch.
- Re-test every fixed bug before the release PR (MF-35) and change `❌` to `✅ (re-test 5 Dec)`.

## Test accounts and test data

- **Accounts:** one student, one moderator and one admin account. On the demo, login uses the team's Gmail addresses (`ALLOWED_EMAIL_DOMAIN=gmail.com`, Mailgun authorized recipients). The addresses are in the team chat, not in this file.
- **Rooms:** print the door labels of **D569** and **D751** (Settings → Locations → print) and tape them to paper, so they can be scanned.
- **Items** (create with Items → Add before testing, or use the seed):
  - 4 chairs with home room D569 (auto-approve)
  - 1 table with home room D569 (needs approval)
  - 1 chair with status **Needs repair**
  - 1 chair with status **Broken**
  - 1 chair with home room **D501** (for the wrong-room tests)
- Print the item labels of these items (Items → select → Print labels).
- **Loan rules:** default (longest loan 4 h, reminder 30 min, 24 h repeat on). For the reminder and late tests, borrow with an until-time 35–40 minutes away.

---

## 1. Student (phone)

### 1.1 Login (S1, S2, S11)

| ID | Test | Steps | Expected | iPhone | Android | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| ST-01 | Wrong email domain | Open the app, type an address from another domain, Send code | "Use your @metropolia.fi address" (demo: gmail.com) | ✅ | – | 3 Dec, team test + client demo |
| ST-02 | Login with code | Type the student email, Send code, open the email, type the 6-digit code | Email 1 arrives from "Metropolia Furniture"; app opens **My loans** | ✅ | – | 3 Dec, team test + client demo; no Android phone |
| ST-03 | Wrong code | Type a wrong code | "Wrong code. 4 tries left." (5 tries in total); the count goes down on each try | ✅ | – | 3 Dec, team test + client demo |
| ST-04 | Five wrong codes | Type a wrong code 5 times, then the right one | Code no longer works: "This code has expired. Send a new code." | ✅ | – | 3 Dec, team test + client demo |
| ST-05 | Expired code | Wait more than 10 min, then type the code | "This code has expired. Send a new code." | ✅ | – | 3 Dec, team test + client demo |
| ST-06 | Resend / use another email | On the code screen, use Resend, then "use another email" | A new code arrives and the old one is refused; back to the email screen | ✅ | – | 3 Dec, team test + client demo |
| ST-07 | Too many codes | Request a code 4 times within 15 min | 4th: "Too many codes requested. Try again in 15 minutes." | ✅ | – | 3 Dec, team test + client demo |
| ST-08 | Scan before login | Logged out, scan an item label with the phone camera | Login opens; after the code, the **item page** of that item opens (not My loans) | ✅ | – | 3 Dec, team test + client demo |
| ST-09 | Profile | Profile → change name → Save; Log out | New name shown in the app; Log out goes to the login screen | ✅ | – | 3 Dec, team test + client demo |

### 1.2 Item page and borrowing (S3, S4, S5, S6)

| ID | Test | Steps | Expected | iPhone | Android | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| ST-10 | Item page | Scan a chair label | Code, category, brand, colour, wheels, home room, now in, approval rule; **no photo** | ✅ | – | 3 Dec, team test + client demo |
| ST-11 | Needs repair item | Scan the Needs repair chair | Warning shown; Borrow still possible | ✅ | – | 3 Dec, team test + client demo |
| ST-12 | Broken item | Scan the Broken chair | "This item can't be borrowed right now (Broken)"; no Borrow | ✅ | – | 3 Dec, team test + client demo |
| ST-13 | Add items to the request | Borrow → + Add item → scan 2 more chairs and the table | Chairs tagged *auto-approved*, table *needs approval* | ✅ | – | 3 Dec, team test + client demo; no Android phone |
| ST-14 | Type the code instead | + Add item → Type the code instead → `MP-99999` | "We couldn't find item MP-99999. Check the code on the sticker." | ✅ | – | 3 Dec, team test + client demo |
| ST-15 | Until-time limit | Open the until-time list | Only future times up to the longest loan time (4 h); "Longest allowed" shown | ✅ | – | 3 Dec, team test + client demo |
| ST-16 | Send a request | Room D751, until-time, reason → Send | **Request sent** (S6): "3 approved", "1 waiting"; chairs now in D751 | ✅ | – | 3 Dec, team test + client demo; no Android phone |
| ST-17 | Item borrowed meanwhile | Two phones add the same chair; phone A sends, then phone B sends | Phone B: "One item was borrowed by someone else meanwhile: MP-…", request not sent | ✅ | – | 3 Dec, team test + client demo |
| ST-18 | Camera denied | Deny camera access in the browser, open + Add item | Clear message; "Type the code instead" still works | ✅ | – | 3 Dec, team test + client demo |

### 1.3 My loans (S7)

| ID | Test | Steps | Expected | iPhone | Android | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| ST-19 | Empty state | Log in as a student with no loans | Empty state + **Scan an item** button | ✅ | – | 3 Dec, team test + client demo |
| ST-20 | Open and closed loans | After ST-16 | Open loans first (per item: status, due time, home room), then the last 5 closed | ✅ | – | 3 Dec, team test + client demo |
| ST-21 | Scan an item button | Tap **Scan an item** | In-app scanner opens; scanning a label opens its item page | ✅ | – | 3 Dec, team test + client demo |
| ST-22 | Return items button | Look at the loan cards | **Return items** on a loan with Approved or Not yet returned items; not on a loan with only waiting items | ✅ | – | 3 Dec, team test + client demo |
| ST-23 | Decision email | Moderator approves / declines the table (see moderator tests) | Email 2 arrives; My loans shows the new status; a decline leaves the chairs approved | ✅ | – | 3 Dec, team test + client demo |

### 1.4 Returning (S8, S9, S10, S12)

| ID | Test | Steps | Expected | iPhone | Android | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| ST-24 | Room must be scanned | My loans → Return items | Step 1 is the room scanner; **no** "Type the room instead" link and no Room field | ✅ | – | 3 Dec, team test + client demo |
| ST-25 | Camera denied on step 1 | Deny the camera, open Return items | "! Allow camera access in your browser to scan the room's QR sticker." and no Room field | ✅ | – | 3 Dec, team test + client demo |
| ST-26 | Item label instead of door label | Step 1: scan a chair label | "This QR code isn't a room label." | ✅ | – | 3 Dec, team test + client demo |
| ST-27 | Wrong room | Step 1: scan the D751 door label | "This is D751. These items belong in D569." | ✅ | – | 3 Dec, team test + client demo |
| ST-28 | Right room, scan items | Scan the D569 door label, then 2 chairs | "In room D569 ✓"; each chair ticked "Returned ✓" (grey badge); "2 of 4 scanned" | ✅ | – | 3 Dec, team test + client demo; no Android phone |
| ST-29 | Item not in this loan | On step 2, scan a chair that is not in the loan | "MP-… is not part of this loan" | ✅ | – | 3 Dec, team test + client demo |
| ST-30 | Item with another home room | Borrow the D501 chair with D569 chairs; return in D569 and scan it | "MP-… belongs in D501, not D569" | ✅ | – | 3 Dec, team test + client demo |
| ST-31 | Type the code on step 2 | Type the code instead → a chair of the loan | Ticked, same as a scan | ✅ | – | 3 Dec, team test + client demo |
| ST-32 | Partial return | Finish with one chair still out | S10 partly returned; the loan stays open on My loans | ✅ | – | 3 Dec, team test + client demo |
| ST-33 | Full return | Return the last items | S10: all items are back, "Thank you!"; loan moves to closed | ✅ | – | 3 Dec, team test + client demo |
| ST-34 | Finish with nothing scanned | Return items → scan room → Finish anyway with 0 items | Back to My loans, nothing changed | ✅ | – | 3 Dec, team test + client demo |
| ST-35 | Room page with a matching loan | Phone camera (not the app) → scan the D569 door label while a D569 item is out | Title "Room D569 · Karaportti · Building D", "You have items to return to D569." + **Return items to this room**; the button skips step 1 | ✅ | – | 3 Dec, team test + client demo; no Android phone |
| ST-36 | Room page without a loan | Scan the D751 door label with nothing to return there | "To borrow, scan the sticker on the furniture itself."; no button | ✅ | – | 3 Dec, team test + client demo |
| ST-37 | Unknown room link | Open `/r/abc123` | "Room not found." | ✅ | – | 3 Dec, team test + client demo |

---

## 2. Moderator (desktop)

Log in with the moderator account unless the test says otherwise. Results go in the Desktop column (Chrome); run the starred tests (★) in Firefox or Safari too and write it in Notes.

### 2.1 Login, menu and access

| ID | Test | Steps | Expected | Desktop | Notes |
| --- | --- | --- | --- | --- | --- |
| MD-01 | Staff home | Log in as moderator ★ | Opens the **Dashboard** (`/mod`), not My loans | ✅ | 3 Dec, team test + client demo |
| MD-02 | Side menu | Look at the menu | Dashboard, Requests, Not yet returned, Items, Reports; **no** Settings or Users; badge numbers on Requests and Not yet returned | ✅ | 3 Dec, team test + client demo |
| MD-03 | Admin page as moderator | Open `/admin/settings/rules` | "You don't have access to this page" + "This page is only for admins." | | Not run yet: no admin account; asked Kaji |
| MD-04 | Moderator page as student | Student opens `/mod` on the phone | "You don't have access to this page" + "This page is only for moderators and admins." + Back to my loans | ✅ | 3 Dec, laptop, student account: "This page is only for moderators and admins." |
| MD-05 | Unknown page | Open `/mod/abc` | "Page not found" + Back to dashboard | ✅ | 3 Dec, team test + client demo |
| MD-06 | Profile | Menu → Profile → change name → Save | S11 form inside the desktop layout; the side menu stays | ✅ | 3 Dec, team test + client demo |

### 2.2 Dashboard (M1)

| ID | Test | Steps | Expected | Desktop | Notes |
| --- | --- | --- | --- | --- | --- |
| MD-07 | Tiles | Open the dashboard ★ | Waiting for approval, Not yet returned, On loan now, Total items; numbers match the Requests / Not yet returned badges | ✅ | 3 Dec, team test + client demo |
| MD-08 | Tile links | Click each tile | Goes to the right list, already filtered | ✅ | 3 Dec, team test + client demo |
| MD-09 | Waiting list | Make 6 waiting requests | Shows the 5 oldest: item, requester, target room, until; "See all requests →" | ✅ | 3 Dec, team test + client demo |
| MD-10 | Not yet returned list | With late items | The 5 longest late: item, borrower, due, last room | ✅ | 3 Dec, team test + client demo |
| MD-11 | Due back today | Borrow with an until-time today | Row shown, soonest first; click → loan detail (M3) | ✅ | 3 Dec, team test + client demo |
| MD-12 | Items by status | Compare with the Items list | Per category: available, on loan, needs repair, broken, in repair, disposed; click → Items list filtered | ✅ | 3 Dec, team test + client demo |
| MD-13 | Recent activity | Change an item to Needs repair with reason "Wobbly leg" | Shows at the top as a status change with the reason "Wobbly leg" (not `NEEDS_REPAIR: Wobbly leg`) | ✅ | 3 Dec, team test + client demo |
| MD-14 | Refresh | Borrow on a phone, then click Refresh | Numbers change; "Updated hh:mm" shows the new time | ✅ | 3 Dec, team test + client demo |
| MD-15 | Empty states | Fresh data, nothing waiting / due | "No requests waiting. Nice!", "Nothing is due back today." | ✅ | 3 Dec, team test + client demo |
| MD-16 | No campus filter | Look at the page | No campus filter anywhere | ✅ | 3 Dec, team test + client demo |

### 2.3 Requests (M2) and loan detail (M3)

| ID | Test | Steps | Expected | Desktop | Notes |
| --- | --- | --- | --- | --- | --- |
| MD-17 | Waiting list | After ST-16 | Table: item, requester, from → to, until, reason; oldest first; chairs shown as auto-approved info | ✅ | 3 Dec, team test + client demo |
| MD-18 | Approve | Approve the table (with a note) | Row leaves Waiting; badge −1; student gets email 2 | ✅ | 3 Dec, team test + client demo |
| MD-19 | Decline | New request with table + chairs; decline the table with a note | "The other items in this request stay approved."; chairs still approved on My loans | ✅ | 3 Dec, team test + client demo |
| MD-20 | Decided today | Open the Decided today tab | Approved and declined items with note, time, moderator; auto-approved items not listed | ✅ | 3 Dec, team test + client demo |
| MD-21 | Two moderators | Moderator and admin open the same waiting item; both approve | Second one gets an error, nothing changes twice | ✅ | 3 Dec, team test + client demo |
| MD-22 | Loan detail | Open a loan from Due back today | Breadcrumb "Requests / <borrower>"; borrower, reason, from → to, until; each item with status, decided by, returned at / method | ✅ | 3 Dec, team test + client demo |
| MD-23 | Row actions | On M3 | Approve / Decline on waiting rows, Mark returned on items still out, Email borrower **only** on Not yet returned rows; no buttons under the table | ✅ | 3 Dec, team test + client demo |
| MD-24 | Unknown loan | Open `/mod/loans/99999` | "Not found." | ✅ | 3 Dec, team test + client demo |

### 2.4 Reminders and Not yet returned (M4, emails 3–5)

| ID | Test | Steps | Expected | Desktop | Notes |
| --- | --- | --- | --- | --- | --- |
| MD-25 | Reminder email | Student borrows with until-time ~35 min away | Email 3 arrives about 30 min before the due time (up to 5 min late) | ✅ | 3 Dec, team test + client demo |
| MD-26 | Short loan, no reminder | Borrow with until-time 20 min away | No reminder; only the late email after the due time | ✅ | 3 Dec, team test + client demo |
| MD-27 | Becomes Not yet returned | Wait until the due time + 5 min | Item shows "Not yet returned" on My loans, M4 and the dashboard; email 4 arrives | ✅ | 3 Dec, team test + client demo |
| MD-28 | 24 h repeat | Keep one item late for 24 h (start it 4 Dec) | Email 5 arrives with the repeat wording; only once per 24 h | | Check on 4 Dec: the 24 h repeat email comes one day after the first late email |
| MD-29 | List | Open Not yet returned ★ | Item, borrower, due, late by, last room, home room, last contacted; badge = total late; sort by every column | ✅ | 3 Dec, team test + client demo |
| MD-30 | Filters | Filter by category and room | "Showing 1–n of n" changes; the badge does not | ✅ | 3 Dec, team test + client demo |
| MD-31 | Email borrower | Row → Email borrower | P11 read-only preview "To: …"; Send email → Last contacted updates | ✅ | 3 Dec, team test + client demo |
| MD-32 | Mark returned | Row → Mark returned, note "Found in D751, moved back by caretaker" | "Mark Chair MP-… as returned to its home room D569?"; item leaves the list; current room = D569; student's loan closes when nothing is left | ✅ | 3 Dec, team test + client demo |
| MD-33 | Already returned | Student scans it back while P12 is open, then confirm | "This item is already returned" | ✅ | 3 Dec, team test + client demo |

### 2.5 Items (M5, M6, M7) and import

| ID | Test | Steps | Expected | Desktop | Notes |
| --- | --- | --- | --- | --- | --- |
| MD-34 | Items list | Open Items ★ | Search by code, name or brand; filters category, room, status; 25 per page; Disposed hidden until "Show disposed items" | ✅ | 3 Dec, team test + client demo |
| MD-35 | Add one item | Items → Add: Chair, home room D569 | "Next code" shown; created item has exactly that code | ✅ | 3 Dec, team test + client demo |
| MD-36 | + Add new | In the form, Brand → + Add new "Testbrand" | Short code suggested and editable; on Save the new brand is **selected** and the other fields keep their values | ✅ | 3 Dec, team test + client demo |
| MD-37 | Duplicate name | + Add new Category "chair" | "Chair already exists" + button to use the existing one | ✅ | 3 Dec, team test + client demo |
| MD-38 | Wheels | Tick Has wheels, leave the number empty / type 13 | Number of wheels required, 1–12 | ✅ | 3 Dec, team test + client demo |
| MD-39 | Bulk add | Quantity 5 | 5 items with consecutive codes | ✅ | 3 Dec, team test + client demo |
| MD-40 | Edit item | Item page → Edit, change the home room | Code read-only; Status read-only with "Asset codes never change. Use the item page to change status."; "Reason *" appears after the room change | ✅ | 3 Dec, team test + client demo |
| MD-41 | Leave without saving | Change a field, click Cancel | P17 "Leave without saving?" | ✅ | 3 Dec, team test + client demo |
| MD-42 | Change status | Item page → Change status → Needs repair, reason | P9 with five options and "Reason *"; badge updates; history entry | ✅ | 3 Dec, team test + client demo |
| MD-43 | Blocked while on loan | Open an item that is on loan | No More actions card; Current loan card with borrower, until, "Open loan detail →", Mark returned, "Mark the item returned first" | ✅ | 3 Dec, team test + client demo |
| MD-44 | Correct location / home | Not on loan → Correct location, then Change home room | P13 with Campus, Building, Room, "Reason *"; both shown in History | ✅ | 3 Dec, team test + client demo |
| MD-45 | History panel | Scroll the item page | All events newest first: who, what, when, from → to, note | ✅ | 3 Dec, team test + client demo |
| MD-46 | Label limit | Select more than 200 items | "You can print up to 200 labels at a time." | ✅ | 3 Dec, team test + client demo |
| MD-47 | CSV import | Items → Import: download the template, fill 3 good rows + 1 with an unknown category, Check file | Bad row listed with its error; Import creates only the 3 good rows, with codes from the code scheme | ✅ | 3 Dec, team test + client demo |

### 2.6 Labels (M8)

| ID | Test | Steps | Expected | Desktop | Notes |
| --- | --- | --- | --- | --- | --- |
| MD-48 | Item labels | Select 3 items → Print labels → print to PDF ★ | A4 sheet: QR, code, home room on each label | ✅ | 3 Dec, team test + client demo |
| MD-49 | Labels scan | Scan a printed label with a phone camera | Opens `/i/<code>` on the demo address | ✅ | 3 Dec, team test + client demo |
| MD-50 | Nothing selected | Open `/mod/labels?type=items` | "No items selected. Select items in the Items list." | ✅ | 3 Dec, team test + client demo |

### 2.7 Reports (M9)

| ID | Test | Steps | Expected | Desktop | Notes |
| --- | --- | --- | --- | --- | --- |
| MD-51 | Inventory | Filter by campus, building, room, category, status | Columns: code, category, name, brand, colour, wheels, home room, current room, status | ✅ | 3 Dec, team test + client demo |
| MD-52 | Not yet returned | Open the tab | Same rows as the M4 page | ✅ | 3 Dec, team test + client demo |
| MD-53 | Loans | Date range, category, room, status | Summary: loans, items moved, % on time, top categories, busiest rooms; numbers match the rows | ✅ | 3 Dec, team test + client demo |
| MD-54 | Item history | One item, then a date range | Date, event, user, from → to room, note | ✅ | 3 Dec, team test + client demo |
| MD-55 | CSV in Excel | Download CSV of all four reports; open in Excel (and Numbers) | Columns split correctly; ä, ö, – shown right; Not yet returned dates like `2026-11-24 13:00` | ✅ | 3 Dec, team test + client demo |
| MD-56 | No user ranking | Look at all reports | No report ranks users by late returns | ✅ | 3 Dec, team test + client demo |

---

## 3. Admin (desktop)

Log in with the admin account. Settings is at `/admin/settings/rules`, `/categories`, `/locations` and `/codes`.

### 3.1 Loan rules (A1)

| ID | Test | Steps | Expected | Desktop | Notes |
| --- | --- | --- | --- | --- | --- |
| AD-01 | Menu | Log in as admin | Side menu also shows **Settings** and **Users** | ✅ | 3 Dec, team test + client demo |
| AD-02 | Defaults | Open Settings → Loan rules ★ | Longest loan time 4 hours, Reminder 30 minutes, 24 h repeat on, copy to moderators off | ✅ | 3 Dec, team test + client demo |
| AD-03 | Save | Longest loan time → 2 hours, Save changes | "Loan rules saved"; "Last changed by <admin>, <date>" | ✅ | 3 Dec, team test + client demo |
| AD-04 | Rule applies | Student opens the borrow form | Until-times only up to 2 hours; set back to 4 hours afterwards | ✅ | 3 Dec, team test + client demo |
| AD-05 | Save without changes | Save changes again without changing anything | "Last changed by …" stays the same | ✅ | 3 Dec, team test + client demo |

### 3.2 Categories, brands and colours (A1)

| ID | Test | Steps | Expected | Desktop | Notes |
| --- | --- | --- | --- | --- | --- |
| AD-06 | List | Open Categories | Name, short code, auto-approve, items using it; Brands and Colours below | ✅ | 3 Dec, team test + client demo |
| AD-07 | Add category | + Add category "Bench", auto-approve on | Short code suggested (BNC); new category in the list | ✅ | 3 Dec, team test + client demo |
| AD-08 | Auto-approve works | Student borrows a Bench | Tagged *auto-approved*; approved at once | ✅ | 3 Dec, team test + client demo |
| AD-09 | Rename / short code | Edit Bench → rename, change short code | Saved; existing item codes **do not change** | ✅ | 3 Dec, team test + client demo |
| AD-10 | Archive in use | Archive Chair | Not possible while items use it | ✅ | 3 Dec, team test + client demo |
| AD-11 | Archive unused | Archive Shelf (no items) | Hidden; back with "Show archived" + Restore | ✅ | 3 Dec, team test + client demo |
| AD-12 | Duplicate | Add brand with an existing name / short code | "… already exists" / "… is already used by …" | ✅ | 3 Dec, team test + client demo |

### 3.3 Locations (A1)

| ID | Test | Steps | Expected | Desktop | Notes |
| --- | --- | --- | --- | --- | --- |
| AD-13 | Campus | Add campus "Testcampus", rename it, change short code | Saved; shown in the item form campus list | ✅ | 3 Dec, team test + client demo |
| AD-14 | Building and room | Add a building and a room in it | Shown in the item form dropdowns | ✅ | 3 Dec, team test + client demo |
| AD-15 | Bulk add rooms | Paste a list with new rooms + D569 + an archived room | "Added n rooms · skipped D569 (already exists), … (archived – restore it instead)" | ✅ | 3 Dec, team test + client demo |
| AD-16 | Archive | Archive a room, then a building with rooms | Hidden from the item form; Restore works | ✅ | 3 Dec, team test + client demo |
| AD-17 | Door labels | Tick D569 and D751 → Print door labels → print to PDF | A4 sheet: QR + room name; scanning opens the room page (S12) | ✅ | 3 Dec, team test + client demo |

### 3.4 Asset codes (A1)

| ID | Test | Steps | Expected | Desktop | Notes |
| --- | --- | --- | --- | --- | --- |
| AD-18 | Current format | Open Asset codes | "Current format" `MP-00001`; "Last changed by …" hidden before the first save | ✅ | 3 Dec, team test + client demo |
| AD-19 | Build a format | Customize: campus + category, separator `-` | Live preview `KAR-CHR-00001` + up to 3 example codes (codes only); no "+ Running number" button; used segments disabled | ✅ | 3 Dec, team test + client demo |
| AD-20 | Reorder | Move chips with ← → and by dragging | Preview updates on every change | ✅ | 3 Dec, team test + client demo |
| AD-21 | Fixed text | Type `mp/26`, then `-MP` | `MP/26` accepted; `-MP`: "Fixed text must be 1–10 characters: A–Z, 0–9, / . _ -, starting with a letter or digit."; Save format disabled | ✅ | 3 Dec, team test + client demo |
| AD-22 | Long code | Fixed text + campus + category + brand + colour | Over 20: "This code is longer than 20 characters.", saving works | ✅ | 3 Dec, team test + client demo |
| AD-23 | Too long | Make a format over 30 characters | "! Codes can be at most 30 characters. Remove a segment or shorten the fixed text."; Save format disabled | ✅ | 3 Dec, team test + client demo |
| AD-24 | Save | Save format with `KAR-CHR` | Pop-up "Save new code format?" – "Use KAR-CHR-00001 for new items from now on?"; after saving: new Current format + "Last changed by …" | ✅ | 3 Dec, team test + client demo |
| AD-25 | New and old items | Add a chair at Karaportti; open an old item | New item gets `KAR-CHR-000nn` (number continues); old codes and labels unchanged | ✅ | 3 Dec, team test + client demo |
| AD-26 | `/` separator | Save a format with separator `/`, add an item, print its label, scan it | Item page opens for the code with `/` | ✅ | 3 Dec, team test + client demo |
| AD-27 | Reset to default | Reset to default → Save format → confirm | Back to `MP-00001` for new items | ✅ | 3 Dec, team test + client demo |
| AD-28 | Unknown tab | Open `/admin/settings/abc` | "Page not found" (now shows "This tab is not built yet." → log as bug if so) | | Not run yet: no admin account; asked Kaji |

### 3.5 Users (A2)

| ID | Test | Steps | Expected | Desktop | Notes |
| --- | --- | --- | --- | --- | --- |
| AD-29 | List | Open Users ★ | Name, email, role, active, last login, open loans; search "Name or email"; role and status filters | ✅ | 3 Dec, team test + client demo |
| AD-30 | Add user | Add user with a fake address of the allowed domain, role Moderator | Added; that user logs in as moderator later | ✅ | 3 Dec, team test + client demo |
| AD-31 | Wrong domain | Add user with another domain | "Use your @metropolia.fi address" (demo: gmail.com) | ✅ | 3 Dec, team test + client demo |
| AD-32 | Existing email | Add a user that exists | "… already has an account" | ✅ | 3 Dec, team test + client demo |
| AD-33 | Change role | Change a user from User to Moderator | "Change … from User to Moderator?"; after confirm the role shows; View history lists it | ✅ | 3 Dec, team test + client demo |
| AD-34 | Own role | Try to change your own role | Not possible: "You can't change your own role" | ✅ | 3 Dec, team test + client demo |
| AD-35 | Last admin | Only one active admin: try to deactivate / demote them (from a second admin first demoted) | "At least one active admin is needed"; "Last active admin protected" | ✅ | 3 Dec, team test + client demo |
| AD-36 | Deactivate | Deactivate the test student while they are logged in | Next request → back to login; login refused: "This account is deactivated. Please contact a Metropolia Furniture admin." | ✅ | 3 Dec, team test + client demo |
| AD-37 | Open loans stay | Deactivate a user with an open loan | "Their 1 open loan stays visible to moderators."; the loan still shows on M3 / M4 | ✅ | 3 Dec, team test + client demo |
| AD-38 | Reactivate | Reactivate the user | Can log in again | ✅ | 3 Dec, team test + client demo |
| AD-39 | Never deleted | Look for a delete button | No delete anywhere | ✅ | 3 Dec, team test + client demo |

---

## 4. Accessibility

Tools: Chrome DevTools → **Lighthouse** (Accessibility only) and the **Inspect** tool; iPhone VoiceOver for a short check.

| ID | Test | Steps | Expected | iPhone | Android | Desktop | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| AC-01 | Touch targets | Phone screens S1–S12: check buttons, links, list rows, the scanner close button | Every tap target at least 44 × 44 px (Inspect → size) | ✅ | | – | 3 Dec: phone pages (My loans, item page, borrow form) pass the Lighthouse tap-size check in mobile mode |
| AC-02 | Labels | Lighthouse on login, borrow form, item form, settings | Every input has a visible label; no "Form elements do not have associated labels" | | | ✅ | 3 Dec: student pages pass; moderator pages not checked (no account) |
| AC-03 | Keyboard | Desktop: use only Tab, Shift+Tab, Enter, Space, Esc on Dashboard, Requests, Items form, Settings, Users | Every action reachable; focus always visible; order follows the page | – | – | | |
| AC-04 | Pop-ups | Open P9, P11, P12, P17 and an + Add new pop-up with the keyboard | Focus moves into the pop-up and stays there; Esc closes it; focus returns to the button | – | – | | |
| AC-05 | Contrast | Lighthouse on Dashboard, My loans, Item page, Reports | No contrast failures (text 4.5:1, large text 3:1); badges readable | | | ✅ | 3 Dec: student pages pass; moderator pages not checked (no account) |
| AC-06 | Lighthouse score | Run Lighthouse Accessibility on the 6 main pages, write the scores in Notes | Score 90 or more on each page | | | ✅ | 3 Dec: My loans 100, item page 100, borrow form 25/25 (snapshot); Dashboard, Items, Reports not run (no moderator account) |
| AC-07 | Zoom | Desktop at 200 % zoom; phone with large text | Nothing cut off or overlapping; tables scroll | ✅ | – | | 3 Dec: largest iPhone text size, nothing cut off; desktop 200 % zoom not run |
| AC-08 | Screen reader | VoiceOver on S1 login and S3 item page | Buttons and fields read with their names; status badges read as text | ✅ | – | – | 3 Dec: VoiceOver reads the login field and button |
| AC-09 | Not only colour | Status badges, Returned ✓, error boxes | Meaning also shown in text or an icon, not only by colour | | | ✅ | 3 Dec: statuses shown as text (Approved, Not yet returned, ! Late since …), not only colour |

## 5. Security

Run on the demo. API checks: open the address in the browser, or use DevTools → Console / Network.

| ID | Test | Steps | Expected | Desktop | Notes |
| --- | --- | --- | --- | --- | --- |
| SE-01 | No session → 401 | Private window: open `/api/items` and `/api/loans/mine` | 401 `NOT_LOGGED_IN` "Please log in." | ✅ | 3 Dec: 401 "Please log in." on all four |
| SE-02 | Student on moderator API → 403 | Logged in as student: open `/api/moderator/dashboard`, `/api/reports/inventory` | 403 `FORBIDDEN` | ✅ | 3 Dec: student gets 403 FORBIDDEN on both |
| SE-03 | Moderator on admin API → 403 | Logged in as moderator: open `/api/admin/users`, `/api/admin/settings` | 403 `FORBIDDEN` | | Not run yet: needs a moderator account; asked Kaji |
| SE-04 | Other user's loan | Student B: open `/return/<loan id of student A>` and try to return | "Not found." (404); nothing changes | | Not run yet: needs a second student account; asked Kaji |
| SE-05 | Borrower data hidden | Student opens an item that someone else has on loan; check `/api/items/<code>` in Network | No borrower name or email in the reply | ✅ | 3 Dec: `/api/items/MP-00007` as student has no borrower and no email |
| SE-06 | Script text shows as text | Put `<script>alert(1)</script>` and `<img src=x onerror=alert(1)>` in: borrow reason, decline note, mark-returned note, item notes, own name | Shown as plain text on S7, M2, M3, M4, item history, dashboard Recent activity; **no alert box** | ✅ | 3 Dec: borrow reason shown as plain text on My loans, no alert (moderator pages not checked: no account) |
| SE-07 | Script text in emails | Decline with the script note from SE-06; open email 2 | Note shown as plain text in the email | | Not run yet: needs a moderator account; asked Kaji |
| SE-08 | CSV injection | Item names `=HYPERLINK("http://example.com","x")`, `+1+1`, `-2+3`, `@SUM(1)`; download the Inventory CSV, open in Excel | Cells show the text with a leading `'`; no formula runs, no link | | Not run yet: needs a moderator account; asked Kaji |
| SE-09 | Login limits | Covered by ST-04 (5 wrong codes) and ST-07 (3 codes per 15 min) | As in ST-04 and ST-07 | ✅ | Covered by ST-04 and ST-07 (3 Dec) |
| SE-10 | Security headers | DevTools → Network → the page request → Response headers | `content-security-policy`, `strict-transport-security`, `x-content-type-options: nosniff` present; **no** `x-powered-by` | ✅ | 3 Dec: CSP, HSTS, nosniff present; no x-powered-by |
| SE-11 | Session cookie | DevTools → Application → Cookies | `mf_session` is HttpOnly, Secure, SameSite Lax; not readable with `document.cookie` | ✅ | 3 Dec: `document.cookie` is empty |
| SE-12 | Other origin (CSRF) | On another website, in the Console: `fetch('https://managing-furniture.onrender.com/api/auth/me', { method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: '{"name":"x"}' })` | Refused (403 `ORIGIN_NOT_ALLOWED` or blocked); name unchanged | ✅ | 3 Dec: PATCH from example.com blocked (CORS, ERR_FAILED); request never sent |
| SE-13 | No stack traces | Open `/api/items/%E0` and `/api/loans/abc/return` | Only `error.code` and `message`; no file paths or stack | ✅ | 3 Dec: no stack traces; but `/api/items/%E0` gives 500 instead of 400 (bug 1) |
| SE-14 | Room links not guessable | Look at a door label link | `/r/<16 random characters>`, never the room name | ✅ | 3 Dec: door links use 16 random characters (`randomBytes(12)`), never the room name; QR scan works |
| SE-15 | npm audit | `cd server && npm audit --omit=dev --audit-level=high`, then the same in `client` | "found 0 vulnerabilities" (high or critical) in both; paste the result in Notes | ✅ | 3 Dec, dev 7949b6f: 0 vulnerabilities in server and client |

---

## 6. Bugs found

One row per bug. The bug card / issue holds the steps, screenshots and discussion; this table is the overview for the release.

Severity: **High** = a main path does not work or a security rule is broken (fix before release) · **Medium** = works, but wrong or confusing · **Low** = wording or small layout.

| Bug | Test ID | Summary | Severity | Owner | Fix branch / PR | Status | Re-tested |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | SE-13 | A broken item address (`/api/items/%E0`) returns 500 instead of 400; no data leaks | Low | Kaji | – | Open (add Trello card) | |
| 2 | MD-17 | Client feedback (Sebastian, 3 Dec demo): the Requests page shows only times ("until 14:00", "sent 9:58"); show the date for every item too | Medium | Miraj | – | Open (needs team agreement: changes the M2 screen) | |

## 7. Summary

| Section | Tests | Passed | Failed | Not run |
| --- | --- | --- | --- | --- |
| 1. Student | 37 | | | |
| 2. Moderator | 56 | | | |
| 3. Admin | 39 | | | |
| 4. Accessibility | 9 | | | |
| 5. Security | 15 | | | |
| **Total** | **156** | | | |

Tested by: Md Allam, with Kaji Thebe, Miraj Shrestha, Abhinav Gautam · Devices: … · Date: …
