import { supabase } from "./supabase.js";

export async function rpc(name, params = {}) {
  const { data, error } = await supabase.rpc(name, params);
  if (error) throw error;
  return data;
}

export async function getProfilesByIds(ids = []) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return new Map();

  const { data, error } = await supabase
    .from("profiles")
    .select("id, username, full_name, is_verified")
    .in("id", unique);

  if (error) throw error;
  return new Map((data ?? []).map(x => [x.id, x]));
}

export function money(value) {
  return Number(value || 0).toLocaleString("en-US", {
    maximumFractionDigits: 0
  });
}

export function dateTime(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString("ar-IQ");
}

export function safe(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function safeAttr(value) {
  return safe(value).replaceAll('"', "&quot;");
}

export function setStatus(id, text, isError = false) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text || "";
  el.classList.toggle("error-text", Boolean(isError));
}

export function confirmAction(message) {
  return window.confirm(message);
}
