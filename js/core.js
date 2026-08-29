(function () {
  if (!window.supabase) {
    console.error("Supabase CDN failed to load.");
    return;
  }

  const cfg = window.POSTLY_CONFIG;
  window.postly = {};

  window.postly.db = window.supabase.createClient(
    cfg.supabaseUrl,
    cfg.supabaseAnonKey,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    }
  );

  window.postly.safe = function (value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  };

  window.postly.money = function (value) {
    return Number(value || 0).toLocaleString("en-US", {
      maximumFractionDigits: 0
    });
  };

  window.postly.dateTime = function (value) {
    if (!value) return "—";
    try {
      return new Date(value).toLocaleString("ar-IQ");
    } catch (_) {
      return value;
    }
  };

  window.postly.status = function (id, text, isError) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = text || "";
    el.classList.toggle("error-text", !!isError);
  };

  window.postly.rpc = async function (name, params) {
    const { data, error } = await window.postly.db.rpc(name, params || {});
    if (error) throw error;
    return data;
  };

  window.postly.requireAdmin = async function () {
    const { data: sessionData, error: sessionError } =
      await window.postly.db.auth.getSession();

    if (sessionError || !sessionData?.session?.user) {
      location.replace("login.html");
      return null;
    }

    const user = sessionData.session.user;

    const { data: admin, error } = await window.postly.db
      .from("admin_users")
      .select("user_id, role, is_active")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle();

    if (error || !admin) {
      await window.postly.db.auth.signOut();
      alert("هذا الحساب غير مخوّل للدخول إلى لوحة التحكم");
      location.replace("login.html");
      return null;
    }

    const emailEl = document.getElementById("adminEmail");
    const roleEl = document.getElementById("adminRole");
    if (emailEl) emailEl.textContent = user.email || "";
    if (roleEl) roleEl.textContent = admin.role || "";

    return { user, admin };
  };

  window.postly.bindCommonActions = function () {
    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
      await window.postly.db.auth.signOut();
      location.replace("login.html");
    });
  };

  window.postly.loadProfilesMap = async function (ids) {
    const unique = [...new Set((ids || []).filter(Boolean))];
    if (!unique.length) return new Map();

    const { data, error } = await window.postly.db
      .from("profiles")
      .select("id, username, full_name, is_verified")
      .in("id", unique);

    if (error) throw error;
    return new Map((data || []).map(x => [x.id, x]));
  };

  window.postly.friendlyError = function (error, fallback) {
    const raw = error?.message || "";
    if (raw.includes("ADMIN_FORBIDDEN")) return "ليس لديك صلاحية لهذه العملية";
    if (raw.includes("INSUFFICIENT_BALANCE")) return "الرصيد غير كافٍ";
    if (raw.includes("already reviewed")) return "تمت مراجعة الطلب مسبقاً";
    if (raw.includes("PGRST")) return fallback || "تعذر الاتصال بقاعدة البيانات";
    return fallback || "حدث خطأ غير متوقع";
  };
})();
