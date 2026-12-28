"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { savePreferences, sendTestPush } from "@/services/actions/commerce";
import type { NotificationKind } from "@/types/database";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/field";
import { useToast } from "../ui/toast";
import { useAction } from "./controls";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** The browser offers installation once, possibly before the settings page opens, so the offer is kept here. */
let offer: InstallEvent | null = null;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
const useOffer = () => useSyncExternalStore(subscribe, () => offer, () => null);

const subscribeOnline = (l: () => void) => { addEventListener("online", l); addEventListener("offline", l); return () => { removeEventListener("online", l); removeEventListener("offline", l); }; };
const supported = () => "serviceWorker" in navigator;

/** Registers the service worker and offers new versions. Mounted once, in the dashboard only. */
export function AppRuntime() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  useEffect(() => {
    const onOffer = (event: Event) => { event.preventDefault(); offer = event as InstallEvent; tell(); };
    const onInstalled = () => { offer = null; tell(); };
    addEventListener("beforeinstallprompt", onOffer); addEventListener("appinstalled", onInstalled);
    if (supported()) {
      navigator.serviceWorker.register("/sw.js", { scope: "/admin", updateViaCache: "none" }).then((registration) => {
        const ready = () => { if (registration.waiting && navigator.serviceWorker.controller) setWaiting(registration.waiting); };
        ready();
        registration.addEventListener("updatefound", () => registration.installing?.addEventListener("statechange", ready));
      }).catch(() => {});
    }
    return () => { removeEventListener("beforeinstallprompt", onOffer); removeEventListener("appinstalled", onInstalled); };
  }, []);
  if (!waiting) return null;
  return (
    <div role="status" className="fixed inset-x-4 bottom-20 z-40 mx-auto flex max-w-md items-center justify-between gap-4 rounded-xl bg-wall-deep py-2 pl-4 pr-2 text-sm text-paper shadow-panel lg:bottom-6">
      A new version of the dashboard is ready.
      <Button size="sm" variant="paper" onClick={() => { navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true }); waiting.postMessage("activate"); }}>Update</Button>
    </div>
  );
}

export function OfflineNotice() {
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  if (online) return null;
  return <p role="alert" className="sticky top-15 z-20 bg-madder px-4 py-2.5 text-center text-sm text-white lg:top-16">You are offline. What you see may be out of date, and changes cannot be saved.</p>;
}

const registration = async () => (supported() ? (await navigator.serviceWorker.getRegistration("/admin")) ?? null : null);
const currentSubscription = async () => (await (await registration())?.pushManager?.getSubscription()) ?? null;

