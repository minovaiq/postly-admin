document.addEventListener("DOMContentLoaded", () => {
  window.postlyAdmin.boot(async () => {
    const A = window.postlyAdmin;

    async function load() {
      const [walletAds, adminAds] = await Promise.all([
        A.db.from("wallet_feed_ads")
          .select("id,username_snapshot,ad_text,duration_days,price_iqd,ends_at,is_active,created_at")
          .order("created_at", { ascending: false })
          .limit(200),
        A.db.from("feed_ads")
          .select("id,text,is_active,sort_order,start_at,end_at,created_at")
          .order("created_at", { ascending: false })
          .limit(200)
      ]);

      if (walletAds.error || adminAds.error) {
        A.status("adsStatus", "تعذر تحميل الإعلانات", true);
        return;
      }

      const wBody = document.getElementById("walletAdsBody");
      wBody.innerHTML = "";

      for (const ad of walletAds.data || []) {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>@${A.safe(ad.username_snapshot)}</td>
          <td>${A.safe(ad.ad_text)}</td>
          <td>${ad.duration_days} يوم</td>
          <td>${A.money(ad.price_iqd)} د.ع</td>
          <td>${A.dateTime(ad.ends_at)}</td>
          <td>${ad.is_active ? "فعال" : "متوقف"}</td>
          <td><button class="btn btn-outline wallet-toggle" data-id="${ad.id}" data-active="${ad.is_active ? "0" : "1"}">${ad.is_active ? "إيقاف" : "تفعيل"}</button></td>
        `;
        wBody.appendChild(tr);
      }

      const aBody = document.getElementById("adminAdsBody");
      aBody.innerHTML = "";

      for (const ad of adminAds.data || []) {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>${A.safe(ad.text)}</td>
          <td>${ad.sort_order}</td>
          <td>${ad.is_active ? "فعال" : "متوقف"}</td>
          <td>${A.dateTime(ad.end_at)}</td>
          <td><button class="btn btn-outline admin-toggle" data-id="${ad.id}" data-active="${ad.is_active ? "0" : "1"}">${ad.is_active ? "إيقاف" : "تفعيل"}</button></td>
        `;
        aBody.appendChild(tr);
      }

      document.querySelectorAll(".wallet-toggle").forEach(b => {
        b.onclick = async () => {
          await A.rpc("admin_set_wallet_ad_active", {
            target_ad_id: b.dataset.id,
            active_value: b.dataset.active === "1"
          });
          await load();
        };
      });

      document.querySelectorAll(".admin-toggle").forEach(b => {
        b.onclick = async () => {
          await A.rpc("admin_set_feed_ad_active", {
            target_ad_id: b.dataset.id,
            active_value: b.dataset.active === "1"
          });
          await load();
        };
      });

      A.status("adsStatus", `${(walletAds.data?.length || 0) + (adminAds.data?.length || 0)} إعلان`);
    }

    document.getElementById("refreshBtn")?.addEventListener("click", load);
    await load();
  });
});
