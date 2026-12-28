# Setting up email with Resend

Resend sends the store's own emails: orders, custom requests and messages. **The store works without it.** Orders and requests are always saved first and appear in the dashboard.

## Email is off until you switch it on

One line in the environment file decides:

```
RESEND_EMAIL_ENABLED=false
```

| Value | What happens |
| --- | --- |
| `false`, or no line at all | No email is sent, logged or kept for later. The three Resend values below can stay empty. The dashboard says "Email notifications are disabled." |
| `true` | Emails go out as described here. If a value is missing, **Email and push logs** names it, and each email is listed there as "Not sent", so you can send it once the value is filled in |

Orders placed while email is off are not written about later, with one exception: if you switch it on within a day of an order being cancelled automatically, that cancellation email goes out.

This switch does not change live updates in the dashboard, alerts to your phone, or the account emails that Supabase sends.

To switch email on, follow the steps below.

You need a domain name that you own, such as `yourstore.com`. A Gmail or Hotmail address cannot be used as the sender.

## Step 1. Create an account

Sign up at [resend.com](https://resend.com), ideally with the address where you want to receive orders.

## Step 2. Verify your domain

1. In Resend, open **Domains > Add domain** and enter your domain.
2. Resend shows a few DNS records. Add each one where you bought the domain, exactly as shown. The names matter: they usually belong to a subdomain called `send`, not to the main domain.
3. Press **Verify**. It often takes about 15 minutes, and occasionally up to 72 hours.

**To try it before your domain is ready**, use `onboarding@resend.dev` as the sender. Resend then delivers only to the address you signed up with, so customers get nothing.

## Step 3. Create a key

Open **API Keys > Create API key**. Choose **Sending access** if you only need sending. The key begins with `re_` and is shown once, so copy it straight into the environment file.

## Step 4. Fill in the environment file

```
RESEND_EMAIL_ENABLED=true
RESEND_API_KEY="re_..."
RESEND_FROM_EMAIL="Art n Soul <orders@yourstore.com>"
ADMIN_NOTIFICATION_EMAIL="you@example.com"
```

| Variable | Purpose | Where it comes from | Private? |
| --- | --- | --- | --- |
| `RESEND_EMAIL_ENABLED` | Switches email on or off | `true` or `false` | No |
| `RESEND_API_KEY` | Allows the store to send | Step 3 | **Yes** |
| `RESEND_FROM_EMAIL` | The sender customers see. The part after `@` must be your verified domain | You choose it | No |
| `ADMIN_NOTIFICATION_EMAIL` | Who hears about new orders, requests, messages and cancellations | Your own address | No |

Restart the website. Then open **Dashboard > Email and push logs** and press **Send a test to ...**. It goes to the address you are signed in with. Check that it really arrives, and look in the spam folder too.

Replies from customers go to the email address in **Dashboard > Settings > Contact**, if you have filled one in.

## Step 5. Use the same sender for account emails

Confirmation and password emails come from Supabase, not from the store. Supabase's own service sends only 2 an hour, and only to your team, so connect Resend there as well:

1. In Supabase, open **Authentication > Email > SMTP Settings** and turn on custom SMTP.
2. Fill in:

| Field | Value |
| --- | --- |
| Sender email | An address on your verified domain, such as `hello@yourstore.com` |
| Sender name | `Art n Soul` |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | A Resend API key. A second key, only for this, is best |

3. Supabase then allows about 30 account emails an hour. You can raise this in **Authentication > Rate Limits**.
4. Sign up on the website with an address that is not in your Supabase team, and check that the email arrives and its link works.

## Which emails are sent

| Email | To | When |
| --- | --- | --- |
| New order | You | A customer orders |
| New custom artwork request | You | A request is sent |
| New contact enquiry | You | The contact form is used |
| Order cancelled | You | Someone cancels, or an order was not confirmed in time |
| Order received | Customer | They order, or you add an order for them |
| Order confirmed, dispatched, delivered | Customer | You change the status |
| Order cancelled | Customer | The order is cancelled. **It includes the reason you typed**, so write it for them to read |
| Custom request received | Customer | They send a request |

Customers only get email if they gave an address. You can switch the emails to you and to customers on and off in **Dashboard > Settings**.

The name, tagline and website address come from the brand settings in the environment file. The logo is `public/brand/logo-email.png`. Email programs load it from your website, so it only appears once `NEXT_PUBLIC_SITE_URL` is your real https address. Until then they show the store's name.

## When an email fails

- It is tried up to three times. The order is never affected.
- The logs page shows what Resend answered, with a **Send again** button. It also appears for emails that were interrupted for more than 15 minutes.
- The same email about the same order cannot go out twice.
- "Accepted by Resend" means that Resend took the email, not that it reached the inbox. Resend's own **Emails** page shows delivery and bounces.

| Message | Meaning |
| --- | --- |
| "You can only send testing emails to your own email address" | The sender is still `onboarding@resend.dev`. Finish step 2 |
| "The domain is not verified" | The part after `@` in `RESEND_FROM_EMAIL` does not match a verified domain |
| "API key is invalid" | Copy the key again and restart the website |
