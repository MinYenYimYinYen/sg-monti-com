# Training Kevin on Equipment Maintenance

A script for you to run with Kevin. It takes about 60 to 90 minutes. Do it at the shop PC with real notes if you can. The goal is not for Kevin to memorize screens. It is for him to feel that the system is faster than a notebook, and to tell you where it is not.

## Before the session (you)

- [ ] In Users and Bundles (`/permission/users`), give Kevin the **Maintenance** bundle. Give the techs, and the shop kiosk user, the **Maintenance Reporter** bundle.
- [ ] Log in as Kevin and open the menu. Under **Equipment** he should see **Maintenance Request** and **Maintenance**. If an entry is missing, the bundle is not assigned.
- [ ] Have two or three real problems in mind (a leaking truck, a part he replaced last week). Real ones beat made-up ones.
- [ ] Know the kiosk login of one tech so you can file a note from the shop PC.
- [ ] Have a notepad open for the feedback table at the end.

## The big idea (5 minutes)

Say it plainly:

> The tech writes anything. You, Kevin, do the structure. Every note gets split into **issues**, one per problem. For each issue you say **what it is about** (a truck, or a kind of machine) and **what you did to which part**. When it is fixed, you close it. Later the system can tell you how often you replaced a swivel, or what you did to Truck 8 this year.

Draw it if it helps: **Note** then **Issues** then **Work lines** then **Closed**.

Three words to settle on:
- **Equipment** is one thing you can tell apart, like Truck 8 or Spray Rig 8.
- **Class** is a kind of thing, like Truck or Push Spreader. Use a class when the thing has no number (a push spreader).
- **Part** is a piece of a kind of equipment, like Hose Reel, and inside it Swivel. Parts belong to the class, not to one truck.

## Step 1. A tech files a note (5 minutes)

1. Go to **Equipment > Maintenance Request**.
2. Type a note the way a tech would: `Truck 8 is leaking everywhere`.
3. On the shop PC it also asks for **User name** and **Password**. That is the person filing it, not the shop login. Type a tech's login.
4. Click **Send**.

What to see: the box clears. The note is filed once, so sending twice does nothing extra.

Tell Kevin: techs never see the structure. They only describe the problem. They cannot edit a note after sending it.

## Step 2. The inbox (10 minutes)

1. Go to **Equipment > Maintenance**.
2. Left column: the notes. Across the top: **New**, **Acknowledged**, **In Process**, **All Open**, **Closed**. It opens on **All Open**.
3. Click the note you just filed. The middle column shows it and its issues. The right column is the lists of equipment, classes and parts (later).
4. Click **Acknowledge**. The badge changes from Submitted to Acknowledged. It means "I have seen this".

Explain the filters:
- **New**: nobody has looked yet.
- **Acknowledged**: seen, no issues yet.
- **In Process**: seen, and issues have been added.
- **Closed**: finished.

"In Process" appears by itself once you acknowledge a note and add an issue. You do not set it.

## Step 3. Turn the note into an issue (15 minutes)

1. Click **Add issue**.
2. Click **Equipment or class**. It is a text box. It shows what is chosen and selects it, so typing replaces it.
3. Type `truck 8`. The list narrows. Press **Enter** to pick it. Everything is filtered by typing, so he never needs the mouse.

Now the part that takes practice:

4. Type a unit that does not exist yet, for example `Truck 9`. At the bottom, a row says **Add "Truck 9"...**. Press the Down arrow to reach it, then **Enter** (or click it).
5. A small window opens with what the system guessed: a class (Truck) and a number (9). It says **New** or **Already exists, will be used**. Check it, then click **Save**.

Teach the `>` symbol:

6. To make a unit that sits inside another, type `Truck 8 > Spray Rig`. Read it as "Truck 8, and inside it a Spray Rig". The window shows two rows: Truck 8 (already exists) and Spray Rig 8 (new, in Truck 8). If the Spray Rig has its own number, type it: `Truck 8 > Spray Rig 3`.
7. In that window, **Add Row** adds another unit at the same level (Truck 9 after Truck 8). **Add Child** adds one inside the row above.
8. For something with no number, like a push spreader, type just the kind: `Push Spreader`. It goes in the **Equipment Classes** column on the right. Use it when you would not say "Push Spreader 4" out loud.

Tips to say out loud:
- **Tab never creates anything.** Only Enter on the Add row does.
- If you only remember part of a name, type that. `spr` finds `Truck 8 > Spray Rig 8`, and the row tells you which truck carries it.
- Check for the **Already exists** message before saving. It prevents duplicates.

## Step 4. Record the work (15 minutes)

1. Under **Work done**, click **Add Part**.
2. In the part box type the part the way you would say it, with `>` for "inside": `Hose Reel > Swivel`. If a name in the path does not exist yet, press **Enter** and the window opens to make it. Keep part names short and always the same words.
3. Pick what was done:
   - **Fixed**: you repaired it yourself.
   - **Serviced**: routine care, like greasing, cleaning or adjusting.
   - **Replaced**: you swapped it. Vendor and price are optional.
   - **Vendor Repair**: someone else fixed it. Vendor and price are both required.
4. Check the **Date**. It starts as today.
5. **Part Notes** is for this one part (`Tightened swivel`). **Notes** at the bottom is for the whole issue. Either can be empty.
6. Click **Save issue**.

