document.addEventListener("DOMContentLoaded", () => {
  window.postlyAdmin.boot(async () => {
    const A = window.postlyAdmin;

    async function load() {
      let q = A.db
        .from("wallet_transactions")
        .select("id,user_id,amount,transaction_type,note,created_at")
        .order("created_at", { ascending: false })
        .limit(400);

      const type = document.getElementById("transactionFilter")?.value || "all";
      if (type !== "all") q = q.eq("transaction_type", type);

      const { data, error } = await q;
      if (error) {
        A.status("transactionsStatus", "تعذر تحميل الحركات", true);
        return;
      }

      const profiles = await A.profilesMap((data || []).map(x => x.user_id));
      const body = document.getElementById("transactionsBody");
      body.innerHTML = "";

      for (const tx of data || []) {
        const p = profiles.get(tx.user_id);
        const debit = Number(tx.amount) < 0 || tx.transaction_type === "debit";
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>${A.safe(p?.full_name || "—")}</td>
          <td>@${A.safe(p?.username || "—")}</td>
          <td class="${debit ? "amount-debit" : "amount-credit"}">${A.money(tx.amount)} د.ع</td>
          <td>${A.safe(tx.transaction_type)}</td>
          <td>${A.safe(tx.note || "—")}</td>
          <td>${A.dateTime(tx.created_at)}</td>
        `;
        body.appendChild(tr);
      }

      A.status("transactionsStatus", `${data?.length || 0} حركة`);
    }

    document.getElementById("transactionFilter")?.addEventListener("change", load);
    document.getElementById("refreshBtn")?.addEventListener("click", load);
    await load();
  });
});
