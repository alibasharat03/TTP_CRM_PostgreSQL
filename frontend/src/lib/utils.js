import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

// Class naam jodta hai aur takrao wali Tailwind classes saaf kar deta hai
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

// Naam ke pehle do lafzon ke pehle harf: "Ali Awan" -> "AA"
export function initials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");
}