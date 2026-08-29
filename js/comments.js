document.addEventListener("DOMContentLoaded", () => {
  window.postlyAdmin.boot(async () => {
    const A = window.postlyAdmin;

    async function load() {
      const { data, error } = await A.db
        .from("post_comments")
        .select("id,author_id,content,created_at,is_deleted")
        .order("created_at", { ascending: false })
        .limit(250);

      if (error) {
        A.status("commentsStatus", "تعذر تحميل البيانات", true);
        return;
      }

      const profiles = await A.profilesMap((data || []).map(x => x.author_id));
      const body = document.getElementById("commentsBody");
      body.innerHTML = "";

      for (const item of data || []) {
        const p = profiles.get(item.author_id);
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>@${A.safe(p?.username || "—")}</td>
          <td class="wide-text">${A.safe(item.content)}</td>
          <td>${A.dateTime(item.created_at)}</td>
          <td>${item.is_deleted ? "مخفي" : "ظاهر"}</td>
          <td><button class="btn ${item.is_deleted ? "btn-outline" : "btn-danger"} toggle" data-id="${item.id}" data-value="${item.is_deleted ? "0" : "1"}">${item.is_deleted ? "إظهار" : "إخفاء"}</button></td>
        `;
        body.appendChild(tr);
      }

      document.querySelectorAll(".toggle").forEach(b => {
        b.onclick = async () => {
          try {
            await A.rpc("admin_set_comment_deleted", {
              target_comment_id: b.dataset.id,
              deleted_value: b.dataset.value === "1"
            });
            await load();
          } catch (e) {
            alert(A.friendlyError(e, "تعذر تنفيذ العملية"));
          }
        };
      });

      A.status("commentsStatus", `${data?.length || 0} تعليق`);
    }

    document.getElementById("refreshBtn")?.addEventListener("click", load);
    await load();
  });
});