Say it again: **one issue per problem**. If a note says "the pump leaks and the tire is flat", that is two issues. Click **Add issue** again.

Add a second **Add Part** line if one issue involved two parts.

## Step 5. "I know what is wrong but have not fixed it yet" (5 minutes)

1. Add a part line and **do not** pick Fixed, Serviced, Replaced or Vendor Repair.
2. Click **Save issue**. It saves. That means "this part is the problem, nothing done yet".
3. Look at **Close issue**. It has a red triangle. Hover over it (or click it) and read the popover: it says which part still needs "what was done".
4. Pick the type, save, and the triangle goes away.

Say: the triangle is not an error. It is the system telling you what is left.

## Step 6. Close it (5 minutes)

1. Click **Close issue**. On the shop PC it asks for your own user name and password. That records who closed it.
2. The issue shrinks to a green check, what it was about, a line for each piece of work, and any Notes.
3. **Re-open** brings it back if you closed it by mistake.
4. When every issue is closed, **Close request** turns solid. Click it (it asks for your login too). It is deliberately a separate step: you may have found only some of the problems and want to wait. If you close a request and then find another problem, click **Re-open request** (it asks for your login too) before adding or re-opening issues.

Closing is never automatic.

## Step 7. The lists on the right (10 minutes)

The right column looks after what you have created. Tabs: **Equipment Classes**, **Equipment**, **Parts**.

- Click a row to see it. The bottom half has **Edit Details**, **Reports** and **Add New**.
- **Edit Details**: fix a name or number, add the model and serial number, change what carries it, then click **Save**. These are not asked when you create, so fill them in when you have them.
- **Show retired** and **retired** checkbox: when something is sold or scrapped, **retire** it. It disappears from the pick lists but its history stays. This is the normal way to remove something.
- **Drag and drop**: drag a row onto another to move it (a Spray Rig onto another truck, a part under another part). It refuses moves that would not make sense.
- Parts sit under their class. A part belongs to a class, so a Swivel for Spray Rigs is not a Swivel for Trucks.

## Step 8. Reports (10 minutes)

1. Pick a class (Spray Rig), an equipment (Truck 8) or a part (Swivel) in the right column.
2. Click **Reports** in the bottom half.
3. Each question opens a table. Pick the window (30 days, 6 months, this year, all time).
4. For a class, try **by equipment** (which one needs the most work) and **by part** (how many swivels to keep on hand).
5. Click a row name to go to that record. **Back** returns.

Be honest: with only a few days of history these are thin. They get useful as you record.

## Step 9. Fixing mistakes (5 minutes)

| Mistake | What to do |
|---|---|
| Typed in the form, changed my mind | **Discard changes** (or **Cancel** on a new issue) |
| Closed an issue by mistake | **Re-open** |
| Closed a request by mistake | **Re-open request** |
| Made equipment or a part with a typo | Rename it in **Edit Details** (**Save**) |
| Two parts that are really the same | Tell Luke. Merging and deleting are for superusers only, on purpose |
| A truck was sold | **Retire** it, never delete |
| Wrong equipment picked on an issue | Click the equipment box and pick the right one, then **Save issue** |

Kevin does not have **Delete** or **Merge**. If he sees a note that should disappear completely, he asks you.

## Practice scenarios (15 minutes)

Have Kevin do these himself while you watch. Do not help unless he is stuck for a minute.

1. **The one-liner.** Note: `Truck 8 leaks everywhere`. Kevin tightened the swivel on the hose reel, nothing else. Expected: one issue on Truck 8, one line `Hose Reel > Swivel`, **Fixed**, a Part Note, Notes empty, then close the issue and the request.
2. **Two problems.** Note: `Spray Rig 3 pump is leaking and the tank cap is missing`. Pump gets **Vendor Repair** (vendor and price), the cap gets **Replaced** (price optional). Two issues. Close one, leave one open, and check that **Close request** stays disabled.
3. **No number.** Note: `Push spreader wheel fell off`. The target is the class **Push Spreader**, not a unit. Part `Wheel`, **Replaced**.

## Habits that keep the data useful

- Look for the unit before creating it. Type a few letters and read the list.
- Read the **Already exists** message in the create window.
- Use the same short words for parts every time (`Swivel`, not `swivel assembly` one day and `Swivel Joint` the next).
- One issue for each problem.
- Pick the work type on every part line before closing.
- Add the model and serial number when you have the unit in front of you.

## What not to worry about

- You cannot break the data by clicking. Everything created can be renamed or retired.
- Typing a name wrong in the create window only matters until you Save. You can edit every row first.
- Techs never touch the structure.

## Feedback to collect (fill in during the session)

| Where it felt awkward or slow | What he expected instead |
|---|---|
| | |
| | |
| | |

Keep the table and give it to the maintainer; real gaps go in "Known gaps" in `maintenanceRequest.readme.md`. Ask him two questions at the end: what would he do first thing each morning, and what is the one thing he would change?

## After the session (you)

- [ ] Ask Kevin to use it for a week on real notes.
- [ ] Check in after one week. Look at the data in the right column for duplicates and odd names, and fix them.
- [ ] Decide whether Kevin needs **Delete** or **Merge** rights. If so, add `delete` to a bundle (`src/app/permission/capabilityBundle/api/hardCodedBundles.ts`, see `maintenanceRequest.readme.md`).
