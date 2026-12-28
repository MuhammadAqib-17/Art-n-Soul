# Changelog

## 1.0.0, not yet released

### Added
- Store: shop with search and filters, artwork pages, categories, collections, offers, studio pages, questions and policies.
- Cash-on-delivery checkout for guests and customers, with stock reservation, private order pages and tracking.
- Custom artwork requests with private reference photographs, which can become an order once.
- Customer accounts with orders, requests, addresses, wishlist and notifications.
- Dashboard for administrators and staff: orders, requests, enquiries, customers, artworks, stock, offers, website content, delivery, reports, team and logs.
- Live notifications, an installable dashboard and background alerts.
- Email through Resend, with logs, retry, duplicate protection and a test button.
- Setup, check and live test commands, demonstration content, and guides.

### 28 December 2026
- Changed: `SHOW_MOCK_PRODUCTS` now works on the published site too. Sample pieces still cannot be ordered.
- Fixed: the published site used `localhost` in shared links, the sitemap and account emails when Vercel had no real address.
- Fixed: several large photographs in one custom request could be refused on Vercel, which limits a request to 4.5 MB. The browser now shrinks them to fit.
- Changed: the store is now called Art n Soul, with its own logo on the website, dashboard, invoices, emails, browser tab, installed app and shared links.
- Changed: the homepage no longer shows "Special Offers" and "Already Taken to Heart". The offers page and discounts work as before.
- Changed: new design for the whole store, the customer account and the dashboard, in ivory, forest green and gold.
- Added: header with shop and collection menus, search with pictures and prices, and a new footer.
- Added: homepage sections for categories, popular pieces, offers, the artist, the studio and questions.
- Added: `SHOW_MOCK_PRODUCTS` shows the sample catalogue on your computer without touching Supabase.
- Added: dashboard search, account menu, a menu that can be narrowed, stock alerts on the overview, and tables that turn into cards on phones.

### 26 December 2026
- Added: `RESEND_EMAIL_ENABLED` switches all store emails off completely, and `PUSH_NOTIFICATIONS_ENABLED` does the same for background alerts. Each works without the other, and the dashboard can always be installed.
- Changed: when email is on but a value is missing, the dashboard names it. While email is off, no page promises an email.

### 25 December 2026
- Added: a customer email when an order is cancelled, including orders cancelled because they were not confirmed in time.
- Added: the courier's tracking link in the dispatch email, and contact links in every email.
- Changed: email wording moved to its own file, separate from sending. Emails use the same logo as the website.
- Fixed: an email interrupted by a restart can now be sent again.
- Fixed: when a new order released somebody else's expired reservation, the history named the new buyer as the person who cancelled.
- Fixed: dashboard charts and the site header were wider than small phone screens.
- Fixed: the live test left two stock notifications behind.
