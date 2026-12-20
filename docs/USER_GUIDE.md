# PlayBook - User Guide

## Players

### Create an account and sign in
1. Press **Login / Sign up** in the top bar.
2. **Create account:** enter your name, email and a password of at least 6 characters, then confirm the password.
3. **Login:** enter your email and password. Wrong details show "Wrong email or password."
4. **Logout** is in the top bar once you are signed in.

### Find a venue
1. **Home:** use *Quick search* (sport, city, maximum price, date) or press a sport chip.
2. **Venues page:** type part of a name, filter by sport or city, and sort by rating, price or name. **Reset** clears everything.
3. Each card shows the sport, rating, city, capacity and price per hour. Press **Book now**.

### Book a time slot
1. Pick a **date** (today or later).
2. Choose a **time slot**. Grey slots are already booked or have already started.
3. Optionally add a note (up to 140 characters).
4. Check the **Booking summary** and press **Confirm booking**. If you are not signed in you are sent to the login page and brought back afterwards.
5. If someone booked the same slot a moment earlier you will see "Sorry, this slot was just booked." Choose another slot.

### My bookings
- **My Bookings** lists your reservations (newest first). Use the filter chips to show *All*, *Confirmed* or *Cancelled*.
- Press **Cancel** on a confirmed booking to free the slot.

## Administrators
Sign in with an admin account. The **Admin** link appears in the top bar.

### Dashboard cards
Venues, Bookings, Confirmed bookings and Revenue (sum of confirmed bookings).

### Manage venues
| Action | How |
|---|---|
| Add | Fill the form (name 3-40 characters, sport, city, price as a whole number above 0, optional description up to 300 characters) and press **Save venue**. |
| Edit | Press **Edit** on a row, change the fields, press **Save venue** (or **Cancel edit**). |
| Delete | Press **Delete** and confirm. The venue **and all its bookings** are removed. |

### Manage bookings
The **All bookings** table shows player, venue, date, time and status.
- **Cancel** frees the slot and keeps the record.
- **Delete** removes the record permanently.

### Common messages
| Message | Meaning |
|---|---|
| Please sign in to continue. | Your session ended. Sign in again. |
| Admin access only. | The account is not an admin. |
| Cannot reach the server. Is the backend running? | Start the backend (`npm run dev`). |
| Sorry, this slot was just booked. | Another player took it first. |
