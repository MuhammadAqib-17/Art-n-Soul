# The dashboard as an app, with alerts on your phone

The dashboard can be installed on a phone or computer and can alert you to new orders even when it is closed. Customers are not affected: only the dashboard can be installed.

Alerts *inside* the open dashboard need no setup beyond Supabase. This guide adds alerts that arrive in the background.

## The switch

```
PUSH_NOTIFICATIONS_ENABLED=true
```

| Value | What happens |
| --- | --- |
| `true`, or no line at all | Background alerts work once the keys from step 1 are filled in. Until then the dashboard says that they are missing |
| `false` | No alerts are sent and no new devices are signed up. Devices already signed up are remembered |

Either way, the dashboard can be installed (step 3) and live updates inside it keep working. Emails have a switch of their own ([RESEND_SETUP.md](RESEND_SETUP.md)). None of the three depends on another.

## What you need

- The website on a real **https** address. Phones refuse alerts from any other address. The one exception is `http://localhost:3000` in a browser on the same computer, which is good for a first test.
- On iPhone and iPad: iOS 16.4 or later, and the app must be installed first.

## Step 1. Make the keys

These keys (called VAPID keys) prove to Apple, Google and Mozilla that the alerts come from you. They are free and need no account. In a terminal, in the project folder:

```
npx web-push generate-vapid-keys
```

It prints a **Public Key** and a **Private Key**. Copy both.

Do this **once**. If you change the keys later, every device has to turn alerts on again.

## Step 2. Fill in the environment file

```
PUSH_NOTIFICATIONS_ENABLED=true
NEXT_PUBLIC_VAPID_PUBLIC_KEY="the Public Key"
VAPID_PRIVATE_KEY="the Private Key"
VAPID_SUBJECT="mailto:you@example.com"
```

| Variable | Purpose | Where it comes from | Private? |
| --- | --- | --- | --- |
| `PUSH_NOTIFICATIONS_ENABLED` | Switches background alerts on or off | `true` or `false` | No |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Browsers use it to accept your alerts | Step 1 | No |
| `VAPID_PRIVATE_KEY` | Signs each alert | Step 1 | **Yes** |
| `VAPID_SUBJECT` | How a push service can reach you about a problem. Begins with `mailto:` or `https://` | Your own address | No |

Restart the website. On a published site, build it again, because the public key is built into the pages.

## Step 3. Install the app

Sign in to the dashboard on the device and open **Install and alerts**.

- **Android, Chrome or Edge:** press **Install**. If there is no button, use the browser menu and **Add to home screen**.
- **iPhone or iPad:** open the dashboard in **Safari**, tap **Share**, then **Add to Home Screen**. Then open it from the new icon.
- **Computer:** press **Install**, or the install icon in the address bar.

## Step 4. Turn on alerts

In the installed app, open **Install and alerts**, press the button to turn alerts on, and choose **Allow**. Then press **Send a test**. Repeat on each device, with each person signed in to their own account.

On the same page, everyone chooses what they want to be alerted about.

## Good to know

- Alerts never contain a customer's name, phone number or address, because they show on a locked screen.
- Signing out turns alerts off on that device.
- Without a connection the app shows a plain "you are offline" page. It deliberately stores no orders or customer details on the device.
- After an update, the app offers a **new version**. Press **Update**.
- Results are listed in **Email and push logs**. "Accepted by the push service" means it was handed over, not that the phone has shown it.

| Problem | What to do |
| --- | --- |
| "Notifications are blocked" | Allow them for the site in the browser or phone settings, then reload |
| "This browser cannot receive alerts" on iPhone | Install the app, then open it from the home screen |
| The test works, but alerts come late | Turn off battery saving for the browser or app |
| "Device no longer registered" | Turn alerts off and on again on that device |
