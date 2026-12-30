# Architecture

One web app calls one REST API, which uses one PostgreSQL database.

## Responsibilities

- **Web app** (`apps/web`): screens, forms and helpful validation. It makes no security decisions.
- **Contracts** (`packages/contracts`): Zod schemas for requests and responses. Both sides import them,
  so a rule is written once.
- **API** (`apps/api`): grouped by business feature under `src/modules`. In each module the
  controller handles HTTP and the service holds business rules, queries and transactions.
- **Database**: enforces what must always be true, through constraints and transactions.

## Rules every stage follows

- The API validates all input, even when the web app has already done so.
- The company comes from the signed-in user's membership, never from the request.
- Permissions are checked in the API. Hiding a button is not a permission check.
- Stock changes and their movements are saved in one transaction, and movements are never edited.
- Quantities and money use `numeric` columns and travel as strings in JSON.
- The database changes only through committed Prisma migrations.

## Accounts and sessions

- An account exists only after its owner has opened a link sent to the email address. Nobody can
  reserve someone else's address.
- Passwords are stored as Argon2id hashes. Cookies and links hold random values, and the database
  stores only their SHA-256 hashes.
- A session ends after 7 days without use, and after 30 days at most. Changing a password ends the
  other sessions. Resetting it ends all of them.
- Sign-up and password reset answer the same way whether or not the address has an account.
- The session cookie cannot be read by scripts. The API also refuses changes whose `Origin` is not
  `WEB_ORIGIN`, so other websites cannot use the cookie.
- Requests that check a password, use a link from an email or send an email are limited. The counts
  are in memory, so move them to a shared store before running more than one copy of the API.

## Access

`SessionGuard` runs on every route. Each route must say who may call it, with `@Public()`,
`@SignedIn()` or `@RequirePermission(...)`. A route that says nothing is refused.

The guard reads the membership again on every request, so a new role or removed access applies at
once. Services take the company ID from that membership and use it in every query. Something that
belongs to another company is reported as not found.

| Permission          | Owner | Manager | Employee |
| ------------------- | ----- | ------- | -------- |
| `company.view`      | Yes   | Yes     | Yes      |
| `company.update`    | Yes   | No      | No       |
| `company.setUp`     | Yes   | No      | No       |
| `members.manage`    | Yes   | No      | No       |
| `locations.view`    | Yes   | Yes     | Yes      |
| `locations.manage`  | Yes   | No      | No       |
| `products.view`     | Yes   | Yes     | Yes      |
| `products.manage`   | Yes   | Yes     | No       |
| `products.viewCost` | Yes   | Yes     | No       |
| `stock.view`        | Yes   | Yes     | Yes      |
| `stock.record`      | Yes   | Yes     | Yes      |
| `stock.correct`     | Yes   | Yes     | No       |
| `transfers.record`  | Yes   | Yes     | Yes      |
| `transfers.approve` | Yes   | Yes     | No       |
| `purchases.manage`  | Yes   | Yes     | No       |
| `sales.record`      | Yes   | Yes     | Yes      |
| `sales.manage`      | Yes   | Yes     | No       |
| `reports.view`      | Yes   | Yes     | No       |
| `activity.view`     | Yes   | No      | No       |

`apps/api/test/routes.test.ts` lists every route of the server and who may use it. A new route fails
that test until it is added there.

The table is defined in `packages/contracts/src/permissions.ts`. A company always keeps at least one
active Owner.

### Locations

Owners reach every location. Managers and Employees reach only the locations that an Owner assigned
to them on the Users page. Use `visibleLocations` in `src/modules/locations/location-access.ts` in
every query that reads or changes something kept at a location. The person in charge of a location is
only a contact, and gets no access from it.

## Products

- Categories and products belong to the company, not to one location.
- The API sends `purchasePrice: null` to people without `products.viewCost`.
- SKUs, barcodes, location codes and category names are unique inside a company. SKUs and location
  codes are stored in upper case.
- Locations and products are set to not in use, never deleted. A category can be deleted only when it
  has no products.
