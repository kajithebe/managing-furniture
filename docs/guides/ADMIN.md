# Admin guide

Admins can do everything a moderator can (see the [Moderator guide](MODERATOR.md)). They also have two
extra pages in the side menu: **Settings** and **Users**.

The first admin is set when the app is installed (see [docs/INSTALL.md](../INSTALL.md)). That admin can
then give other people the Moderator or Admin role.

## Settings

**Settings** has four tabs: **Loan rules**, **Categories**, **Locations** and **Asset codes**.
On each tab, click **Save changes** when you are done. "Last changed by …" shows who changed the tab last and when.

### Loan rules

- **Longest loan time**: the latest until-time a borrower can choose (1, 2, 3, 4, 6, 8 or 24 hours; 4 hours by default).
- **Reminder before due time**: when the reminder email is sent (15, 30 or 60 minutes before).
- **Repeat the 'not yet returned' email every 24 hours**: on by default.
- **Send a copy of 'not yet returned' emails to moderators**: off by default.

### Categories, brands and colours

- **Categories**: **+ Add category**, **Edit** (name and short code) and **Archive**.
  The **Auto-approve** switch decides whether items of that category are approved at once
  (Chair and Stool by default) or wait for a moderator. **Items using it** shows how many items have the category.
  A category can be archived only when no items use it. Tick **Show archived** to see archived ones.
- **Brands** and **Colours** (lower on the same tab): **+ Add brand** / **+ Add colour**, **Edit** and **Archive**.

Short codes are used in asset codes (for example `CHR` for Chair). A short code is suggested; you can change it.

### Locations

Locations are campuses, buildings and rooms. Choose a campus to see its buildings, and a building to see its rooms.

- **+ Add campus**, **+ Add building**, **+ Add room**: each opens a pop-up. Campuses have a name and a short code.
- Rename or archive campuses, buildings and rooms. Archived entries can be restored.
- **Bulk add rooms**: type the room names, one per line or separated by commas (for example `D501, D502, D503`),
  and click **Add rooms**.
- **Room door labels**: tick the rooms and click **Print door labels** (up to 200 at a time). Put each
  label next to the room's door: students scan it to return furniture.

### Asset codes

Every item gets an asset code, for example `MP-00001`. Here you choose the format of the codes for **new** items.
**Existing asset codes never change.**

1. Under **Customize code format**, add the parts you want: **Fixed text**, **Campus code**, **Category code**,
   **Brand code**, **Colour code** and **Year added**. The **Running number** is always part of the code.
2. Put the parts in order by dragging them, or with the ← → buttons. Remove a part with ×.
3. Choose the **Separator** (`-`, `/` or none) and the **Number length** (4, 5 or 6 digits).
4. The **Live preview** shows the new code, for example `KAR-CHR-00001`, and examples from real items.
   - Fixed text: 1–10 characters (A–Z, 0–9 and `/ . _ -`), starting with a letter or digit.
   - Over 20 characters you get a warning. Codes can be at most 30 characters.
5. Click **Save format** and confirm in the **Save new code format?** pop-up.

**Reset to default** brings back `MP-00001`.

## Users

Users are never deleted. A user who should no longer have access is deactivated.

**Users** lists everyone with name, email, role, status, last login and open loans. Search by **Name or email**
and filter by **Role** and **Status**.

There are three roles:

- **User**: borrows and returns furniture and sees their own loans. Everyone who logs in for the first time is a User.
- **Moderator**: also approves requests, follows up late items, manages items, labels and reports,
  and adds categories, brands, colours and locations.
- **Admin**: also changes settings and manages users.

Actions:

- **+ Add user**: add someone before their first login, with their **@metropolia.fi** email, **Name** and **Role**.
- **Change role**: choose the new role and confirm.
- **Deactivate**: the person can no longer log in. Their history is kept. **Reactivate** gives access back.
- **View history**: what the person has done.

Safety rules:

- You cannot change your own role.
- At least one active admin must always remain, so the last admin cannot be deactivated or made a moderator.
