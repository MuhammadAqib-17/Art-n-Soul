# Tasks

**Tested locally** means tested against the stand-in for Supabase, Resend and push services in `tests/fake-supabase`. **Tested live** means tested against the real service. As of 26 December 2026, only the connection to the live Supabase project has been tested: both keys are accepted, but the tables do not exist yet.

## Built and tested locally

- [x] Shop, search, filters, artwork, categories, collections, offers
- [x] Prices, discounts, coupons and delivery charges, worked out on the server
- [x] Cash-on-delivery checkout for guests and customers, stock reservation, order page, tracking
- [x] Custom artwork requests with private photographs, statuses, and conversion to an order
- [x] Accounts: sign up, confirm, sign in, reset, addresses, orders, requests, wishlist, notifications
- [x] Dashboard: orders, manual orders, invoices, export, requests, enquiries, customers, artworks, inventory
- [x] Dashboard: offers, website content, delivery, messages, reports, settings, team, logs
- [x] Staff and administrator roles
- [x] WhatsApp click-to-chat messages
- [x] Emails: ten templates, one sending service, logs, retry, duplicate protection, test button
- [x] Live notifications, installable dashboard, background alerts
- [x] Separate switches for email and push, each tried on, off and without keys
- [x] SQL accepted by PostgreSQL's parser and reviewed by hand
- [x] Setup guides and project documentation
- [x] New design for the store, accounts and dashboard (28 December 2026)
- [x] Sample artwork switch (`SHOW_MOCK_PRODUCTS`), off by default, the same in development and production

## Needs your accounts

- [x] Supabase: project created and keys filled in
- [ ] Supabase: run the SQL
- [ ] Supabase: sign-in addresses and email links
- [ ] First administrator, demonstration content
- [ ] `npm run supabase:check` and `npm run test:live` pass on the real project
- [ ] Live updates seen in the real dashboard
- [ ] Resend (switched off for now): domain verified, test email received, customer emails received
- [ ] Account emails sent through your own SMTP
- [ ] Push alert received on a real phone, over https
- [ ] WhatsApp number added

## Still to do in the code

- [ ] One clean run of the whole browser suite. All earlier failures are fixed except the next one
- [ ] "Artwork list: price edit" fails when the suite is run twice on the same server. The likely cause is the test saving a price that is already set. Not confirmed
- [ ] Layout check at 430, 1280, 1920 and 2560 px (320, 375, 390, 768, 1024 and 1440 pass)
- [x] Accessibility check (axe, WCAG AA) of every store and dashboard page
- [ ] Production build without credentials
- [ ] Final screenshots in `docs/screenshots`

## Before opening

- [ ] Real artwork added, demonstration content removed
- [ ] Delivery, returns, privacy and terms pages checked by the owner
- [ ] Published on https, with addresses updated in Supabase
