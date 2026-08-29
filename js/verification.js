document.addEventListener("DOMContentLoaded", () => {
  window.postlyAdmin.boot(async () => {
    const A = window.postlyAdmin;
    let timer;

    async function loadSettings() {
      const { data, error } = await A.db
        .from("verification_purchase_settings")
        .select("price_iqd,duration_days,is_active")
        .eq("id", 1)
        .maybeSingle();

      if (error || !data) return;

      document.getElementById("verificationPrice").value = data.price_iqd;
      document.getElementById("verificationDays").value = data.duration_days;
      document.getElementById("verificationActive").checked = !!data.is_active;
    }

    async function loadUsers() {
      const search = (document.getElementById("verificationSearch")?.value || "").trim();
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
        A.status("verificationStatus", "تعذر تحميل المستخدمين", true);
        return;
      }

      const body = document.getElementById("verificationBody");
      body.innerHTML = "";

      for (const u of data || []) {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>${A.safe(u.full_name || "—")}</td>
          <td>@${A.safe(u.username || "—")}</td>
          <td>${u.is_verified ? "موثّق ✓" : "غير موثّق"}</td>
          <td>${A.dateTime(u.verification_ends_at)}</td>
          <td><button class="btn ${u.is_verified ? "btn-danger" : "btn-primary"} toggle-verify" data-id="${u.id}" data-enable="${u.is_verified ? "0" : "1"}">${u.is_verified ? "إلغاء" : "تفعيل"}</button></td>
        `;
        body.appendChild(tr);
      }

      document.querySelectorAll(".toggle-verify").forEach(b => {
        b.onclick = async () => {
          const enable = b.dataset.enable === "1";
          const days = enable
            ? Number(prompt("مدة التوثيق بالأيام:", document.getElementById("verificationDays").value || "30"))
            : 0;

          if (enable && (!Number.isFinite(days) || days <= 0)) return;

          try {
            await A.rpc("admin_set_user_verification", {
              target_user_id: b.dataset.id,
              enabled_value: enable,
              duration_days_value: days,
              admin_note: enable ? "تفعيل يدوي من الإدارة" : "إلغاء يدوي من الإدارة"
            });
            await loadUsers();
          } catch (e) {
            alert(A.friendlyError(e, "تعذر تعديل التوثيق"));
          }
        };
      });

      A.status("verificationStatus", `${data?.length || 0} مستخدم`);
    }

    document.getElementById("saveVerificationSettings")?.addEventListener("click", async () => {
      try {
        await A.rpc("admin_set_verification_settings", {
          price_value: Number(document.getElementById("verificationPrice").value),
          duration_days_value: Number(document.getElementById("verificationDays").value),
          active_value: document.getElementById("verificationActive").checked
        });
        A.status("verificationStatus", "تم حفظ إعدادات التوثيق");
      } catch (e) {
        A.status("verificationStatus", A.friendlyError(e, "تعذر الحفظ"), true);
      }
    });

    document.getElementById("verificationSearch")?.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(loadUsers, 180);
    });
    document.getElementById("refreshBtn")?.addEventListener("click", async () => {
      await loadSettings();
      await loadUsers();
    });

    await loadSettings();
    await loadUsers();
  });
});
