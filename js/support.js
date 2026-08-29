document.addEventListener("DOMContentLoaded", () => {
  window.postlyAdmin.boot(async () => {
    const A = window.postlyAdmin;

    async function load() {
      const { data, error } = await A.db
        .from("support_reports")
        .select("id,reporter_username,reported_username,reason,details,status,created_at")
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) {
        A.status("supportStatus", "تعذر تحميل سجل الدعم", true);
        return;
      }

      const body = document.getElementById("supportBody");
      body.innerHTML = "";

      for (const r of data || []) {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>@${A.safe(r.reporter_username || "—")}</td>
          <td>${A.safe(r.reason)}</td>
          <td class="wide-text">${A.safe(r.details)}</td>
          <td>${A.safe(r.status)}</td>
          <td>${A.dateTime(r.created_at)}</td>
        `;
        body.appendChild(tr);
      }

      A.status("supportStatus", `${data?.length || 0} سجل`);
    }

    document.getElementById("refreshBtn")?.addEventListener("click", load);
    await load();
  });
});
