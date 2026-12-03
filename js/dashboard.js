document.addEventListener("DOMContentLoaded", () => {
  window.postlyAdmin.boot(async () => {
    async function count(table, apply) {
      let q = window.postlyAdmin.db
        .from(table)
        .select("*", { count: "exact", head: true });

      if (apply) q = apply(q);

      const { count, error } = await q;
      if (error) throw error;
      return count || 0;
    }


    // Version observations are reported only when the Android app logs an error.
    // Do not present these as verified installed versions or live presence.
    const versionCard = document.createElement("button");
    versionCard.type = "button";
    versionCard.className = "stat-card";
    versionCard.style.cssText = "font:inherit;text-align:right;cursor:pointer;width:100%;color:inherit";
    versionCard.innerHTML = '<span>إصدارات التطبيق</span><strong id="versionKnownCount">—</strong><small style="color:var(--muted);display:block">اضغط لعرض توزيع المستخدمين</small>';
    const dialog = document.createElement("dialog");
    dialog.setAttribute("aria-labelledby", "versionDialogTitle");
    dialog.dir = "rtl";
    dialog.style.cssText = "width:min(480px,calc(100% - 24px));max-height:85vh;overflow:auto;border:1px solid var(--border);border-radius:12px;padding:16px;color:var(--text);background:var(--surface);font:inherit";
    dialog.innerHTML = '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><h2 id="versionDialogTitle" style="margin:0;font-size:17px">المستخدمون حسب إصدار التطبيق</h2><button type="button" class="btn btn-outline" id="closeVersionDialog">إغلاق</button></div><p style="color:var(--muted);font-size:12px">آخر إصدار مرصود لكل حساب من سجلات أخطاء التطبيق، وليس الإصدار المثبت حالياً بالضرورة. الحسابات التي لم تبلغ عن إصدار تظهر ضمن غير معروف.</p><p id="versionStatus" role="status"></p><table style="width:100%;border-collapse:collapse;text-align:right"><thead><tr><th>الإصدار</th><th>المستخدمون</th><th>النسبة</th></tr></thead><tbody id="versionRows"></tbody></table><p id="versionUpdated" style="font-size:11px;color:var(--muted)"></p><button type="button" class="btn btn-outline" id="refreshVersions">تحديث الإحصائية</button>';
    document.querySelector(".dashboard-grid")?.append(versionCard);
    document.body.append(dialog);
    versionCard.addEventListener("click", () => { if (!dialog.open) dialog.showModal(); loadVersions(); });
    dialog.querySelector("#closeVersionDialog").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", e => { if (e.target === dialog) { const r = dialog.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close(); } });
    dialog.querySelector("#refreshVersions").addEventListener("click", loadVersions);
    let versionsLoading = false;
    async function allRows(table, columns, orderColumn, configure = q => q) {
      const result = [];
      for (let start = 0; ; start += 500) {
        const q = window.postlyAdmin.db.from(table).select(columns).order(orderColumn, { ascending: true });
        const { data, error } = await configure(q).range(start, start + 499);
        if (error) throw error;
        result.push(...(data || []));
        if (!data || data.length < 500) return result;
      }
    }
    async function loadVersions() {
      if (versionsLoading) return;
      versionsLoading = true;
      const status = dialog.querySelector("#versionStatus");
      const tbody = dialog.querySelector("#versionRows");
      const updated = dialog.querySelector("#versionUpdated");
      const summary = versionCard.querySelector("strong");
      const refresh = dialog.querySelector("#refreshVersions");
      refresh.disabled = true;
      status.textContent = "جاري تحميل الإصدارات...";
      try {
        const [profiles, logs] = await Promise.all([
          allRows("profiles", "id", "id"),
          allRows("app_error_logs", "id,user_id,app_version,created_at", "id", q => q.not("app_version", "is", null).not("user_id", "is", null))
        ]);
        const ids = new Set(profiles.map(p => p.id));
        const latest = new Map();
        for (const log of logs) {
          const version = String(log.app_version ?? "").trim();
          if (!version || !ids.has(log.user_id)) continue;
          const previous = latest.get(log.user_id);
          const timestamp = Date.parse(log.created_at) || 0;
          if (!previous || timestamp > previous.timestamp || (timestamp === previous.timestamp && log.id > previous.id)) {
            latest.set(log.user_id, { version, timestamp, id: log.id });
          }
        }
        const grouped = new Map();
        for (const row of latest.values()) grouped.set(row.version, (grouped.get(row.version) || 0) + 1);
        const rows = [...grouped].sort((a,b) => b[0].localeCompare(a[0], "en", {numeric:true}));
        rows.push(["غير معروف", ids.size - latest.size]);
        const fmt = n => n.toLocaleString("en-US");
        tbody.replaceChildren();
        for (const [version, count] of rows) {
          const tr = document.createElement("tr");
          for (const value of [version, fmt(count), (ids.size ? (count / ids.size * 100).toFixed(1) : "0.0") + "%"]) {
            const td = document.createElement("td");
            td.textContent = value;
            td.style.cssText = "padding:9px 4px;border-bottom:1px solid var(--border);overflow-wrap:anywhere";
            tr.append(td);
          }
          tbody.append(tr);
        }
        summary.textContent = fmt(latest.size) + " / " + fmt(ids.size);
        status.textContent = "إجمالي الحسابات: " + fmt(ids.size) + " | الإصدار المرصود: " + fmt(latest.size);
        updated.textContent = "آخر تحديث: " + new Date().toLocaleString("ar-IQ", {timeZone:"Asia/Baghdad"});
      } catch (error) {
        console.error("Version stats:", error);
        tbody.replaceChildren();
        summary.textContent = "—";
        status.textContent = "تعذر تحميل إحصائية الإصدارات. حاول مجدداً.";
        updated.textContent = "";
      } finally {
        versionsLoading = false;
        refresh.disabled = false;
      }
    }

    let statsLoading = false;
    async function load() {
      if (statsLoading) return;
      statsLoading = true;
      const A = window.postlyAdmin;
      A.status("dashStatus", "جاري تحميل البيانات...");
      try {
        const baghdad = new Date(Date.now() + 3 * 60 * 60 * 1000);
        baghdad.setUTCHours(0, 0, 0, 0);
        const today = new Date(baghdad.getTime() - 3 * 60 * 60 * 1000);
        const tasks = {
          usersCount: () => count("profiles"),
          verifiedCount: () => count("profiles", q => q.eq("is_verified", true)),
          pendingTopupsCount: () => count("wallet_topup_requests", q => q.eq("status", "pending")),
          activeAdsCount: () => count("wallet_feed_ads", q => q.eq("is_active", true)),
          openReportsCount: () => count("support_reports", q => q.eq("status", "open")),
          postsCount: () => count("posts", q => q.gte("created_at", today.toISOString())),
          totalWalletBalance: async () => {
            const rows = await allRows("wallet_accounts", "balance", "user_id");
            return A.money(rows.reduce((sum, row) => sum + Number(row.balance || 0), 0)) + " د.ع";
          }
        };
        const entries = Object.entries(tasks);
        const results = await Promise.allSettled(entries.map(async ([id, task]) => {
          const value = await task();
          const el = document.getElementById(id);
          if (el) el.textContent = value;
        }));
        const failures = [];
        results.forEach((result, index) => {
          const id = entries[index][0];
          const el = document.getElementById(id);
          if (result.status === "rejected") {
            console.error(id, result.reason);
            if (el) { el.textContent = "—"; el.title = "تعذر تحميل الإحصائية"; }
            failures.push(el?.closest(".stat-card")?.querySelector("span")?.textContent || id);
          } else if (el) {
            el.removeAttribute("title");
          }
        });
        A.status("dashStatus", failures.length ? "تعذر تحميل: " + failures.join("، ") : "", failures.length > 0);
      } finally {
        statsLoading = false;
      }
    }

    document.getElementById("refreshBtn")?.addEventListener("click", () => { load(); loadVersions(); });
    await Promise.all([load(), loadVersions()]);
  });
});
