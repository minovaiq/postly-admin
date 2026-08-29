document.addEventListener("DOMContentLoaded", () => {
  window.postlyAdmin.boot(async () => {
    const A = window.postlyAdmin;

    async function loadErrors() {
      A.status("errorStatus", "جاري التحميل...");
      try {
        const rows = await A.rpc(
          "admin_get_error_summary",
          { result_limit: 200 }
        );
        const body = document.getElementById("errorRows");
        body.innerHTML = "";
        for (const row of rows || []) {
          const tr = document.createElement("tr");
          tr.innerHTML = `
            <td>${A.safe(row.error_type)}</td>
            <td>${A.safe(row.operation_name)}</td>
            <td><strong>${Number(row.occurrences || 0)}</strong></td>
            <td>${Number(row.affected_users || 0)}</td>
            <td>${A.dateTime(row.last_occurred_at)}</td>
            <td>${A.safe(row.latest_message || "—")}</td>
          `;
          body.appendChild(tr);
        }
        A.status("errorStatus", `${(rows || []).length} نوع خطأ`);
      } catch (e) {
        A.status(
          "errorStatus",
          A.friendlyError(e, "تعذر تحميل سجل الأخطاء"),
          true
        );
      }
    }

    document.getElementById("refreshErrors")
      ?.addEventListener("click", loadErrors);

    await loadErrors();
  });
});