- The product list comes in pages of 20. Locations and categories come as complete lists.

## Company setup

After creating a company, its Owner says what kind of business it is. The API suggests categories and
locations, and saves only what the Owner keeps. Names and codes that already exist are left alone.

- `starting-points.ts` holds a built-in list for each kind of business. This text becomes the
  company's own data, so it is not in the web app's translations.
- With `ANTHROPIC_API_KEY` set, `BusinessAdvisor` sends the Owner's description to Claude. It sends no
  company name, user or stock data. Each person can ask 10 times an hour.
- Without a key, or when the service fails, words in the description choose a built-in list.
- An answer from the AI is checked against the same rules as a request, and is never saved directly.

## Stock

`StockLedger.post` in `src/modules/stock/stock-ledger.ts` is the only code that changes stock. Transfers,
purchases and sales call it inside their own database transaction.

- `stock_transactions` holds each entry, and `stock_movements` holds what it changed. Together they
  are the ledger. Database triggers refuse to change or delete them.
- `stock_balances` holds the current quantity of a product at a location, for fast reading. Adding up
  the movements always gives the same number.
- An entry locks its locations, products and balances, always in the same order, until it is saved.
  Entries for the same stock wait for each other, so none is lost and the last item leaves once.
- Stock never goes below zero. The ledger checks this, and so does a database constraint.
- A mistake is reversed with an opposite entry, once. The original stays in the history.
- A count records the quantity that was found. The ledger works out the difference while the balance
  is locked.
- Opening stock is accepted only before any other movement of the product at that location.
- Each entry carries a `requestKey` from the browser. The same request sent twice is saved once.
- Products and locations that are not in use accept no new stock. A location must be empty before it
  is taken out of use.

## Transfers

A transfer moves products between two locations of one company. `TransferStepsService` in
`src/modules/transfers` is the only code that changes one.

```text
PENDING_APPROVAL ── approve ──> APPROVED ── send ──> IN_TRANSIT ── receive ──> RECEIVED
       ├── reject ──> REJECTED      │
       └── cancel ──> CANCELLED <── cancel
```

- Sending posts `TRANSFER_OUT` at the source. Receiving posts `TRANSFER_IN` at the destination. In
  between, the goods are in transit and count in neither location.
- Each step locks the transfer first and then checks its status, so two people cannot do the same
  step. A unique constraint also allows only one entry of each type for a transfer.
- For each product, received is at most sent, and sent is at most requested. Check constraints
  enforce this.
- When less arrives than was sent, a note is required. The missing quantity stays on the transfer and
  is never added to stock.
- The sender must work at the source, the receiver at the destination, and the person who asks at
  one of them. `mayPerform` in `transfer-actions.ts` holds these rules, and the API tells the web app
  which steps to show.
- `companies.transfers_need_approval` decides whether requests from Employees need an Owner or
  Manager first.
- A request checks the stock of the source but does not reserve it. Sending checks it again.
- A transfer entry cannot be reversed from the stock history. Send the goods back with a new
  transfer.
- A location with an open transfer cannot be taken out of use. A product that is taken out of use on
  the way can still arrive.

## Purchases and sales

A purchase and a sale have the same shape, so the contracts and the web app call both a trade. Each has
its own tables and service in `src/modules/trades`. Suppliers and customers work the same way, in
`src/modules/contacts`.

- There are no drafts. Confirming saves the document, its lines, its stock entry and the audit record
  in one transaction. When any part is refused, nothing is saved.
- The API works out every amount. `money.ts` in the contracts multiplies and adds with whole numbers,
  so the web app shows the same totals. A line is rounded to two decimals with a half going up, and
  the total adds the rounded lines. A check constraint repeats the calculation for each line.
- There is no tax, discount or payment, so there is one `total` and no separate subtotal.
- Confirming a purchase sets the purchase price of its products, at which the stock is valued. An
  invoice with an older date than another purchase of the product does not change the price.
- A supplier's invoice number is accepted once, unless the earlier purchase is cancelled.
- A sale keeps what each product cost at that moment in `sale_items.unit_cost`. The API does not send
  it to anyone yet, so no report shows profit.
