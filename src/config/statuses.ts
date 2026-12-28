import type { OrderStatus, PaymentStatus, RequestStatus } from "@/types/database";

/** Names and allowed next steps. The database enforces the same steps (migration 3). */
export const orderStatusLabels: Record<OrderStatus, string> = {
  pending_confirmation: "Pending confirmation", confirmed: "Confirmed", processing: "Processing", ready_to_dispatch: "Ready to dispatch", dispatched: "Dispatched",
  delivered: "Delivered", cancelled: "Cancelled", returned: "Returned", failed_delivery: "Failed delivery",
};
export const paymentLabels: Record<PaymentStatus, string> = { unpaid: "Unpaid", collected: "Collected", refunded: "Refunded" };
export const requestStatusLabels: Record<RequestStatus, string> = {
  new: "New request", contacted: "Contacted", confirmed: "Confirmed", in_progress: "In progress", artwork_ready: "Artwork ready", completed: "Completed", cancelled: "Cancelled",
};
export const nextOrderStatuses: Record<OrderStatus, OrderStatus[]> = {
  pending_confirmation: ["confirmed", "cancelled"], confirmed: ["processing", "ready_to_dispatch", "cancelled"], processing: ["ready_to_dispatch", "cancelled"],
  ready_to_dispatch: ["dispatched", "delivered", "cancelled"], dispatched: ["delivered", "failed_delivery", "returned"], failed_delivery: ["dispatched", "returned", "cancelled"],
  delivered: ["returned"], cancelled: [], returned: [],
};
export const nextRequestStatuses: Record<RequestStatus, RequestStatus[]> = {
  new: ["contacted", "confirmed", "cancelled"], contacted: ["confirmed", "cancelled"], confirmed: ["in_progress", "artwork_ready", "contacted", "cancelled"],
  in_progress: ["artwork_ready", "cancelled"], artwork_ready: ["in_progress", "completed", "cancelled"], completed: [], cancelled: [],
};
