# Connecting Supabase

Supabase holds everything the store remembers: artwork, orders, requests, accounts and images. Allow about 30 minutes. You do not need to know any code, only copy and paste.

Menu names were checked in December 2026. If Supabase has moved something, use the search box at the top of its dashboard.

> **Use a new, empty project.** The SQL in step 4 replaces the access rules of every table in the project's `public` area. In a project that already holds another app, that would break the other app.

## Step 1. Create a project

1. Go to [supabase.com](https://supabase.com), sign up and choose **New project**.
2. Give it a name and let it generate a **database password**. Save the password somewhere safe. The website never needs it.
3. Choose the **region** closest to your customers. For Pakistan that is usually Mumbai or Singapore.
4. Press **Create** and wait until the project is ready.

The free plan is enough to start. A free project is paused when nobody uses it for a while, so consider a paid plan before you open the store.

## Step 2. Find the three values

| What | Where in Supabase | Looks like |
| --- | --- | --- |
| Project URL | The **Connect** button at the top of the project, or **Integrations > Data API** | `https://abcdefgh.supabase.co` |
| Publishable key | **Settings > API Keys**, tab *Publishable and secret API keys* | `sb_publishable_...` |
| Secret key | The same tab. Press the eye icon to show it | `sb_secret_...` |

If you only see **Create new API keys**, press it. Older projects have keys called `anon` and `service_role`. They still work here (`anon` as the publishable key, `service_role` as the secret key), but Supabase is retiring them, so prefer the new ones.

**The secret key opens everything.** Never send it in a chat or email, never put it in a file that goes to GitHub, and never put it in a variable whose name begins with `NEXT_PUBLIC_`. If it leaks, delete it on the same page and create another.

## Step 3. Fill in the environment file

Open `.env` in the project folder. If there is none, copy `.env.example` and name the copy `.env`. Fill in:

```
NEXT_PUBLIC_SITE_URL="http://localhost:3000"
NEXT_PUBLIC_SUPABASE_URL="https://abcdefgh.supabase.co"
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="sb_publishable_..."
SUPABASE_SECRET_KEY="sb_secret_..."
ADMIN_EMAIL="you@example.com"
```

| Variable | Purpose | Public? | Required? |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Where your project lives | Yes | Yes |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Lets the website read what visitors may see. The access rules protect everything else | Yes | Yes |
| `SUPABASE_SECRET_KEY` | Lets the server save orders and requests, and runs the setup commands | **No, private** | Yes |
| `NEXT_PUBLIC_SITE_URL` | Your website's address, used in links and emails | Yes | Yes |
| `NEXT_PUBLIC_SUPABASE_ARTWORK_BUCKET`, `NEXT_PUBLIC_SUPABASE_MEDIA_BUCKET`, `SUPABASE_COMMISSION_BUCKET` | Names of the image folders. Leave them as they are | Names only | No |
| `ADMIN_EMAIL` | The first administrator, used once in step 7 | No | For step 7 |

`.env.local` works too, and wins if both files exist. Keep only one, to avoid confusion. Git ignores both. After any change, stop the website and start it again.

## Step 4. Create the database

1. In Supabase, open **SQL Editor** and start a new query.
2. Open `supabase/setup.sql` in this project, select all of it, copy it and paste it into the editor.
3. Press **Run**. The editor may warn about "destructive" statements, because the script replaces its own rules and triggers. Confirm. If it offers to enable Row Level Security for you, choose to run the query as it is: the script does that itself.
4. You should see **Success. No rows returned**.

If there is an error, nothing has been saved, because the whole script succeeds or fails together. Copy the message exactly and get help before trying anything else.

The script can be run again safely. It keeps your data. It contains the five files in `supabase/migrations`, in order, and then `supabase/seed.sql`. You can also run those one at a time:

| File | Creates |
| --- | --- |
| `20260101000001_schema.sql` | 38 tables and their rules |
| `20260101000002_functions.sql` | Accounts, roles, request limits |
| `20260101000003_commerce.sql` | Orders, stock, custom requests, notifications, reports |
| `20260101000004_rls.sql` | Who may read and change what |
| `20260101000005_storage_realtime.sql` | Image folders and live updates |
| `seed.sql` | Starting settings, delivery charges and WhatsApp messages |

## Step 5. Set up sign-in

**Addresses.** Open **Authentication > URL Configuration**:

- **Site URL**: `http://localhost:3000` for now. Change it to your real address when you publish.
- **Redirect URLs**: add `http://localhost:3000/**`, and later `https://www.yourdomain.com/**`.

**Sign-in rules.** In **Authentication > Sign In / Providers > Email**, keep **Confirm email** on and set the minimum password length to **10**.

**Emails.** Open the email templates under **Authentication > Email** and replace the link in these two. The links then work even when the customer opens the email on a different device.

*Confirm sign up:*

```html
<h2>Confirm your email</h2>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/account">Confirm my account</a></p>
```

*Reset password:*

```html
<h2>Choose a new password</h2>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery">Choose a new password</a></p>
```

> **Important before you open.** Supabase's own email service sends only 2 emails an hour, and only to members of your Supabase team. Real customers will not get their confirmation email until you connect your own sender. [RESEND_SETUP.md](RESEND_SETUP.md), step 5, shows how. Customers can always order without an account.

## Step 6. Check the image folders

Step 4 already made them. Open **Storage** and check that you see:

| Folder (bucket) | Public? | For |
| --- | --- | --- |
| `artwork-images` | Public | Pictures of artwork |
| `website-media` | Public | Banners and studio photographs |
| `commission-references` | **Private** | Photographs customers send with a request |

If one is missing, run `supabase/migrations/20260101000005_storage_realtime.sql` in the SQL Editor. Never make `commission-references` public.

## Step 7. Create the first administrator

In a terminal, in the project folder:

```
npm run admin:create
```

It uses `ADMIN_EMAIL` and asks for a password of at least 10 characters. Press Enter instead to get a random one, shown once. If the address already has an account, that account becomes an administrator and keeps its password.

Signing up on the website always creates an ordinary customer. Later administrators and staff are added in **Dashboard > Team**.

## Step 8. Add the demonstration artwork (optional)

```
npm run supabase:seed
```

This adds 30 or more sample artworks, with collections, offers and banners, all marked as demonstration. It never changes your own artwork, and it is safe to repeat.

- `npm run supabase:seed -- --refresh` puts edited demonstration items back as they were.
- `npm run supabase:seed -- --remove` deletes everything that is marked as demonstration. **Do this before you open the store.** The sample discounts apply to your real artwork too until then.

## Step 9. Check that it works

```
npm run supabase:check
```

This only reads. It lists what is ready, and which step fixes anything that is not. Then:

```
npm run test:live
```

This proves the rules on your real project: customers cannot see each other's orders, two people cannot buy the same piece, live updates arrive. It creates temporary accounts and orders and deletes them all. Run it before you open the store.

Now start the website with `npm run dev`. The shop is at <http://localhost:3000> and the dashboard at <http://localhost:3000/admin/login>.

## Optional: housekeeping on a timer

Orders that nobody confirms release their artwork after 48 hours (you can change this in Settings). The website does this whenever an order is placed or someone uses the dashboard. To have it done on time even when nobody is around, turn on **pg_cron** under **Integrations** and run this in the SQL Editor:

```sql
select cron.schedule('store-maintenance', '*/15 * * * *', 'select private.run_maintenance()');
```

## If something goes wrong

| What you see | What to do |
| --- | --- |
| "Supabase is not configured" | A value from step 3 is missing or misspelt. Restart the website after fixing it |
| "The tables do not exist yet" | Run step 4 |
| "Invalid API key" | Copy the keys again, from the same project as the URL |
| The confirmation email never arrives | See the note in step 5 |
| The email link opens the wrong address | Check **Site URL** in step 5 |
| Images do not show | Check step 6, then run `npm run supabase:seed -- --refresh` |
| The dashboard does not update by itself | Run migration file 5 again. It turns on live updates |
| "That page is for administrators only" | You are signed in as staff. An administrator can change this in Team |