/** Called on sign out: the next person on this device must not get the last person's alerts. */
export async function forgetDevice() {
  try {
    const subscription = await currentSubscription();
    if (!subscription) return;
    await fetch("/api/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: subscription.endpoint }) });
    await subscription.unsubscribe();
  } catch { /* signing out matters more */ }
}

const deviceName = () => {
  const ua = navigator.userAgent;
  const system = /iPhone|iPad/.test(ua) ? "iPhone or iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac/.test(ua) ? "Mac" : "Computer";
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox/.test(ua) ? "Firefox" : /Chrome/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "browser";
  return `${browser} on ${system}`;
};

const never = () => () => {};
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const isApple = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export function InstallApp({ brandName }: { brandName: string }) {
  const event = useOffer();
  const installed = useSyncExternalStore(never, isStandalone, () => false);
  const apple = useSyncExternalStore(never, isApple, () => false);
  if (installed) return <p className="font-medium text-[#24573b]">You are using the installed app.</p>;
  return (
    <div className="grid gap-4">
      <p className="max-w-[64ch] text-umber">Installed, the dashboard opens from its own icon like any other app, on a phone or a computer. It is the same dashboard and needs an internet connection.</p>
      {event ? <div><Button onClick={async () => { await event.prompt(); await event.userChoice; offer = null; tell(); }}>Install the {brandName} dashboard</Button></div> : (
        <div className="rounded-xl bg-linen/70 px-5 py-4 text-[0.9375rem]">
          {apple ? <><p className="font-medium">On iPhone or iPad</p><ol className="mt-1.5 list-decimal space-y-1 pl-5"><li>Open this page in Safari.</li><li>Tap the Share button.</li><li>Choose Add to Home Screen, then Add.</li><li>Open the dashboard from the new icon. Notifications only work from there.</li></ol></>
            : <><p className="font-medium">No install button from your browser?</p><p className="mt-1">In Chrome or Edge, open the browser menu and choose Install or Add to home screen. If it is missing, the app may already be installed, or the site is not on a secure https address yet.</p></>}
        </div>
      )}
    </div>
  );
}

const toKey = (text: string) => { const raw = atob((text + "=".repeat((4 - (text.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(raw, (c) => c.charCodeAt(0)); };

export function PushControls({ vapidKey, enabled, configured }: { vapidKey: string; enabled: boolean; configured: boolean }) {
  const [state, setState] = useState<"loading" | "unsupported" | "blocked" | "off" | "on">("loading");
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const test = useAction();
  useEffect(() => {
    let gone = false;
    void (async () => {
      const possible = supported() && "PushManager" in window && "Notification" in window;
      const next = !possible ? "unsupported" : Notification.permission === "denied" ? "blocked" : (await currentSubscription()) ? "on" : "off";
      if (!gone) setState(next);
    })();
    return () => { gone = true; };
  }, []);

  async function enable() {
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") { setState(permission === "denied" ? "blocked" : "off"); return; }
      const worker = await registration();
      if (!worker) throw new Error("The app part of the dashboard has not started. Reload the page and try again.");
      const subscription = (await worker.pushManager.getSubscription()) ?? (await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(vapidKey) }));
      const { endpoint, keys } = subscription.toJSON();
      const res = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint, keys, device: deviceName() }) });
      const answer = (await res.json()) as { registered?: boolean; message?: string };
      if (!answer.registered) { await subscription.unsubscribe(); if (!res.ok) throw new Error(answer.message); toast(answer.message ?? "Alerts are off"); return; }
      setState("on"); toast("This device will now get alerts");
    } catch (error) {
      toast((error as Error).message || "Notifications could not be turned on.", "error");
    } finally { setBusy(false); }
  }
  async function disable() { setBusy(true); await forgetDevice(); setState("off"); setBusy(false); toast("Alerts are off on this device"); }

  if (!enabled) return <p className="text-umber">Push notifications are disabled. Alerts inside the open dashboard still work, and so does installing it.</p>;
  if (!configured) return <p className="text-umber">Push alerts need VAPID keys in the environment file. PWA_SETUP.md explains how to make them. Alerts inside the dashboard work without them.</p>;
  if (state === "loading") return <p className="text-umber">Checking this device…</p>;
  if (state === "unsupported") return <p className="text-umber">This browser cannot receive alerts. On iPhone or iPad, install the app first and open it from the home screen. The website must also be on a secure https address.</p>;
  if (state === "blocked") return <p className="text-umber">Notifications are blocked for this site. Allow them in the browser’s site settings, then reload this page.</p>;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="mr-3">{state === "on" ? "Alerts are on for this device." : "Alerts are off on this device."}</p>
      {state === "on" ? <><Button size="sm" pending={test.pending} onClick={() => test.perform(sendTestPush)}>Send a test</Button><Button size="sm" variant="outline" pending={busy} onClick={() => void disable()}>Turn off</Button></> : <Button size="sm" pending={busy} onClick={() => void enable()}>Turn on alerts</Button>}
    </div>
  );
}

const kinds: [NotificationKind, string][] = [
  ["order", "New orders"], ["request", "New custom requests"], ["enquiry", "New enquiries"], ["cancellation", "Cancelled orders"], ["attention", "Requests waiting too long"],
  ["stock", "Low stock and sold out"], ["customer", "New accounts"], ["promotion", "Offers ending"], ["email", "Emails that failed"], ["system", "Dashboard changes"],
];
export function PreferencesForm({ preferences }: { preferences: { push_kinds: string[]; sound: boolean } }) {
  const { pending, perform } = useAction();
  return (
    <form onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.currentTarget); perform(() => savePreferences({ sound: form.has("sound"), push_kinds: form.getAll("kind") })); }}>
      <fieldset><legend className="mb-1 font-semibold">Send an alert to my devices for</legend><div className="grid sm:grid-cols-2">{kinds.map(([value, label]) => <Checkbox key={value} name="kind" value={value} label={label} defaultChecked={preferences.push_kinds.includes(value)} className="!min-h-10 !py-1.5" />)}</div></fieldset>
      <Checkbox name="sound" label="Play a sound while the dashboard is open" defaultChecked={preferences.sound} className="mt-3 border-t border-line pt-4" />
      <Button type="submit" size="sm" pending={pending} className="mt-3">Save preferences</Button>
    </form>
  );
}
