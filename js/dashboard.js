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

    async function load() {
      const A = window.postlyAdmin;
      A.status("dashStatus", "جاري تحميل البيانات...");

      try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const [
          users,
          verified,
          pendingTopups,
          activeAds,
          reports,
          postsToday,
          totalWallet
        ] = await Promise.all([
          count("profiles"),
          count("profiles", q => q.eq("is_verified", true)),
          count("wallet_topup_requests", q => q.eq("status", "pending")),
          count("wallet_feed_ads", q => q.eq("is_active", true)),
          count("support_reports", q => q.eq("status", "open")),
          count("posts", q => q.gte("created_at", today.toISOString())),
          A.db.from("wallet_accounts").select("balance")
        ]);

        const totalBalance = (totalWallet.data || [])
          .reduce((sum, row) => sum + Number(row.balance || 0), 0);

        const values = {
          usersCount: users,
          verifiedCount: verified,
          pendingTopupsCount: pendingTopups,
          activeAdsCount: activeAds,
          openReportsCount: reports,
          postsCount: postsToday,
          totalWalletBalance: A.money(totalBalance) + " د.ع"
        };

        for (const [id, value] of Object.entries(values)) {
          const el = document.getElementById(id);
          if (el) el.textContent = value;
        }

        A.status("dashStatus", "");
      } catch (e) {
        console.error(e);
        A.status("dashStatus", "تعذر تحميل بعض الإحصائيات", true);
      }
    }

    document.getElementById("refreshBtn")?.addEventListener("click", load);
    await load();
  });
});
