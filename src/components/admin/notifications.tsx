"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Boxes, Brush, CircleX, Clock, Inbox, Mail, Percent, Settings, ShoppingBag, UserPlus, X, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatDateTime } from "@/lib/format";
import { markRead } from "@/services/actions/commerce";
import type { AdminNotification } from "@/services/admin";
import { Button } from "../ui/button";
import { Sheet } from "../ui/sheet";
import { useToast } from "../ui/toast";
import { AdminEmpty } from "./ui";

/** Two soft notes, made on the spot so there is no sound file to load. */
function chime() {
  try {
    const audio = new AudioContext();
    [660, 880].forEach((pitch, i) => {
      const tone = audio.createOscillator(), volume = audio.createGain(), at = audio.currentTime + i * 0.16;
      tone.frequency.value = pitch;
      volume.gain.setValueAtTime(0.0001, at); volume.gain.exponentialRampToValueAtTime(0.12, at + 0.02); volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);
      tone.connect(volume).connect(audio.destination); tone.start(at); tone.stop(at + 0.55);
    });
    setTimeout(() => void audio.close(), 1200);
  } catch { /* the browser has not allowed sound yet */ }
}

const kindIcons: Record<string, LucideIcon> = { order: ShoppingBag, request: Brush, enquiry: Inbox, cancellation: CircleX, attention: Clock, stock: Boxes, customer: UserPlus, promotion: Percent, email: Mail, system: Settings };
type Row = { id: string; user_id: string | null; title: string };

/**
 * Listens for new rows in Supabase. The database sends only what this person may
 * read. An event is a nudge to reload from the server, never the data itself, so
 * the numbers on screen always match the database.
 */
