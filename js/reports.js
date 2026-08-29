document.addEventListener("DOMContentLoaded", () => {
  window.postlyAdmin.boot(async () => {
    const A = window.postlyAdmin;

    async function load() {
      let q = A.db
        .from("support_reports")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(250);

      const filter = document.getElementById("reportsFilter")?.value || "all";
      if (filter !== "all") q = q.eq("status", filter);

      const { data, error } = await q;
      if (error) {
        A.status("reportsStatus", "تعذر تحميل البلاغات", true);
        return;
      }

      const reportedIds = [...new Set((data || []).map(r => r.reported_user_id).filter(Boolean))];
      let bannedSet = new Set();
      if (reportedIds.length) {
        const { data: bans } = await A.db
          .from("admin_user_bans")
          .select("user_id")
          .in("user_id", reportedIds)
          .eq("is_active", true);
        bannedSet = new Set((bans || []).map(x => x.user_id));
      }

      const body = document.getElementById("reportsBody");
      body.innerHTML = "";

      for (const r of data || []) {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>@${A.safe(r.reporter_username || "—")}</td>
          <td>
            <div class="reported-user-cell">
              <span>@${A.safe(r.reported_username || "—")}</span>
              <button
                class="btn ${bannedSet.has(r.reported_user_id) ? "btn-outline" : "btn-danger"} ban-user"
                data-user-id="${r.reported_user_id}"
                data-banned="${bannedSet.has(r.reported_user_id) ? "1" : "0"}">
                ${bannedSet.has(r.reported_user_id) ? "رفع الحظر" : "حظر الحساب"}
              </button>
            </div>
          </td>
          <td>${A.safe(r.reason)}</td>
          <td class="wide-text">${A.safe(r.details)}</td>
          <td>${A.safe(r.status)}</td>
          <td>${A.dateTime(r.created_at)}</td>
          <td>
            <select class="input compact-input report-status" data-id="${r.id}">
              <option value="open" ${r.status === "open" ? "selected" : ""}>مفتوح</option>
              <option value="reviewing" ${r.status === "reviewing" ? "selected" : ""}>قيد المراجعة</option>
              <option value="resolved" ${r.status === "resolved" ? "selected" : ""}>تم الحل</option>
              <option value="rejected" ${r.status === "rejected" ? "selected" : ""}>مرفوض</option>
            </select>
          </td>
        `;
        body.appendChild(tr);
      }

      document.querySelectorAll(".ban-user").forEach(btn => {
        btn.onclick = async () => {
          const userId = btn.dataset.userId;
          const currentlyBanned = btn.dataset.banned === "1";

          if (currentlyBanned) {
            if (!confirm("رفع الحظر عن هذا الحساب والسماح له باستخدام التطبيق؟")) return;
            try {
              await A.rpc("admin_unban_user", { target_user_id: userId });
              await load();
            } catch (e) {
              alert(A.friendlyError(e, "تعذر رفع الحظر"));
            }
            return;
          }

          const reason = prompt("سبب حظر الحساب:", "مخالفة شروط الاستخدام");
          if (reason === null || !reason.trim()) return;
          if (!confirm("سيتم حظر هذا الحساب من استخدام التطبيق. تأكيد؟")) return;

          try {
            await A.rpc("admin_ban_user", {
              target_user_id: userId,
              reason_value: reason.trim()
            });
            await load();
          } catch (e) {
            alert(A.friendlyError(e, "تعذر حظر الحساب"));
          }
        };
      });

      document.querySelectorAll(".report-status").forEach(sel => {
        sel.onchange = async () => {
          try {
            await A.rpc("admin_set_report_status", {
              target_report_id: sel.dataset.id,
              status_value: sel.value
            });
            await load();
          } catch (e) {
            alert(A.friendlyError(e, "تعذر تحديث البلاغ"));
          }
        };
      });

      A.status("reportsStatus", `${data?.length || 0} بلاغ`);
    }

    document.getElementById("reportsFilter")?.addEventListener("change", load);
    document.getElementById("refreshBtn")?.addEventListener("click", load);
    await load();
  });
});
