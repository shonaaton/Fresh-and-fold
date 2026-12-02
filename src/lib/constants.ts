export const ORDER_STATUSES = ["PICKUP_SCHEDULED", "RECEIVED", "PROCESSING", "READY", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Orders still being worked on (not finished or cancelled). */
export const OPEN_STATUSES = ["PICKUP_SCHEDULED", "RECEIVED", "PROCESSING", "READY", "OUT_FOR_DELIVERY"];
/** Orders whose clothes are not washed yet (used for due / late). */
export const UNFINISHED_STATUSES = ["PICKUP_SCHEDULED", "RECEIVED", "PROCESSING"];

export const INTAKE_MODES = ["WALK_IN", "PICKUP"] as const;
export const RETURN_MODES = ["COLLECT", "DELIVERY"] as const;
export const INTAKE_LABEL: Record<string, string> = { WALK_IN: "Walk-in", PICKUP: "Home pickup" };
export const RETURN_LABEL: Record<string, string> = { COLLECT: "Customer collects", DELIVERY: "Home delivery" };

/** Generic labels (filters, tabs). For a specific order use statusLabel(). */
export const STATUS_LABEL: Record<string, string> = {
  PICKUP_SCHEDULED: "Pickup scheduled",
  RECEIVED: "Received",
  PROCESSING: "Processing",
  READY: "Ready",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Completed",
  CANCELLED: "Cancelled",
};

export const STATUS_STYLE: Record<string, string> = {
  PICKUP_SCHEDULED: "bg-violet-100 text-violet-800",
  RECEIVED: "bg-sky-100 text-sky-800",
  PROCESSING: "bg-amber-100 text-amber-800",
  READY: "bg-emerald-100 text-emerald-800",
  OUT_FOR_DELIVERY: "bg-teal-100 text-teal-800",
  DELIVERED: "bg-slate-200 text-slate-700",
  CANCELLED: "bg-rose-100 text-rose-800",
};

export type OrderMode = { intake?: string | null; returnMode?: string | null };

/** The stages an order goes through, in order, based on how clothes come in and go back. */
export function orderFlow(o: OrderMode): string[] {
  return [
    ...(o.intake === "PICKUP" ? ["PICKUP_SCHEDULED"] : []),
    "RECEIVED",
    "PROCESSING",
    "READY",
    ...(o.returnMode === "DELIVERY" ? ["OUT_FOR_DELIVERY"] : []),
    "DELIVERED",
  ];
}

/** What a stage is called for this particular order. */
export function statusLabel(status: string, o?: OrderMode): string {
  if (!o) return STATUS_LABEL[status] ?? status;
  const home = o.returnMode === "DELIVERY";
  switch (status) {
    case "RECEIVED": return o.intake === "PICKUP" ? "Picked up" : "Received at shop";
    case "READY": return home ? "Ready to deliver" : "Ready for collection";
    case "DELIVERED": return home ? "Delivered" : "Collected";
    default: return STATUS_LABEL[status] ?? status;
  }
}

/** Button text for moving an order INTO this stage. */
export function actionLabel(status: string, o: OrderMode): string {
  switch (status) {
    case "RECEIVED": return o.intake === "PICKUP" ? "Mark picked up" : "Mark received";
    case "PROCESSING": return "Start processing";
    case "READY": return o.returnMode === "DELIVERY" ? "Mark ready to deliver" : "Mark ready for collection";
    case "OUT_FOR_DELIVERY": return "Send out for delivery";
    case "DELIVERED": return o.returnMode === "DELIVERY" ? "Mark delivered" : "Mark collected";
    default: return statusLabel(status, o);
  }
}

/** The stage that comes after the current one, or null when finished / cancelled. */
export function nextStatus(status: string, o: OrderMode): string | null {
  const flow = orderFlow(o);
  const i = flow.indexOf(status);
  return i >= 0 && i < flow.length - 1 ? flow[i + 1] : null;
}

/** id of the Orders-list form that the row checkboxes belong to (they sit outside it, in the table). */
export const BULK_FORM = "bulk-orders";

export const PAYMENT_METHODS = ["CASH", "UPI", "CARD", "BANK"] as const;
export const SERVICE_UNITS = ["piece", "kg", "pair", "set"] as const;
export const EXPENSE_CATEGORIES = ["Rent", "Utilities", "Supplies", "Maintenance", "Transport", "Marketing", "Salary Advance", "Other"] as const;

/** Referral programme: the new customer gets NEW% off their first order, the referrer earns a REWARD% discount for a later order. */
export const REFERRAL_NEW_PERCENT = 15;
export const REFERRAL_REWARD_PERCENT = 10;