export function useLiveUpdates(sound: boolean) {
  const router = useRouter();
  const toast = useToast();
  const [live, setLive] = useState(false);
  const latest = useRef({ sound, toast, router });
  useEffect(() => { latest.current = { sound, toast, router }; });

  useEffect(() => {
    const db = createClient();
    const seen = new Set<string>();
    let reload: ReturnType<typeof setTimeout> | undefined, retry: ReturnType<typeof setTimeout> | undefined;
    let channel: ReturnType<typeof db.channel> | undefined;
    let dropped = false, stopped = false, tries = 0;
    const refresh = () => { clearTimeout(reload); reload = setTimeout(() => latest.current.router.refresh(), 500); };

    function connect() {
      channel = db.channel(`dashboard-${Math.random().toString(36).slice(2)}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications" }, ({ new: row }) => {
          const n = row as Row;
          if (n.user_id !== null || seen.has(n.id)) return;
          seen.add(n.id);
          latest.current.toast(n.title);
          if (latest.current.sound) chime();
          refresh();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, refresh)
        .on("postgres_changes", { event: "*", schema: "public", table: "custom_requests" }, refresh)
        .on("postgres_changes", { event: "*", schema: "public", table: "contact_enquiries" }, refresh)
        .subscribe((status) => {
          if (stopped) return;
          if (status === "SUBSCRIBED") {
            setLive(true); tries = 0;
            if (dropped) refresh(); // Catch up on whatever arrived while disconnected.
            dropped = false;
          } else {
            setLive(false); dropped = true;
            const old = channel;
            clearTimeout(retry);
            retry = setTimeout(() => { if (old) void db.removeChannel(old); connect(); }, Math.min(30_000, 2000 * 2 ** tries++));
          }
        });
    }
    void db.auth.getSession().then(async ({ data }) => { if (stopped) return; await db.realtime.setAuth(data.session?.access_token ?? null); if (!stopped) connect(); });
    // Phones pause pages in the background, so look again on return.
    let hiddenAt = 0;
    const visible = () => { if (document.hidden) hiddenAt = Date.now(); else if (hiddenAt && Date.now() - hiddenAt > 20_000) refresh(); };
    document.addEventListener("visibilitychange", visible);
    return () => {
      stopped = true; clearTimeout(reload); clearTimeout(retry);
      document.removeEventListener("visibilitychange", visible);
      if (channel) void db.removeChannel(channel);
    };
  }, []);
  return live;
}

export function NotificationBell({ items, unread, live }: { items: AdminNotification[]; unread: number; live: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} className="relative grid size-11 place-items-center rounded-xl transition-colors lg:hover:bg-linen">
        <Bell className="size-5.5" strokeWidth={1.6} aria-hidden />
        {unread > 0 && <span data-testid="unread" className="absolute right-0.5 top-0.5 min-w-4.5 rounded-full bg-madder px-1 text-center text-[0.6875rem] font-semibold leading-4.5 text-white">{unread > 99 ? "99+" : unread}</span>}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} side="right" label="Notifications" className="flex flex-col bg-card text-ink">
        <div className="flex items-center justify-between py-3 pl-5 pr-3"><div><h2 className="text-xl">Notifications</h2><p className="flex items-center gap-1.5 text-[0.8125rem] text-umber"><span className={`size-1.5 rounded-full ${live ? "bg-leaf" : "bg-[#c98a2b]"}`} aria-hidden />{live ? "Live" : "Connecting"}</p></div><button type="button" onClick={() => setOpen(false)} aria-label="Close notifications" className="grid size-11 place-items-center rounded-lg hover:bg-linen"><X className="size-5" /></button></div>
        <div className="flex-1 overflow-y-auto border-t border-line"><NotificationList items={items} onOpen={() => setOpen(false)} /></div>
        <div className="flex items-center justify-between gap-3 border-t border-line p-4"><MarkAll disabled={!unread} /><Link href="/admin/notifications" onClick={() => setOpen(false)} className="text-sm font-semibold text-brass hover:text-ink">See all</Link></div>
      </Sheet>
    </>
  );
}

export function MarkAll({ disabled }: { disabled: boolean }) {
  const [pending, start] = useTransition();
  return <Button size="sm" variant="outline" disabled={disabled} pending={pending} onClick={() => start(async () => { await markRead("all"); })}>Mark all as read</Button>;
}

export function NotificationList({ items, onOpen }: { items: AdminNotification[]; onOpen?: () => void }) {
  const [pending, start] = useTransition();
  if (!items.length) return <AdminEmpty>Nothing here yet.</AdminEmpty>;
  return (
    <ul className="divide-y divide-line" aria-busy={pending}>
      {items.map((n) => { const Icon = kindIcons[n.kind] ?? Bell; return (
        <li key={n.id} className={`relative flex items-start gap-3 py-3.5 pl-5 pr-3 transition-colors hover:bg-linen/60 ${n.read ? "" : "bg-glow/12"}`}>
          <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-full ${n.read ? "bg-linen text-umber" : "bg-wall text-glow"}`}><Icon className="size-4.5" strokeWidth={1.7} /></span>
          <span className="min-w-0 flex-1">
            <Link href={n.href.startsWith("/admin") ? n.href : "/admin/notifications"} className={`after:absolute after:inset-0 ${n.read ? "font-medium" : "font-semibold"}`} onClick={() => { onOpen?.(); if (!n.read) start(async () => { await markRead([n.id]); }); }}>{n.title}{!n.read && <span className="sr-only"> (unread)</span>}</Link>
            {n.body && <span className="block text-sm text-umber">{n.body}</span>}<span className="block text-[0.8125rem] text-umber">{formatDateTime(n.created_at)}</span>
          </span>
          <button type="button" onClick={() => start(async () => { await markRead([n.id], !n.read); })} className="relative z-10 min-h-11 shrink-0 px-2 text-[0.8125rem] text-umber underline-offset-4 hover:text-ink hover:underline">{n.read ? "Mark unread" : "Mark read"}</button>
        </li>
      ); })}
    </ul>
  );
}
