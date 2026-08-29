document.addEventListener("DOMContentLoaded", () => {
  window.postlyAdmin.boot(async () => {
    const A = window.postlyAdmin;

    async function load() {
      A.status("topupsStatus", "جاري التحميل...");
      let q = A.db
        .from("wallet_topup_requests")
        .select("id,user_id,requested_amount,proof_path,status,created_at,reviewed_at,review_note")
        .order("created_at", { ascending: false })
        .limit(250);

      const filter = document.getElementById("topupFilter")?.value || "all";
      if (filter !== "all") q = q.eq("status", filter);

      const { data, error } = await q;
      if (error) {
        A.status("topupsStatus", "تعذر تحميل الطلبات", true);
        return;
      }

      const profiles = await A.profilesMap((data || []).map(x => x.user_id));
      const body = document.getElementById("topupsBody");
      body.innerHTML = "";

      for (const r of data || []) {
        const p = profiles.get(r.user_id);
        const pending = r.status === "pending";

        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>${A.safe(p?.full_name || "—")}</td>
          <td>@${A.safe(p?.username || "—")}</td>
          <td>${A.money(r.requested_amount)} د.ع</td>
          <td>${r.status === "approved" ? "تمت الموافقة" : r.status === "rejected" ? "مرفوض" : "قيد المراجعة"}</td>
          <td>${A.dateTime(r.created_at)}</td>
          <td><button class="btn btn-outline proof" data-path="${A.safe(r.proof_path)}">السكرين</button></td>
          <td>
            ${pending ? `
            <div class="row-actions">
              <button class="btn btn-primary approve" data-id="${r.id}">موافقة</button>
              <button class="btn btn-danger reject" data-id="${r.id}">رفض</button>
            </div>` : A.safe(r.review_note || "—")}
          </td>
        `;
        body.appendChild(tr);
      }

      document.querySelectorAll(".proof").forEach(b => {
        b.onclick = async () => {
          const { data: signed, error } = await A.db.storage
            .from("wallet-proofs")
            .createSignedUrl(b.dataset.path, 120);

          if (error || !signed?.signedUrl) {
            alert("تعذر فتح سكرين التحويل");
            return;
          }

          window.open(signed.signedUrl, "_blank", "noopener,noreferrer");
        };
      });

      document.querySelectorAll(".approve").forEach(b => {
        b.onclick = async () => {
          if (!confirm("تأكيد الموافقة وإضافة الرصيد؟")) return;
          const note = prompt("ملاحظة الإدارة:", "تم التأكد من التحويل") || "";
          try {
            await A.rpc("admin_approve_wallet_topup", {
              target_request_id: b.dataset.id,
              admin_note: note
            });
            await load();
          } catch (e) {
            alert(A.friendlyError(e, "تعذر اعتماد الطلب"));
          }
        };
      });

      document.querySelectorAll(".reject").forEach(b => {
        b.onclick = async () => {
          const note = prompt("سبب الرفض:", "") || "";
          if (!note.trim()) return;
          try {
            await A.rpc("admin_reject_wallet_topup", {
              target_request_id: b.dataset.id,
              admin_note: note.trim()
            });
            await load();
          } catch (e) {
            alert(A.friendlyError(e, "تعذر رفض الطلب"));
          }
        };
      });

      A.status("topupsStatus", `${data?.length || 0} طلب`);
    }

    document.getElementById("topupFilter")?.addEventListener("change", load);
    document.getElementById("refreshBtn")?.addEventListener("click", load);
    await load();
  });
});
