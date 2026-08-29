document.addEventListener("DOMContentLoaded", () => {
  window.postlyAdmin.boot(async () => {
    const A = window.postlyAdmin;
    let timer;

    async function load() {
      A.status("usersStatus", "جاري التحميل...");

      const search = (document.getElementById("userSearch")?.value || "").trim();
      let q = A.db
        .from("profiles")
        .select("id,username,full_name,is_verified,verification_ends_at,created_at")
        .order("created_at", { ascending: false })
        .limit(250);

      if (search) {
        const clean = search.replace(/[,%()]/g, " ");
        q = q.or(`username.ilike.%${clean}%,full_name.ilike.%${clean}%`);
      }

      const { data, error } = await q;
      if (error) {
        A.status("usersStatus", "تعذر تحميل المستخدمين", true);
        return;
      }

      const ids = (data || []).map(x => x.id);
      const { data: wallets } = ids.length
        ? await A.db.from("wallet_accounts").select("user_id,balance").in("user_id", ids)
        : { data: [] };

      const walletMap = new Map((wallets || []).map(x => [x.user_id, x.balance]));
      const body = document.getElementById("usersBody");
      body.innerHTML = "";

      for (const u of data || []) {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>${A.safe(u.full_name || "—")}</td>
          <td>@${A.safe(u.username || "—")}</td>
          <td>${u.is_verified ? "موثّق ✓" : "غير موثّق"}</td>
          <td>${A.money(walletMap.get(u.id) || 0)} د.ع</td>
          <td>${A.dateTime(u.created_at)}</td>
        `;
        body.appendChild(tr);
      }

      A.status("usersStatus", `${data?.length || 0} مستخدم`);
    }

    document.getElementById("refreshBtn")?.addEventListener("click", load);
    document.getElementById("userSearch")?.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(load, 180);
    });

    await load();
  });
});
