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
- Requests that check a password or send an email are limited. The counts are in memory, so move
  them to a shared store before running more than one copy of the API.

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

## Audit record

`AuditService` saves sensitive actions in the same transaction as the change. A database trigger
refuses to change or delete the records.

## Settings

The API reads its settings from environment variables and checks them in
`apps/api/src/config/env.ts` when it starts. A wrong value stops the server with an explanation.
In development the variables come from `.env`; variables that are already set take priority.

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
