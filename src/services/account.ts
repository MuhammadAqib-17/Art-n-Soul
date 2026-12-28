import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { artworkImageUrl } from "@/lib/supabase/env";
import { COMMISSION_BUCKET } from "@/lib/supabase/admin";

/** Everything here runs as the signed-in customer; Row Level Security limits it to their rows. */
export const getSavedIds = cache(async (userId: string) => {
  const { data } = await (await createClient()).from("wishlists").select("artwork_id").eq("user_id", userId).order("created_at", { ascending: false });
  return (data ?? []).map((row) => row.artwork_id);
});

export async function getOrders(userId: string) {
  const { data, error } = await (await createClient()).from("orders").select("id, order_number, tracking_token, status, total, created_at, items:order_items(title, image_path)").eq("user_id", userId).order("created_at", { ascending: false }).limit(100);
  return { orders: (data ?? []).map((o) => ({ ...o, items: o.items.map((i) => ({ title: i.title, imageUrl: i.image_path && artworkImageUrl(i.image_path) })) })), failed: Boolean(error) };
}
export async function getRequests(userId: string) {
  const { data, error } = await (await createClient()).from("custom_requests")
    .select("id, reference, artwork_type, artwork_title, dimensions, budget, description, status, agreed_price, delivery_charge, estimated_completion, created_at, images:custom_request_images(storage_path, position)")
    .eq("user_id", userId).order("created_at", { ascending: false }).limit(50);
  return { requests: (data ?? []).map((r) => ({ ...r, images: r.images.sort((a, b) => a.position - b.position).map((i) => i.storage_path) })), failed: Boolean(error) };
}
export async function getAddresses(userId: string) {
  const { data } = await (await createClient()).from("customer_addresses").select("id, label, full_name, phone, city, address, postal_code").eq("user_id", userId).order("created_at").limit(20);
  return data ?? [];
}
export const getNotifications = cache(async (userId: string) => {
  const { data } = await (await createClient()).from("notifications").select("id, title, body, href, created_at, reads:notification_reads(user_id)").eq("user_id", userId).order("created_at", { ascending: false }).limit(60);
  return (data ?? []).map(({ reads, ...n }) => ({ ...n, read: reads.length > 0 }));
});

/** Short-lived links to private images, created as the current user so storage policies decide. */
export async function signReferences(paths: string[]) {
  if (!paths.length) return [];
  const { data } = await (await createClient()).storage.from(COMMISSION_BUCKET).createSignedUrls(paths, 60 * 10);
  return (data ?? []).flatMap((file) => (file.signedUrl ? [{ path: file.path ?? file.signedUrl, url: file.signedUrl }] : []));
}
