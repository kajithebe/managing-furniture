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
