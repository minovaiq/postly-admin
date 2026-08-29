document.addEventListener("DOMContentLoaded", () => {
  window.postlyAdmin.boot(async () => {
    const A = window.postlyAdmin;

    async function load() {
      A.status("globalChatStatus", "جاري التحميل...");

      try {
        const { data, error } = await A.db.rpc(
          "get_global_chat_messages_v2",
          { message_limit: 200 }
        );

        if (error) throw error;

        const body = document.getElementById("globalChatBody");
        body.innerHTML = "";

        for (const m of data || []) {
          const tr = document.createElement("tr");
          tr.innerHTML = `
            <td>${A.safe(m.author_name || "—")}</td>
            <td>@${A.safe(m.author_username || "—")}</td>
            <td class="wide-text">${A.safe(m.content)}</td>
            <td>${A.dateTime(m.created_at)}</td>
            <td><button class="btn btn-danger delete-message" data-id="${m.id}">إخفاء</button></td>
          `;
          body.appendChild(tr);
        }

        document.querySelectorAll(".delete-message").forEach(b => {
          b.onclick = async () => {
            if (!confirm("إخفاء الرسالة من الدردشة العامة؟")) return;
            try {
              await A.rpc("admin_set_global_chat_message_deleted", {
                target_message_id: b.dataset.id,
                deleted_value: true
              });
              await load();
            } catch (e) {
              alert(A.friendlyError(e, "تعذر إخفاء الرسالة"));
            }
          };
        });

        A.status("globalChatStatus", `${data?.length || 0} رسالة`);
      } catch (e) {
        console.error(e);
        A.status("globalChatStatus", "تعذر تحميل الدردشة العامة", true);
      }
    }

    document.getElementById("refreshBtn")?.addEventListener("click", load);
    await load();
  });
});
