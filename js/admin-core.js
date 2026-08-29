(function () {
  "use strict";

  const db = window.postly?.db;
  if (!db) {
    console.error("Postly DB client is not initialized. Check Supabase CDN, config.js and core.js load order.");
    document.addEventListener("DOMContentLoaded", () => {
      const target = document.getElementById("dashStatus") || document.body;
      if (target) {
        const msg = document.createElement("div");
        msg.style.cssText = "padding:14px;font-family:Tahoma;color:#b71c1c";
        msg.textContent = "تعذر تهيئة الاتصال. تأكد من اتصال الإنترنت ثم أعد تحميل الصفحة.";
        target.appendChild(msg);
      }
    });
    return;
  }

  const state = {
    auth: null,
    pageReady: false
  };

  function currentPage() {
    const name = location.pathname.split("/").pop();
    return name || "index.html";
  }

  function setActiveSidebar() {
    const page = currentPage();
    document.querySelectorAll(".sidebar nav a").forEach(a => {
      a.classList.toggle(
        "active",
        (a.getAttribute("href") || "") === page
      );
    });
  }

  async function requireAdmin() {
    const { data: sessionData, error: sessionError } =
      await db.auth.getSession();

    if (sessionError || !sessionData?.session?.user) {
      location.replace("login.html");
      return null;
    }

    const user = sessionData.session.user;

    const { data: admin, error } = await db
      .from("admin_users")
      .select("user_id, role, is_active")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle();

    if (error || !admin) {
      await db.auth.signOut();
      location.replace("login.html");
      return null;
    }

    state.auth = { user, admin };

    const emailEl = document.getElementById("adminEmail");
    const roleEl = document.getElementById("adminRole");

    if (emailEl) emailEl.textContent = user.email || "";
    if (roleEl) roleEl.textContent = admin.role || "";

    document.documentElement.classList.add("admin-authorized");
    setActiveSidebar();
    return state.auth;
  }


function can(...roles) {
  const role = state.auth?.admin?.role;
  return !!role && roles.includes(role);
}

  async function rpc(name, params = {}) {
    const { data, error } = await db.rpc(name, params);
    if (error) throw error;
    return data;
  }

  function friendlyError(error, fallback = "تعذر تنفيذ العملية") {
    const raw = String(error?.message || "");
    if (raw.includes("ADMIN_FORBIDDEN")) return "ليس لديك صلاحية لهذه العملية";
    if (raw.includes("INSUFFICIENT_BALANCE")) return "الرصيد غير كافٍ";
    if (raw.includes("already reviewed")) return "تمت مراجعة الطلب مسبقاً";
    if (raw.includes("INVALID_AMOUNT")) return "المبلغ غير صحيح";
    if (raw.includes("INVALID_DURATION")) return "المدة غير صحيحة";
    if (raw.includes("INVALID_STATUS")) return "الحالة غير صحيحة";
    if (raw.includes("JWT")) return "انتهت جلسة الدخول. سجل الدخول من جديد";
    return fallback;
  }

  function safe(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  }

  function money(value) {
    return Number(value || 0).toLocaleString("en-US", {
      maximumFractionDigits: 0
    });
  }

  function dateTime(value) {
    if (!value) return "—";
    return new Date(value).toLocaleString("ar-IQ");
  }

  function status(id, text, isError = false) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = text || "";
    el.classList.toggle("error-text", !!isError);
  }

  async function profilesMap(ids) {
    const unique = [...new Set((ids || []).filter(Boolean))];
    if (!unique.length) return new Map();

    const { data, error } = await db
      .from("profiles")
      .select("id, username, full_name, is_verified")
      .in("id", unique);

    if (error) throw error;

    return new Map(
      (data || []).map(row => [row.id, row])
    );
  }

  function bindCommon() {
    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
      await db.auth.signOut();
      location.replace("login.html");
    });

    db.auth.onAuthStateChange((event, session) => {
      if (!session && currentPage() !== "login.html") {
        location.replace("login.html");
      }
    });
  }

  async function boot(callback) {
    const auth = await requireAdmin();
    if (!auth) return;
    bindCommon();
    state.pageReady = true;
    await callback(auth);
  }

  window.postlyAdmin = {
    db,
    state,
    boot,
    rpc,
    safe,
    money,
    dateTime,
    status,
    profilesMap,
    friendlyError,
    can
  };
})();
