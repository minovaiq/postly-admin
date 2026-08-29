document.addEventListener("DOMContentLoaded", async () => {
  const db = window.postly.db;
  const email = document.getElementById("email");
  const password = document.getElementById("password");
  const button = document.getElementById("loginBtn");
  const status = document.getElementById("loginStatus");

  const { data: current } = await db.auth.getSession();
  if (current?.session?.user) {
    const { data: admin } = await db
      .from("admin_users")
      .select("user_id")
      .eq("user_id", current.session.user.id)
      .eq("is_active", true)
      .maybeSingle();
    if (admin) {
      location.replace("dashboard.html");
      return;
    }
  }

  async function login() {
    const e = email.value.trim();
    const p = password.value;
    if (!e || !p) {
      status.textContent = "أدخل البريد الإلكتروني وكلمة المرور";
      return;
    }

    button.disabled = true;
    status.textContent = "جاري تسجيل الدخول...";

    const { data, error } = await db.auth.signInWithPassword({
      email: e,
      password: p
    });

    if (error || !data?.user) {
      status.textContent = "البريد الإلكتروني أو كلمة المرور غير صحيحة";
      button.disabled = false;
      return;
    }

    const { data: admin, error: adminError } = await db
      .from("admin_users")
      .select("user_id, role, is_active")
      .eq("user_id", data.user.id)
      .eq("is_active", true)
      .maybeSingle();

    if (adminError || !admin) {
      await db.auth.signOut();
      status.textContent = "هذا الحساب غير مخوّل للدخول إلى لوحة التحكم";
      button.disabled = false;
      return;
    }

    location.replace("dashboard.html");
  }

  button.addEventListener("click", login);
  password.addEventListener("keydown", e => {
    if (e.key === "Enter") login();
  });
});
