import { supabase } from "./supabase.js";

const emailEl = document.getElementById("email");
const passwordEl = document.getElementById("password");
const loginBtn = document.getElementById("loginBtn");
const statusEl = document.getElementById("loginStatus");

async function alreadyLoggedIn() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) return;

  const { data } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("user_id", session.user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (data) {
    window.location.replace("dashboard.html");
  }
}

alreadyLoggedIn();

loginBtn?.addEventListener("click", async () => {
  const email = emailEl?.value.trim() ?? "";
  const password = passwordEl?.value ?? "";

  if (!email || !password) {
    statusEl.textContent = "أدخل البريد الإلكتروني وكلمة المرور";
    return;
  }

  loginBtn.disabled = true;
  statusEl.textContent = "جاري تسجيل الدخول...";

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error || !data.user) {
      statusEl.textContent = "البريد الإلكتروني أو كلمة المرور غير صحيحة";
      return;
    }

    const { data: admin, error: adminError } = await supabase
      .from("admin_users")
      .select("user_id, role, is_active")
      .eq("user_id", data.user.id)
      .eq("is_active", true)
      .maybeSingle();

    if (adminError || !admin) {
      await supabase.auth.signOut();
      statusEl.textContent = "هذا الحساب غير مخوّل للدخول إلى لوحة التحكم";
      return;
    }

    window.location.replace("dashboard.html");
  } catch (_) {
    statusEl.textContent = "تعذر تسجيل الدخول حالياً";
  } finally {
    loginBtn.disabled = false;
  }
});

passwordEl?.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    loginBtn?.click();
  }
});
