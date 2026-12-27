# Karni app: build specification

## 1. The product

A phone app for the Tunisian neighbourhood grocer (3attar). It replaces the paper credit notebook ("karni") and reminds the owner of what ran out.

- **Shop owner app (paid):** customer credit, payments, credit limits, a list of what ran out, a daily summary.
- **Customer view (always free):** the customer opens a link and sees what they owe and why. Read-only.

One promise drives every decision: *the shopkeeper records a credit in under 5 seconds, with a customer waiting in front of him.*

The name is undecided. Keep it in one constant, `APP_NAME`, default `الكرني`. Do not hard-code it anywhere else.

## 2. The design

`design/` holds the approved mockup. Match its look, wording and layout.

| File | What it is |
|---|---|
| `screens-1.png` | Credit list, customer page, new credit, stock |
| `screens-2.png` | Daily summary, customer view |
| `Main.dc.html` | All shop screens and their behaviour in one prototype |
| `Client.dc.html` | The customer view |
| `Fiche`, `Ajout`, `Stock`, `Youm` `.dc.html` | Entry points that open `Main` on another screen |

How to read the `.dc.html` files: they use a design tool's template syntax (`<x-dc>`, `<sc-if>`, `<sc-for>`, `{{ }}`) and a runtime, `support.js`, that is not included. They will not run alone. Take the markup, inline styles, SVG icons, Arabic wording and the logic in the `Component` class as reference, then write clean components. Never import or recreate that runtime.

Visual tokens, to define once as CSS variables:

- Blue `#0F3D7A`, dark blue `#0A2A56`, yellow `#F6B92B`, credit red `#A3231B`, payment green `#8ED8AC` with `#0B3B22` text, amber `#8A4B00` / `#E58A00`
- Background `#EDF3F8`, card `#FFFFFF`, text `#10263F`, secondary text `#465A70`
- Headings and amounts: Lalezar. Everything else: Almarai 400/700/800. Self-host both, the app must work offline.
- Zellij pattern in the header at low opacity, blue and yellow awning under it.

The names, prices and balances in the mockup are invented. Use them only as development seed data, never in a production build.

### Deliberate changes from the mockup

The owner decided on 26 December 2026 to remove products, prices and quantities: managing them was extra work.

1. **A credit is an amount.** The new-credit screen has no product grid. The owner types the amount and, if he wants, what it was for.
2. **The stock tab is a reminder.** It shows about 30 ready names, each with a small icon. One tap means it ran out, another tap means it was bought. He types a name only when it is not there, and it stays for the next time. No price, quantity or minimum.

### Interface rules

Added in the design pass over all screens, on the same colours and fonts:

- **White with an edge is for writing, a filled shape is for pressing.** A button never looks like a field.
- The main actions (credit, payment, save, add a customer) stand on a darker edge and sink when pressed. Everything else is flat.
- Screens where the owner types have a small header, so that the amount and the save button both stay in view with the keyboard open.
- The customer's history looks like a page of the paper karni: ruled lines and a red margin before the amounts.
- A disabled button is grey with readable text, not faded.
- Sign-in has its own page. It shows the benefit in one drawing and three short lines. The owner comes back from Google to that page, so he always sees whether it worked.
- Motion only answers a press or shows that something is running, and stops when the phone asks for reduced motion.

## 3. Rules that must never break

**Money**
- Store amounts as integer millimes (1 د.ت = 1000). Never use floating point for money.
- Display with a comma and three decimals: `43,000 د.ت`. Use Western digits.

**The credit ledger**
- It is append-only. A balance is always the sum of its entries, never a stored number that is edited.
- An entry is never edited or deleted. A mistake is corrected by a reversing entry that points to the original. Offer `رجّع` (undo) right after each entry; it creates that reversal.
- Each entry saves its amount and the owner's note. Entries from the first version also hold product names, quantities and prices, and must still show them.
- A payment cannot exceed the balance.

**The credit limit**
- Status: normal below 85%, `قريب للحد` from 85% up to and including 100%, `فات الحد` above 100%.
- Passing the limit warns before saving and names the exact excess. The owner may still continue. Save the fact that he overrode it.

**Safety of the data**
- Every action works with no internet connection.
- The phone is the source of truth. Sync only copies, in the background, and never delays or blocks a credit.
- Losing a shop's ledger is the worst possible failure. Ask the browser for persistent storage, and provide a full export and restore from Phase 1.

## 4. Stack