- Employees sell at the selling price of the product. Owners and Managers may enter another price.
- Cancelling reverses the document in full, with a reason. A cancelled purchase gives back the earlier
  purchase price, unless the price has changed since. It is refused when its stock has already left.
- A database trigger allows only the change from confirmed to cancelled. Lines never change.
- The stock entry cannot be reversed from the stock history, only by cancelling its document.
- Locks are taken in this order: the document, its location, its products, the company row that holds
  the next number, and the balances.

## Alerts and reports

`StockLevels` in `src/modules/stock/stock-levels.ts` works out quantities, values and alerts in one
query. The Stock page, the dashboard and the stock report all use it, so they agree.

- A product in use is `LOW` when its quantity is down to its minimum stock, and `OUT` when there is
  none. A minimum of 0 never gives a low alert.
- The minimum belongs to the product, and is compared with all shown locations together. An Owner
  who looks at one location, or a Manager of one location, compares it with that location alone.
- Someone who sees a part of the company gets no alert for a product that was never kept there.
- Stock value is quantity times the current purchase price. Each product is rounded to two decimals,
  and the total adds the rounded values. Goods in transit are not counted.
- The movement report adds up the ledger itself: opening plus arrived minus left is the closing
  quantity. Transfers and reversals count as arrived or left.
- Purchase and sales reports go by the day on the document and leave out cancelled ones. The totals
  for each product add up to the same amount.
- Days follow the time zone of the company, also when its clocks change. See `src/common/days.ts`.
- A report comes as one answer, not in pages, so that the screen, the paper and the file show the same
  data. It lists at most 5,000 rows, and its totals always count everything.
- The browser makes the CSV file from that answer. Text that a spreadsheet would run as a formula gets
  a quote in front.

## Audit record

`AuditService` saves sensitive actions in the same transaction as the change. A database trigger
refuses to change or delete the records. Owners read them on the Activity page.

## Settings

The API reads its settings from environment variables and checks them in
`apps/api/src/config/env.ts` when it starts. A wrong value stops the server with an explanation.
In development the variables come from `.env`; variables that are already set take priority.

## Protection in the browser

The server that delivers the web app must send the headers in `apps/web/security-headers.ts`. They let
the page run only its own scripts, and stop other websites from showing it in a frame. The preview
server sends them too, so the browser tests use them. Browsers and proxies may not store answers of
the API.

## Speed

Measured on 30 December 2026 with two companies that each had 10,000 products, 5 locations, 100,000
sales, 10,000 purchases and 450,000 stock movements, on one computer:

- Lists and the dashboard answer in 6 to 220 ms, and reports about a whole year in 45 to 310 ms.
- Saving a sale of 10 products takes about 70 ms. 50 sales of the same products at the same moment
  wait for each other, and all are saved within 2.6 seconds.
- Reports show at most 5,000 rows, up to 1.1 MB, so the web server must compress its answers.
- A backup takes 14 seconds (116 MB), and restoring it takes 21 seconds.

## Errors

Every failed request returns the same shape, defined in `packages/contracts/src/api-error.ts`:

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Some fields are not valid.",
    "details": [{ "path": "lines.0.quantity", "message": "validation.required" }],
    "requestId": "0b9f0c1e-7c39-4b7e-9d0f-2f1f6d3a5c11"
  }
}
```

The request ID is also in the `X-Request-Id` header and the server log. Unexpected errors return a
general message, and their cause appears only in the log.

The web app shows its own text for each `code`. Schemas report field problems as text keys, such as
`validation.required`. This keeps all visible text in the web app, ready for translation.

## Version choices

- **Prisma 7.10**, not 8: version 8 became stable on 22 December 2026 and changes the schema and
  query syntax. Prisma announced fixes for version 7 until about September 2027, so plan the upgrade
  after the MVP.
- **TypeScript 6.0**, not 7: typescript-eslint does not support 7 yet.
- **PostgreSQL 18**, not 19: version 19 was released in November 2026.
