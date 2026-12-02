export const ORDER_STATUSES = ["RECEIVED", "PROCESSING", "READY", "DELIVERED", "CANCELLED"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STATUS_LABEL: Record<string, string> = {
  RECEIVED: "Received",
  PROCESSING: "Processing",
  READY: "Ready for pickup",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export const STATUS_STYLE: Record<string, string> = {
  RECEIVED: "bg-sky-100 text-sky-800",
  PROCESSING: "bg-amber-100 text-amber-800",
  READY: "bg-emerald-100 text-emerald-800",
  DELIVERED: "bg-slate-200 text-slate-700",
  CANCELLED: "bg-rose-100 text-rose-800",
};

export const PAYMENT_METHODS = ["CASH", "UPI", "CARD", "BANK"] as const;
export const SERVICE_UNITS = ["piece", "kg", "pair", "set"] as const;
export const EXPENSE_CATEGORIES = ["Rent", "Utilities", "Supplies", "Maintenance", "Transport", "Marketing", "Salary Advance", "Other"] as const;

/** Referral programme: the new customer gets NEW% off their first order, the referrer earns a REWARD% discount for a later order. */
export const REFERRAL_NEW_PERCENT = 15;
export const REFERRAL_REWARD_PERCENT = 10;
