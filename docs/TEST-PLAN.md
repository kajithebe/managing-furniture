# Test plan – Managing Furniture v1.0

Card: MF-33 · End-to-End Testing, Accessibility & Bug Bash
Tester: Md Allam (with the team on phones)
Where: demo server https://managing-furniture.onrender.com (deploys `dev`)
Build tested: `dev` at commit `7949b6f` (3 Dec 2026). Update this line when re-testing.

## How to use this plan

- Run each test on the devices in its columns. Phone tests: **iPhone** (Safari) and **Android** (Chrome). Moderator and admin tests: **Desktop** (Chrome; Firefox or Safari where noted).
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
| ST-01 | Wrong email domain | Open the app, type an address from another domain, Send code | "Use your @metropolia.fi address" (demo: gmail.com) | | | |
| ST-02 | Login with code | Type the student email, Send code, open the email, type the 6-digit code | Email 1 arrives from "Metropolia Furniture"; app opens **My loans** | | | |
| ST-03 | Wrong code | Type a wrong code | "Wrong code. 3 tries left." The count goes down on each try | | | |
| ST-04 | Five wrong codes | Type a wrong code 5 times, then the right one | Code no longer works: "This code has expired. Send a new code." | | | |
| ST-05 | Expired code | Wait more than 10 min, then type the code | "This code has expired. Send a new code." | | | |
| ST-06 | Resend / use another email | On the code screen, use Resend, then "use another email" | A new code arrives and the old one is refused; back to the email screen | | | |
| ST-07 | Too many codes | Request a code 4 times within 15 min | 4th: "Too many codes requested. Try again in 15 minutes." | | | |
| ST-08 | Scan before login | Logged out, scan an item label with the phone camera | Login opens; after the code, the **item page** of that item opens (not My loans) | | | |
| ST-09 | Profile | Profile → change name → Save; Log out | New name shown in the app; Log out goes to the login screen | | | |

### 1.2 Item page and borrowing (S3, S4, S5, S6)

| ID | Test | Steps | Expected | iPhone | Android | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| ST-10 | Item page | Scan a chair label | Code, category, brand, colour, wheels, home room, now in, approval rule; **no photo** | | | |
| ST-11 | Needs repair item | Scan the Needs repair chair | Warning shown; Borrow still possible | | | |
| ST-12 | Broken item | Scan the Broken chair | "This item can't be borrowed right now (Broken)"; no Borrow | | | |
| ST-13 | Add items to the request | Borrow → + Add item → scan 2 more chairs and the table | Chairs tagged *auto-approved*, table *needs approval* | | | |
| ST-14 | Type the code instead | + Add item → Type the code instead → `MP-99999` | "We couldn't find item MP-99999. Check the code on the sticker." | | | |
| ST-15 | Until-time limit | Open the until-time list | Only future times up to the longest loan time (4 h); "Longest allowed" shown | | | |
| ST-16 | Send a request | Room D751, until-time, reason → Send | **Request sent** (S6): "3 approved", "1 waiting"; chairs now in D751 | | | |
| ST-17 | Item borrowed meanwhile | Two phones add the same chair; phone A sends, then phone B sends | Phone B: "One item was borrowed by someone else meanwhile: MP-…", request not sent | | | |
| ST-18 | Camera denied | Deny camera access in the browser, open + Add item | Clear message; "Type the code instead" still works | | | |

### 1.3 My loans (S7)

| ID | Test | Steps | Expected | iPhone | Android | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| ST-19 | Empty state | Log in as a student with no loans | Empty state + **Scan an item** button | | | |
| ST-20 | Open and closed loans | After ST-16 | Open loans first (per item: status, due time, home room), then the last 5 closed | | | |
| ST-21 | Scan an item button | Tap **Scan an item** | In-app scanner opens; scanning a label opens its item page | | | |
| ST-22 | Return items button | Look at the loan cards | **Return items** on a loan with Approved or Not yet returned items; not on a loan with only waiting items | | | |
| ST-23 | Decision email | Moderator approves / declines the table (see moderator tests) | Email 2 arrives; My loans shows the new status; a decline leaves the chairs approved | | | |

### 1.4 Returning (S8, S9, S10, S12)

| ID | Test | Steps | Expected | iPhone | Android | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| ST-24 | Room must be scanned | My loans → Return items | Step 1 is the room scanner; **no** "Type the room instead" link and no Room field | | | |
| ST-25 | Camera denied on step 1 | Deny the camera, open Return items | "! Allow camera access in your browser to scan the room's QR sticker." and no Room field | | | |
| ST-26 | Item label instead of door label | Step 1: scan a chair label | "This QR code isn't a room label." | | | |
| ST-27 | Wrong room | Step 1: scan the D751 door label | "This is D751. These items belong in D569." | | | |
| ST-28 | Right room, scan items | Scan the D569 door label, then 2 chairs | "In room D569 ✓"; each chair ticked "Returned ✓" (grey badge); "2 of 4 scanned" | | | |
| ST-29 | Item not in this loan | On step 2, scan a chair that is not in the loan | "MP-… is not part of this loan" | | | |
| ST-30 | Item with another home room | Borrow the D501 chair with D569 chairs; return in D569 and scan it | "MP-… belongs in D501, not D569" | | | |
| ST-31 | Type the code on step 2 | Type the code instead → a chair of the loan | Ticked, same as a scan | | | |
| ST-32 | Partial return | Finish with one chair still out | S10 partly returned; the loan stays open on My loans | | | |
| ST-33 | Full return | Return the last items | S10: all items are back, "Thank you!"; loan moves to closed | | | |
| ST-34 | Finish with nothing scanned | Return items → scan room → Finish anyway with 0 items | Back to My loans, nothing changed | | | |
| ST-35 | Room page with a matching loan | Phone camera (not the app) → scan the D569 door label while a D569 item is out | Title "Room D569 · Karaportti · Building D", "You have items to return to D569." + **Return items to this room**; the button skips step 1 | | | |
| ST-36 | Room page without a loan | Scan the D751 door label with nothing to return there | "To borrow, scan the sticker on the furniture itself."; no button | | | |
| ST-37 | Unknown room link | Open `/r/abc123` | "Room not found." | | | |