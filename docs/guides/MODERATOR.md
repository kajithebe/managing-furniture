# Moderator guide

This guide is for moderators. Admins can do everything here too; their extra pages are in the
[Admin guide](ADMIN.md). How to log in is explained in the [guides index](README.md#logging-in).

The moderator pages are made for a computer screen. After you log in you land on the **Dashboard**.
The side menu has **Dashboard**, **Requests**, **Not yet returned**, **Items** and **Reports**
(admins also see **Settings** and **Users**). **Profile** and **Log out** are at the bottom.
The numbers next to **Requests** and **Not yet returned** show how many items are waiting or late.

On your phone you can still scan stickers and borrow like a student; the [Student guide](STUDENT.md) explains how.

## Dashboard

The dashboard shows the whole situation on one page:

- **Number tiles**: **Waiting for approval**, **Not yet returned**, **On loan now** and **Total items**.
  Click a tile to open the matching list.
- **Waiting for approval**: the oldest requests that wait for a decision. **See all requests →** opens Requests.
- **Not yet returned**: the items that are late the longest. **See all →** opens the full list.
- **Due back today**: items that should be back today. Click an item to open its loan.
- **Items by status**: per category, how many items are Available, On loan, Needs repair, Broken, In repair and Disposed.
- **Recent activity**: the last things that happened, such as borrowed, returned or status changed.

The dashboard does not update by itself. It shows the time it was loaded, for example "Updated 10:15";
click **Refresh** to load it again.

## Approving requests

Chairs and stools are approved automatically. Other items wait for a moderator.

1. Open **Requests**. The **Waiting** tab shows one card per request with the borrower, the reason,
   and a row for each waiting item: category, from → to room, until-time and how long it has waited.
2. Click **Approve** on an item. The borrower may take it at once.
3. Or click **Decline**. You can write a **Note to the borrower** (optional), then click **Decline** in the pop-up.

The borrower gets an email for each decision. Declining one item never cancels the other items in the request.
Items in the request that are already approved are shown under the card for information.

The **Decided today** tab lists the items decided today, with the decision and who decided.

## Not yet returned

An item becomes **Not yet returned** when its until-time has passed. The borrower gets an email at once,
and again every 24 hours while the item is out (an admin can turn the repeat off in Settings).

Open **Not yet returned** to see each late item: borrower, due time, how late it is, the last known room,
the home room and when the borrower was last contacted. Filter by **Category** or **Room**, and click a
column header to sort.

For each item:

- **Email borrower**: shows the email before it is sent (to, subject and message). Click **Send email**.
  "Last contacted" is saved only when the email was sent.
- **Mark returned**: use this when you put the item back yourself, or the borrower could not scan it.
  The item goes back to its home room. Add a **Note** if useful, then click **Mark returned**.

A CSV of this list is in **Reports**, on the **Not yet returned** tab.

## One loan in detail

Click an item under **Due back today** on the dashboard, or **Open loan detail →** on an item page, to see the
whole loan: borrower, reason, from → to, created, until, and each item with its status. The row actions are the same
as above: **Approve** / **Decline** for waiting items, **Mark returned** for items still out,
and **Email borrower** for late items.

## Items

### Finding items

Open **Items**. The list shows asset code, category, brand, colour, wheels, home room, the room the item is in
now (**Now in**) and its status.

- **Search by code, name or brand**, and filter by **Category**, **Campus**, **Building**, **Room** and **Status**.
- Disposed items are hidden. Tick **Show disposed items** to see them.
- Click an item to open its item page.

### Adding items

1. Click **+ Add item**.
2. Fill in **Category**, **Name / model** (leave empty to use the category name), **Brand**, **Colour**,
   **Has wheels** (then **Number of wheels**), **Home room**, **Current room**, status, **Quantity** and notes.
   - **Quantity** creates that many identical items with consecutive codes (up to 200 at a time).
   - The next asset code is shown before you save. Asset codes never change after an item is created.
   - Missing a category, brand, colour, campus, building or room? Choose **+ Add new …** at the top of the
     dropdown. The new entry is selected automatically and the rest of the form keeps your values.
     A short code is suggested; you can change it.
3. Click **Save item**.

If you click **Cancel** with unsaved changes, the app asks **Leave without saving?**. Click **Stay** to keep editing.

### Importing many items from a CSV file

1. On **Items**, click **Import CSV**.
2. Click **Download template** and fill in one row per kind of item. Names must match the lists in the app.
   Save the file as CSV (UTF-8). A file can have at most 1000 rows and 2000 items.
3. Choose the file and click **Check file**. The app lists the rows that are ready and the rows with errors.
4. Click **Import … rows**. Rows with errors are skipped and listed, so you can fix and import them later.

### The item page

The item page shows the item's details, its history and the actions:

- **Edit**: change the details. The asset code and the status cannot be changed here. If you change the
  home room or the current room, the form asks for a **Reason**. Click **Save changes**.
- **Print label**: opens the label page for this item.
- **More actions** (only while the item is not on loan):
  - **Change status**: choose **Available**, **Needs repair**, **Broken**, **In repair** or **Disposed**,
    type a **Reason** and click **Change status**. Needs repair items can still be borrowed (with a warning); Broken, In repair
    and Disposed items cannot. Disposed items are hidden from lists.
  - **Correct location**: the item is somewhere else than the app says. Choose the campus, building and room, type a **Reason** and click **Save location**.
  - **Change home room**: the item now belongs in another room. Same steps as Correct location.
- While the item is on loan, the **Current loan** card shows the borrower and the until-time, with
  **Open loan detail →** and **Mark returned**. Status and location can only be changed after the item is returned.
- **History**: everything that happened to the item: created, borrowed, returned, status changes and location changes.

## Printing labels

Every item needs a QR sticker. The QR code opens the item page.

1. On **Items**, tick the items (or **Select all items on this page**), then click **Print labels**.
   You can print up to 200 labels at a time.
2. The **Print labels** page shows the selected items on A4 sheets. Remove any you don't need.
3. Click **Print** and use your browser's print window.

For one item, use **Print label** on its item page. Room door labels are printed by admins from
**Settings › Locations** (see the [Admin guide](ADMIN.md)).

## Reports

Open **Reports**. Each tab has filters and a **Download CSV** button. The CSV opens in Excel.

- **Inventory**: all items, filtered by campus, building, room, category and status.
- **Not yet returned**: the late items, as on the Not yet returned page.
- **Loans**: loans in a date range (**From**, **To**), filtered by **Category**, **Room** and **Status**.
  The boxes at the top show the number of **Loans**, **Items moved**, the share **Returned on time**,
  the **Most borrowed** category and the **Busiest room**.
- **Item history**: what happened to one item (**Search by asset code**) or to all items in a date range.

Some reports contain borrowers' names and emails, so share the CSV files only with people who need them.