- React, TypeScript (strict), Vite, installable as a PWA
- IndexedDB through Dexie as the source of truth on the phone
- Supabase for accounts and sync, from Phase 2 only
- Vitest for logic, Playwright for the main flows

Use current stable versions and check each library's current documentation before configuring it. Add no other dependency without saying why. Keep business logic in pure functions, separate from React and from storage.

Target: a cheap Android phone, 360 px wide, in Chrome. The interface is `dir="rtl"`, `lang="ar"`, with touch targets of at least 44 px. All text is Tunisian derja in Arabic script, kept in one strings file.

## 5. Data model (starting point)

- `shop`: id, name, created_at, updated_at
- `customer`: id, shop_id, name, phone (optional), limit_millimes, archived, created_at, updated_at
- `entry`: id, shop_id, customer_id, type (`credit` | `payment` | `opening` | `reversal`), amount_millimes (signed), lines, over_limit, reverses_entry_id, created_at
- `to_buy`: id, shop_id, name, bought_at (empty while it is missing), removed, created_at, updated_at
- `product` and `stock_move`: from the first version. Nothing writes them any more. They are kept, and included in backups, so that no phone loses data. They are not sent to the account.

Generate UUIDs on the phone so that records can be created offline.

When two phones of one shop meet:

- Entries from both are kept. If both undid the same entry, it counts once.
- For a shop, a customer or something to buy, the latest `updated_at` wins.
- A customer whose details were erased stays erased, whatever another phone still holds.

## 6. Phases

Build one phase at a time. At the end of each: run all tests, commit, summarise what works and what does not, then **stop and wait for approval**.

### Phase 1: the shop app on one phone, no server

- First run: shop name only
- Credit list with search, new customer, opening balance from the old paper notebook
- Customer page: credit, payment, limit, history, undo, WhatsApp reminder through a `wa.me` link that uses the saved phone number when there is one
- New credit: typed amount, optional note, limit warning
- Payment: typed amount, quick amounts, `الكل`
- What ran out: ready names to tap, tap again when bought, add or remove a name of his own
- Daily summary: credit given, payments received, customers near or over the limit, what to buy
- Export and restore of all data as a file
- Installable, and fully usable offline after the first load

Done when a real shopkeeper could use it for a week on his own phone.

### Phase 2: accounts and backup

- Owner sign-in with Google, with automatic background sync when online. The app still works fully without an account.
- One shop per account. If the phone holds another shop than the account, change nothing and let the owner choose.
- Row Level Security on every table: a shop can only ever reach its own rows. Write tests that try to read another shop's data and must fail.
- Restore everything on a new phone after signing in
- Sync must be idempotent: sending the same record twice changes nothing

### Phase 3: the free customer view

- The owner sends the customer a private link. No account and no install.
- The link holds a long random token. The owner can cancel it and create a new one.
- The page shows only that customer's name, balance, remaining credit and history. It never exposes other customers, phone numbers or stock.
- Read-only, with one action: `موش صحيح` on an entry flags it for the owner. It never changes the balance.

### Phase 4: the paid plan

- Credit stays free. The list of what ran out is paid after a 60-day trial. To be reviewed before this phase, now that stock is gone.
- When the trial ends, the list is locked but never deleted, and export still works.
- Payment is collected by hand at first: an admin activates a shop until a given date. No online payment yet.

### Not in scope

Official invoices or a cash register, barcodes, AI, voice entry, supplier ordering, several shops per owner, iOS or Android store packages.

## 7. Tests with known answers

These values were worked out by hand. Write them as literals; do not compute the expected value with the code being tested.

| Case | Expected |
|---|---|
| Entries 48,300 + 10,600 − 20,000 + 4,100 | Balance 43,000 |
| Balance 43,000, limit 100 | 57,000 remaining, normal |
| Balance 74,500, limit 80 | Near the limit |
| Same customer takes 7,200 | Balance 81,700, over by 1,700 |
| Balance 80,000, limit 80 | Near the limit, not over |
| Balance 43,000, credit of 2,700, then undo | 45,700, then 43,000 |
| Old entry of 2 × 1,350 after the update | Still shows 2 × 1,350 |
| Payment above the balance | Refused, nothing saved |
| Credit saved while offline, app closed and reopened | The entry is there |

## 8. Privacy

Collect only a customer's name and, if the owner wants, a phone number. Never put names, phone numbers or tokens in logs. Keep every secret out of the repository and out of the browser bundle. Provide a way to erase a customer's personal details while keeping the anonymous amounts.
