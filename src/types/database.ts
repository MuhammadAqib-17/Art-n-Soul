/**
 * Database types matching supabase/migrations. Regenerate from the live project with:
 *   npx supabase gen types typescript --project-id <ref> --schema public
 */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Availability = "available" | "reserved" | "sold";
export type EnquiryStatus = "new" | "in_progress" | "closed";
export type GallerySection = "artist" | "studio" | "process" | "commission";
export type AppRole = "customer" | "staff" | "admin";
export type ArtworkKind = "original" | "reproduction";
export type OrderStatus = "pending_confirmation" | "confirmed" | "processing" | "ready_to_dispatch" | "dispatched" | "delivered" | "cancelled" | "returned" | "failed_delivery";
export type PaymentStatus = "unpaid" | "collected" | "refunded";
export type RequestStatus = "new" | "contacted" | "confirmed" | "in_progress" | "artwork_ready" | "completed" | "cancelled";
export type OfferKind = "percentage" | "amount" | "free_delivery";
export type OfferScope = "store" | "category" | "collection" | "artwork";
export type NotificationKind = "order" | "request" | "enquiry" | "cancellation" | "customer" | "stock" | "attention" | "promotion" | "email" | "system";

type Rel<Name extends string, Col extends string, To extends string, ToCol extends string = "id", One extends boolean = false> = {
  foreignKeyName: Name;
  columns: [Col];
  isOneToOne: One;
  referencedRelation: To;
  referencedColumns: [ToCol];
};
type Table<Row, Required extends keyof Row, ReadOnly extends keyof Row = never, R extends unknown[] = []> = {
  Row: Row;
  Insert: Pick<Row, Required> & Partial<Omit<Row, Required | ReadOnly>>;
  Update: Partial<Omit<Row, ReadOnly>>;
  Relationships: R;
};

type Stamps = { created_at: string; updated_at: string };

