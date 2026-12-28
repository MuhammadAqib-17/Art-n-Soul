# Working on this project

@AGENTS.md

An online store for one artist: cash-on-delivery orders, custom artwork requests, accounts, and an installable dashboard. One Next.js application, one `package.json`, one environment file.

## Hard rules

- Work only inside this folder. Do not read or copy from other projects, and do not change global system settings.
- **Supabase cloud is the only database.** Never add Prisma, Drizzle, Sequelize, TypeORM or any ORM, SQLite, MongoDB, Firebase, a separate Express backend, a local Supabase or any other local database. Never fall back to hardcoded data when Supabase is missing: show the "not configured" notice. The one exception is `SHOW_MOCK_PRODUCTS=true`, which the owner switches on for design work.
- No online payments, no shopping cart. Checkout is Buy Now with cash on delivery.
- WhatsApp is click-to-chat only. Never say or imply that a message was sent.
- Never invent credentials, contact details, reviews, awards or statistics. Demonstration content is flagged `is_demo`.
- Never say an integration works until it has been tested against the real service. TASKS.md keeps "tested locally" and "tested live" apart.
- Keep the design: ivory paper, forest green and gold, serif headings, handwriting only as a storefront accent (never for information, never in the dashboard), quiet motion that respects reduced motion. No Stitch, no copied designs, no illustrations in place of artwork.
- Do not commit unless asked, and never commit `.env` files.

## Where things are

| Path | Holds |
| --- | --- |
| `src/app/(store)`, `(auth)`, `admin`, `api` | Pages and routes |
| `src/config/data-source.ts` | The only place that reads `SHOW_MOCK_PRODUCTS` |
| `src/services/catalogue.ts` | Chooses between `catalogue-live.ts` (Supabase) and `mock-catalogue.ts` (built from `seed`) |
| `src/app/globals.css` | Colour, shadow and size tokens, and shared pieces such as `panel` and `field` |
| `src/components/site/store.css`, `components/admin/admin.css` | Styles of the store (`hm-`) and of the dashboard (`adm-`) |
| `src/components/site/logo.tsx` | The only component that shows the logo. `on` names the background: `light` or `dark` |
| `src/components/home/order.ts` | Homepage section order, and the sections left out for now |
| `src/components/ui`, `components/shop/artwork-card.tsx` | Shared components. There is one artwork card |
| `src/proxy.ts` | Refreshes the session cookie. Not an authorisation layer |
| `src/services` | All reads, prices, orders, email, push |
| `src/services/actions` | Server actions. `run()` is for administrators, `runStaff()` for staff |
| `src/services/pricing.ts` | Every price rule, as pure functions |
| `src/services/email.ts`, `email-templates.ts` | The only caller of Resend, and the words of every email |
| `src/services/events.ts` | Emails, pushes and housekeeping, run after the response |
| `src/validations` | Zod schemas shared by browser and server |
| `src/config/brand.ts` | The only place that reads the brand from the environment, and the list of logo files in `public/brand` |
| `src/config/channels.ts` | The only place that reads the email and push switches and keys |
| `src/config/statuses.ts` | Status names and next steps. Migration 3 enforces the same steps: change both |
| `src/lib/supabase` | `server` (as the visitor), `client` (browser), `admin` (secret key) |
| `supabase/migrations` | The database. Run `npm run supabase:bundle` after any change |
| `seed`, `scripts` | Demonstration content, and setup and check commands |
| `tests/unit`, `tests/e2e`, `tests/fake-supabase` | Tests, and the stand-in they run against |

## Security model

- **Row Level Security decides everything.** Pages and actions check the role again with `requireUser`, `requireStaff` or `requireAdmin`. Hiding a button is never the protection.
- `createPrivilegedClient()` (secret key) is only for work the visitor cannot be allowed to do directly: placing orders and requests, private uploads, rate limits, email and push. Never use it for a customer's ordinary reads.
- Roles live in `user_roles` and change only through `set_user_role`. Signing up always gives `customer`.
- Orders, stock, statuses, payments and conversions change only inside SQL functions, in one transaction. Prices from the browser are only compared, never used.
- A guest sees an order by its unguessable `tracking_token`, or by number **and** phone. Never by number alone.
- `commission-references` is private: signed URLs only.
- Every new `SECURITY DEFINER` function sets `search_path = ''` and revokes execute. Unit tests check this.

## Behaviour worth knowing

- An order or request is saved first. Email and push run in `after()` and must never fail it. `email_logs.dedupe_key` stops duplicates.
- Three separate channels: live dashboard updates, push (`PUSH_NOTIFICATIONS_ENABLED`, on by default) and email (`RESEND_EMAIL_ENABLED`, off by default). None may depend on another. Email that is off leaves no trace: no log, no client, no call.
- Sample artwork is never written to the database, and cannot be ordered (`placeOrder` refuses it). The switch works the same in development and production. The dashboard always shows the real store.
- Notifications are created by database triggers. A live event only shows a toast and refreshes the page, so the page always reads through RLS.
- `availability` is derived by a trigger from `stock_quantity`, `reserved_quantity` and `on_hold`. Never write it.
- Public reads are cached with tags. After a change, call `updateTag` with the same tag.
- The service worker covers `/admin` only and caches nothing but the offline page. Never cache dashboard pages or data.
- Settings saved in the dashboard win over the environment for contact details. Brand identity comes only from the environment.

## Conventions

- TypeScript strict, no `any`. Server components unless the browser is needed.
- Read the guide in `node_modules/next/dist/docs/` before using a Next.js API. This version differs from older ones.
- `web-push` has named exports only. Keep `sharp` pinned to the version in `package.json`.
- Plain, short sentences on the page. Tell people what to do next. No jargon.
- Migrations can be run more than once and never destroy data. Until the first live run they may be edited in place. **After that, add a new file instead.**
- Tests: `npm test` is quick. Run only the browser tests that matter with `npm run test:e2e -- -g "name"`, not the whole suite each time.
- Start the browser tests with `E2E_EMAIL` and `E2E_PUSH` set to `on`, `off` or `no-keys` to try the switches (`-g "channel"`).
- A second test stack can run beside the first: `E2E_PORT=3191 E2E_API_PORT=54490`. `E2E_MOCK=on` tries the sample catalogue.
- The stand-in in `tests/fake-supabase` copies the rules by hand. It proves the website's logic, not the SQL. Only `npm run test:live` proves that.
