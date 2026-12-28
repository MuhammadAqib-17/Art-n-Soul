# Art n Soul

The website of one artist: a shop with cash on delivery, custom artwork requests, customer accounts, and a dashboard to run it all, installable as an app.

Built with Next.js, TypeScript, Tailwind CSS and Supabase (database, sign-in, image storage and live updates). Resend sends emails and Web Push sends phone alerts. Both are optional.

## Start here

You need [Node.js](https://nodejs.org) 20.9 or newer.

```
npm install
```

1. Follow [SUPABASE_SETUP.md](SUPABASE_SETUP.md). The store needs it.
2. Follow [RESEND_SETUP.md](RESEND_SETUP.md) for emails (optional).
3. Follow [PWA_SETUP.md](PWA_SETUP.md) for phone alerts (optional).

```
npm run dev
```

The shop is at <http://localhost:3000>, and the dashboard at <http://localhost:3000/admin/login>.

## Environment variables

Put these in `.env` in the project folder (`.env.example` is the empty form). Names that begin with `NEXT_PUBLIC_` are visible to visitors. All others are private: never share them, and never add `NEXT_PUBLIC_` to them.

| Variable | Where the value comes from | Needed? |
| --- | --- | --- |
| `NEXT_PUBLIC_BRAND_NAME` | You choose it | Yes |
| `NEXT_PUBLIC_BRAND_TAGLINE` | You choose it | No |
| `NEXT_PUBLIC_CURRENCY` | A currency code, `PKR` | Yes |
| `NEXT_PUBLIC_SITE_URL` | Your website's address. `http://localhost:3000` on your computer | Yes |
| `NEXT_PUBLIC_LOGO_URL` | Leave it empty to use the logos in `public/brand`. See "Logo" below | No |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Your number with country code, digits only: `923001234567` | No |
| `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_BUSINESS_LOCATION` | Your details | No |
| `NEXT_PUBLIC_INSTAGRAM_URL`, `NEXT_PUBLIC_TIKTOK_URL`, `NEXT_PUBLIC_FACEBOOK_URL` | Your profile pages, full https links | No |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase: Connect | **Yes** |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase: Settings > API Keys | **Yes** |
| `SUPABASE_SECRET_KEY` (private) | Supabase: Settings > API Keys | **Yes** |
| `NEXT_PUBLIC_SUPABASE_ARTWORK_BUCKET`, `NEXT_PUBLIC_SUPABASE_MEDIA_BUCKET`, `SUPABASE_COMMISSION_BUCKET` | Leave them as they are | No |
| `RESEND_EMAIL_ENABLED` | `true` or `false`. Without it, email is off | No |
| `RESEND_API_KEY` (private) | Resend: API Keys | For email |
| `RESEND_FROM_EMAIL` | An address on your domain verified in Resend | For email |
| `ADMIN_NOTIFICATION_EMAIL` | The address that should hear about new orders | For email |
| `PUSH_NOTIFICATIONS_ENABLED` | `true` or `false`. Without it, alerts are on | No |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | `npx web-push generate-vapid-keys` | For alerts |
| `VAPID_PRIVATE_KEY` (private) | The same command | For alerts |
| `VAPID_SUBJECT` | `mailto:` and your email address | For alerts |
| `SHOW_MOCK_PRODUCTS` | `true` shows the sample artwork instead of your store. `false`, or nothing, shows your own artwork | No |
| `ADMIN_EMAIL` | Your address, used once by `npm run admin:create` | For setup |

**After any change:** stop `npm run dev` and start it again. On a published site, build again as well, because `NEXT_PUBLIC_` values are fixed when the site is built.

## Sample artwork or your own

`SHOW_MOCK_PRODUCTS` decides what the website shows: in `.env` on your computer, and in Vercel under Settings > Environment Variables on the published site. In Vercel, redeploy after changing it.

- `true`: the 43 sample pieces with their categories, collections and offers. They are never written to Supabase and cannot be ordered. Each page carries a small "Sample artwork" note.
- `false`: only what is in your dashboard. An empty store shows empty states, never sample pieces.

The dashboard always works with the real store. Set it to `false` in Vercel before you start selling.

## How to change things

**Brand name, tagline, currency:** in `.env`. They change everywhere: pages, emails, invoices, the app.

**Logo:** the files are in `public/brand`. To change one, replace it with a picture of the same name and size.

| File | Used for |
| --- | --- |
| `logo-light.png`, `logo-dark.png` | Logo with the easel: invoices and dashboard sign-in (light), footer (dark) |
| `logo-compact-light.png`, `logo-compact-dark.png` | Name and leaves: website header (light), dashboard (dark) |
| `mark-light.png`, `mark-dark.png` | The leafy A alone, for very small places |
| `logo-full-light.png`, `logo-full-dark.png` | The whole logo with its line of words, on a transparent background |
| `logo-email.png`, `share.png` | Emails, and links shared on social media |
| `app-192.png`, `app-512.png`, `app-512-maskable.png`, `badge-96.png` | Installed dashboard and alerts |

"Light" files are for light backgrounds and "dark" files for green ones. The browser tab icons are `favicon.ico`, `icon.png` and `apple-icon.png` in `src/app`. The list of files and sizes is in `src/config/brand.ts`. To use one picture of your own everywhere instead, set `NEXT_PUBLIC_LOGO_URL` to its address.

**WhatsApp, email, address, social links:** in Dashboard > Settings. What you enter there wins over `.env`. Empty items are hidden from the website.

**Artwork:** Dashboard > Artworks > Add artwork. Choose the pictures, fill in the details, and tick the box to publish. The first picture is the main one.

**Collections and categories:** Dashboard > Collections, or Categories. Choose a piece's collections on the piece itself.

**Homepage, banners, offers, coupons, questions, delivery charges, policies:** each has its own page in the dashboard.

**Another administrator or helper:** they sign up on the website, then you give them access in Dashboard > Team.

**Replace the demonstration artwork:** add your own, then run `npm run supabase:seed -- --remove`. The paintings in the demonstration are historic works in the public domain ([sources](docs/ASSET_SOURCES.md)). Their titles, prices and descriptions are invented, so they must go before you sell anything. The demonstration discounts apply to your own artwork until you remove them.

### How prices are worked out

1. A piece gets its single best price: its normal price, its own sale price, or one running discount. Discounts never add up.
2. A coupon then comes off that. One per order. A coupon marked as not combining is refused for pieces already on offer.
3. Delivery is added, unless the order qualifies for free delivery.

The server works this out again when the order is placed, and refuses if the total has changed.

### WhatsApp

WhatsApp buttons open WhatsApp with a message already written. You press send yourself. The store never sends WhatsApp messages by itself and does not know whether one was sent.

## Publishing

Any host that runs Node.js works, such as Vercel, or a server with `npm run build` and then `npm start`.

1. Add every variable from `.env` to the host's settings, with `NEXT_PUBLIC_SITE_URL` set to your real https address.
2. In Supabase, add the new address (SUPABASE_SETUP.md, step 5).
3. Connect your own email sender for account emails (RESEND_SETUP.md, step 5). Without it, customers cannot confirm accounts or reset passwords.
4. Read the delivery, returns, privacy and terms pages. They are drafts: check them against how you work and the law where you sell.
5. Remove the demonstration content.
6. Run `npm run supabase:check` and `npm run test:live`.
7. Place a test order and follow it to "delivered".

Your host must pass on the visitor's address in `x-real-ip` or `x-forwarded-for`, and must not let visitors set those themselves. Vercel does this. The limits on repeated orders and messages depend on it.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the website for working on it |
| `npm run build`, `npm start` | Builds and runs the published version |
| `npm run supabase:check` | Checks the live project, read only |
| `npm run admin:create` | Creates the first administrator |
| `npm run supabase:seed` | Adds demonstration artwork (`-- --remove` deletes it) |
| `npm run test:live` | Proves the security rules on the live project, then cleans up |
| `npm run lint`, `npm run typecheck`, `npm test` | Checks the code |
| `npm run test:e2e` | Browser tests against a stand-in for Supabase. Slow. Add `-- -g "words"` to run only some |

## Known limits

- Price filters look at up to 1,000 published pieces, and one CSV export holds up to 1,000 orders.
- Only cash on delivery. There is no online payment and no shopping cart: one piece per order.

More: [TASKS.md](TASKS.md) (what is done and what is proven), [CHANGELOG.md](CHANGELOG.md), [CLAUDE.md](CLAUDE.md) (for developers).