export type Database = {
  public: {
    Tables: {
      profiles: Table<Stamps & { id: string; email: string; full_name: string; phone: string | null; city: string | null }, "id" | "email">;
      user_roles: Table<{ user_id: string; role: AppRole; created_at: string }, "user_id">;
      categories: Table<
        Stamps & { id: string; slug: string; name: string; description: string; image_path: string | null; position: number; is_published: boolean; is_demo: boolean },
        "slug" | "name"
      >;
      collections: Table<
        Stamps & {
          id: string; slug: string; name: string; subtitle: string; description: string; image_path: string | null;
          position: number; is_featured: boolean; is_published: boolean; is_demo: boolean;
        },
        "slug" | "name"
      >;
      artworks: Table<
        Stamps & {
          id: string; slug: string; title: string; description: string; price: number; availability: Availability;
          sku: string | null; short_description: string; sale_price: number | null; kind: ArtworkKind; stock_quantity: number; reserved_quantity: number;
          on_hold: boolean; frame_details: string; is_new_arrival: boolean; seo_title: string; seo_description: string;
          category_id: string; medium: string; surface: string; width_cm: number; height_cm: number; is_framed: boolean;
          is_featured: boolean; is_published: boolean; is_demo: boolean; search_text: string | null;
        },
        "slug" | "title" | "price" | "category_id" | "width_cm" | "height_cm",
        "search_text" | "availability" | "reserved_quantity",
        [Rel<"artworks_category_id_fkey", "category_id", "categories">]
      >;
      artwork_images: Table<
        {
          id: string; artwork_id: string; storage_path: string; alt: string; width: number; height: number;
          position: number; credit: string | null; source_url: string | null; created_at: string;
        },
        "artwork_id" | "storage_path" | "width" | "height",
        never,
        [Rel<"artwork_images_artwork_id_fkey", "artwork_id", "artworks">]
      >;
      artwork_collections: Table<
        { artwork_id: string; collection_id: string },
        "artwork_id" | "collection_id",
        never,
        [
          Rel<"artwork_collections_artwork_id_fkey", "artwork_id", "artworks">,
          Rel<"artwork_collections_collection_id_fkey", "collection_id", "collections">,
        ]
      >;
      gallery_images: Table<
        Stamps & {
          id: string; section: GallerySection; storage_path: string; alt: string; caption: string; width: number; height: number;
          position: number; credit: string | null; source_url: string | null; is_published: boolean; is_demo: boolean;
        },
        "storage_path" | "width" | "height"
      >;
      wishlists: Table<
        { user_id: string; artwork_id: string; created_at: string },
        "user_id" | "artwork_id",
        never,
        [Rel<"wishlists_artwork_id_fkey", "artwork_id", "artworks">]
      >;
      contact_enquiries: Table<
        Stamps & {
          id: string; artwork_id: string | null; full_name: string; email: string | null; phone: string; subject: string;
          message: string; status: EnquiryStatus; admin_note: string;
        },
        "full_name" | "phone" | "message",
        never,
        [Rel<"contact_enquiries_artwork_id_fkey", "artwork_id", "artworks">]
      >;
      customers: Table<Stamps & { id: string; user_id: string | null; full_name: string; phone: string; email: string | null; city: string; address: string }, "full_name" | "phone">;
      customer_addresses: Table<
        Stamps & { id: string; user_id: string; label: string; full_name: string; phone: string; city: string; address: string; postal_code: string },
        "user_id" | "full_name" | "phone" | "city" | "address"
      >;
      custom_requests: Table<
        Stamps & {
          id: string; reference: string; user_id: string | null; customer_id: string | null; artwork_id: string | null; artwork_title: string;
          full_name: string; phone: string; email: string | null; artwork_type: string; description: string; dimensions: string; medium: string;
          budget: string; needed_by: string | null; status: RequestStatus; agreed_price: number | null; delivery_charge: number | null;
          estimated_completion: string | null; cancel_reason: string; idempotency_key: string;
        },
        "reference" | "full_name" | "phone" | "artwork_type" | "description" | "idempotency_key",
        never,
        [Rel<"custom_requests_artwork_id_fkey", "artwork_id", "artworks">, Rel<"custom_requests_customer_id_fkey", "customer_id", "customers">]
      >;
      custom_request_images: Table<
        { id: string; request_id: string; storage_path: string; position: number; created_at: string }, "request_id" | "storage_path", never,
        [Rel<"custom_request_images_request_id_fkey", "request_id", "custom_requests">]
      >;
      custom_request_status_history: Table<
        { id: string; request_id: string; status: RequestStatus; note: string; changed_by: string | null; created_at: string }, "request_id" | "status", never,
        [Rel<"custom_request_status_history_request_id_fkey", "request_id", "custom_requests">]
      >;
      discounts: Table<
        Stamps & {
          id: string; name: string; badge: string; kind: OfferKind; value: number; scope: OfferScope; category_id: string | null; collection_id: string | null;
          artwork_id: string | null; min_order: number; starts_at: string | null; ends_at: string | null; is_active: boolean; is_demo: boolean;
        },
        "name" | "kind"
      >;
      coupons: Table<
        Stamps & {
          id: string; code: string; description: string; kind: OfferKind; value: number; min_order: number; max_discount: number | null; usage_limit: number | null;
          per_customer_limit: number | null; combines: boolean; starts_at: string | null; ends_at: string | null; is_active: boolean; is_demo: boolean;
        },
        "code" | "kind"
      >;
      orders: Table<
        Stamps & {
          id: string; order_number: string; tracking_token: string; user_id: string | null; customer_id: string | null; custom_request_id: string | null;
          source: "website" | "manual" | "custom_request"; idempotency_key: string; full_name: string; phone: string; email: string | null; city: string; address: string;
          postal_code: string; delivery_instructions: string; customer_note: string; self_pickup: boolean; subtotal: number; discount_total: number; coupon_id: string | null;
          coupon_code: string | null; coupon_discount: number; delivery_charge: number; total: number; status: OrderStatus; payment_method: string; payment_status: PaymentStatus;
          collected_at: string | null; courier_name: string; tracking_number: string; tracking_url: string; delivery_estimate: string; cancel_reason: string;
          reserved_until: string | null; delivered_at: string | null;
        },
        "order_number" | "idempotency_key" | "full_name" | "phone" | "city" | "address" | "subtotal",
        "total",
        [Rel<"orders_customer_id_fkey", "customer_id", "customers">, Rel<"orders_custom_request_id_fkey", "custom_request_id", "custom_requests">]
      >;
      order_items: Table<
        {
          id: string; order_id: string; artwork_id: string | null; title: string; sku: string; image_path: string | null; details: string;
          quantity: number; list_price: number; unit_price: number; line_total: number;
        },
        "order_id" | "title" | "quantity" | "list_price" | "unit_price",
        "line_total",
        [Rel<"order_items_order_id_fkey", "order_id", "orders">, Rel<"order_items_artwork_id_fkey", "artwork_id", "artworks">]
      >;
      order_status_history: Table<
        { id: string; order_id: string; status: OrderStatus; note: string; changed_by: string | null; created_at: string }, "order_id" | "status", never,
        [Rel<"order_status_history_order_id_fkey", "order_id", "orders">]
      >;
      coupon_usage: Table<{ id: string; coupon_id: string; order_id: string; phone: string; created_at: string }, "coupon_id" | "order_id" | "phone", never, [Rel<"coupon_usage_coupon_id_fkey", "coupon_id", "coupons">]>;
      inventory_movements: Table<
        { id: string; artwork_id: string; order_id: string | null; stock_change: number; reserved_change: number; stock_after: number; reason: string; created_by: string | null; created_at: string },
        "artwork_id" | "stock_after", never, [Rel<"inventory_movements_artwork_id_fkey", "artwork_id", "artworks">]
      >;
      internal_notes: Table<{ id: string; entity: "order" | "request" | "customer"; entity_id: string; body: string; author_id: string | null; author_name: string; created_at: string }, "entity" | "entity_id" | "body">;
      banners: Table<
        Stamps & {
          id: string; placement: "hero" | "promo" | "offers"; heading: string; body: string; cta_label: string; cta_href: string; image_path: string | null; mobile_image_path: string | null;
          alt: string; position: number; starts_at: string | null; ends_at: string | null; is_active: boolean; is_demo: boolean;
        },
        "heading"
      >;
      homepage_sections: Table<Stamps & { key: string; heading: string; body: string; position: number; is_visible: boolean }, "key">;
      faqs: Table<Stamps & { id: string; topic: string; question: string; answer: string; position: number; is_published: boolean }, "topic" | "question" | "answer">;
      message_templates: Table<Stamps & { key: string; label: string; used_for: "order" | "request" | "customer"; body: string; position: number }, "key" | "label" | "used_for" | "body">;
      delivery_zones: Table<Stamps & { id: string; name: string; charge: number; estimate: string; position: number; is_active: boolean }, "name" | "charge">;
      delivery_rates: Table<Stamps & { id: string; zone_id: string; city: string; charge: number | null }, "zone_id" | "city", never, [Rel<"delivery_rates_zone_id_fkey", "zone_id", "delivery_zones">]>;
      notifications: Table<
        { id: string; user_id: string | null; kind: NotificationKind; title: string; body: string; href: string; dedupe_key: string; pushed_at: string | null; created_at: string },
        "kind" | "title" | "dedupe_key"
      >;
      notification_reads: Table<{ notification_id: string; user_id: string; read_at: string }, "notification_id" | "user_id", never, [Rel<"notification_reads_notification_id_fkey", "notification_id", "notifications">]>;
      notification_preferences: Table<{ user_id: string; push_kinds: string[]; sound: boolean; updated_at: string }, "user_id">;
      push_subscriptions: Table<
        Stamps & { id: string; user_id: string; endpoint: string; p256dh: string; auth: string; device: string; is_active: boolean; last_used_at: string | null },
        "user_id" | "endpoint" | "p256dh" | "auth"
      >;
      notification_delivery_logs: Table<
        { id: string; notification_id: string | null; subscription_id: string | null; device: string; status: "sent" | "expired" | "failed"; error: string; created_at: string },
        "status", never, [Rel<"notification_delivery_logs_notification_id_fkey", "notification_id", "notifications">]
      >;
      email_logs: Table<
        Stamps & { id: string; template: string; entity_id: string | null; recipient: string; subject: string; status: "queued" | "sent" | "failed" | "skipped"; provider_id: string | null; error: string; attempts: number; dedupe_key: string },
        "template" | "recipient" | "dedupe_key"
      >;
      activity_logs: Table<{ id: string; actor_id: string | null; actor_email: string; action: string; entity: string; entity_id: string; summary: string; created_at: string }, "action" | "entity">;
      website_settings: Table<Stamps & { key: string; value: Json }, "key" | "value">;
      rate_limits: Table<{ key: string; hits: number; resets_at: string }, "key" | "resets_at">;
    };
    Views: Record<never, never>;
    Functions: {
      check_rate_limit: { Args: { p_key: string; p_limit: number; p_window_seconds: number }; Returns: boolean };
      create_order: { Args: { p: Json }; Returns: Json };
      create_custom_request: { Args: { p: Json }; Returns: Json };
      convert_custom_request: { Args: { p_request: string; p: Json }; Returns: Json };
      set_order_status: { Args: { p_order: string; p_status: OrderStatus; p_reason?: string }; Returns: undefined };
      set_payment_status: { Args: { p_order: string; p_status: PaymentStatus }; Returns: undefined };
      set_request_status: { Args: { p_request: string; p_status: RequestStatus; p_reason?: string }; Returns: undefined };
      set_user_role: { Args: { p_user: string; p_role: AppRole }; Returns: undefined };
      save_push_subscription: { Args: { p_endpoint: string; p_p256dh: string; p_auth: string; p_device: string }; Returns: string };
      run_maintenance: { Args: Record<never, never>; Returns: undefined };
      dashboard_stats: { Args: { p_days: number }; Returns: Json };
    };
    Enums: { app_role: AppRole; artwork_availability: Availability; enquiry_status: EnquiryStatus; gallery_section: GallerySection };
    CompositeTypes: Record<never, never>;
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];
export type TablesInsert<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Insert"];
