import { supabase } from "./supabase.js";

export async function requireAdmin() {
  const { data: { session } } = await supabase.auth.getSession();

  if (!session?.user) {
    window.location.replace("login.html");
    return null;
  }

  const { data, error } = await supabase
    .from("admin_users")
    .select("user_id, role, is_active")
    .eq("user_id", session.user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (error || !data) {
    await supabase.auth.signOut();
    window.location.replace("login.html");
    return null;
  }

  return {
    user: session.user,
    admin: data
  };
}

export async function logout() {
  await supabase.auth.signOut();
  window.location.replace("login.html");
}
