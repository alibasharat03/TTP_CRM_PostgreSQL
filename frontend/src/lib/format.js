import { format, formatDistanceToNow, isValid } from "date-fns";

// Raqam ko dollar mein: 78989 -> "$78,989"  (compact: 78989 -> "$79K")
export function currency(value = 0, { compact = false } = {}) {
  const n = Number(value) || 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: compact ? "compact" : "standard",
    maximumFractionDigits: compact ? 1 : 0,
  }).format(n);
}

// Chhoti taareekh: "16 Jun 2025"
export function shortDate(value) {
  const d = new Date(value);
  return isValid(d) ? format(d, "dd MMM yyyy") : "—";
}

// Waqt: "10:30 PM"
export function timeOf(value) {
  const d = new Date(value);
  return isValid(d) ? format(d, "hh:mm a") : "";
}

// Kitna pehle: "3 days ago"
export function relative(value) {
  const d = new Date(value);
  return isValid(d) ? `${formatDistanceToNow(d)} ago` : "";
}

// <input type="date"> ke liye: "2025-06-16"
export function dateInputValue(value) {
  const d = new Date(value);
  return isValid(d) ? format(d, "yyyy-MM-dd") : "";
}