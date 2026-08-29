document.addEventListener("DOMContentLoaded", () => {
  window.postlyAdmin.boot(async () => {
    const A = window.postlyAdmin;

    async function load() {
      const { data, error } = await A.db
        .from("week_stars_v2")
        .select("user_id,full_name,username,posts_count,is_verified")
        .order("posts_count", { ascending: false })
        .limit(50);

      if (error) {
        A.status("weekStarsStatus", "تعذر تحميل نجوم الأسبوع", true);
        return;
      }

      const body = document.getElementById("weekStarsBody");
      body.innerHTML = "";

      (data || []).forEach((star, index) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td><strong>${index + 1}</strong></td>
          <td>${A.safe(star.full_name || "—")}${star.is_verified ? " ✓" : ""}</td>
          <td>@${A.safe(star.username || "—")}</td>
          <td>${star.posts_count || 0}</td>
        `;
        body.appendChild(tr);
      });

      A.status("weekStarsStatus", `${data?.length || 0} مستخدم`);
    }

    document.getElementById("refreshBtn")?.addEventListener("click", load);
    await load();
  });
});
