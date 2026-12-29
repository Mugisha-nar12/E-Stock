# Architecture

One web app calls one REST API, which uses one PostgreSQL database.

## Responsibilities

- **Web app** (`apps/web`): screens, forms and helpful validation. It makes no security decisions.
- **Contracts** (`packages/contracts`): Zod schemas for requests and responses. Both sides import them,
  so a rule is written once.
- **API** (`apps/api`): grouped by business feature under `src/modules`. In each module the
  controller handles HTTP, the service holds business rules, and the repository holds queries.
- **Database**: enforces what must always be true, through constraints and transactions.

## Rules every stage follows

- The API validates all input, even when the web app has already done so.
- The company comes from the signed-in user's membership, never from the request.
- Permissions are checked in the API. Hiding a button is not a permission check.
- Stock changes and their movements are saved in one transaction, and movements are never edited.
- Quantities and money use `numeric` columns and travel as strings in JSON.
- The database changes only through committed Prisma migrations.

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
    "details": [{ "path": "lines.0.quantity", "message": "Enter a quantity above zero." }],
    "requestId": "0b9f0c1e-7c39-4b7e-9d0f-2f1f6d3a5c11"
  }
}
```

The request ID is also in the `X-Request-Id` header and the server log. Unexpected errors return a
general message, and their cause appears only in the log.

## Version choices

- **Prisma 7.10**, not 8: version 8 became stable on 22 December 2026 and changes the schema and
  query syntax. Prisma announced fixes for version 7 until about September 2027, so plan the upgrade
  after the MVP.
- **TypeScript 6.0**, not 7: typescript-eslint does not support 7 yet.
- **PostgreSQL 18**, not 19: version 19 was released in November 2026.
