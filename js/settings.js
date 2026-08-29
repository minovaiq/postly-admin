document.addEventListener("DOMContentLoaded", () => {
  window.postlyAdmin.boot(async () => {
    const A = window.postlyAdmin;

    let selectedUser = null;
    let selectedUserDetails = null;
    let searchTimer = null;
    let errorSummaryRows = [];

    const userControlModal =
      document.getElementById("userControlModal");

    const searchInput =
      document.getElementById("controlUserSearch");

    const resultsBox =
      document.getElementById("controlUserResults");

    function text(id, value) {
      const el = document.getElementById(id);
      if (el) el.textContent = value ?? "";
    }

    function escapeFilter(value) {
      return String(value || "")
        .replace(/[,%()]/g, " ")
        .trim();
    }

    function initials(name, username) {
      const source = String(name || username || "P").trim();
      return source.charAt(0).toUpperCase() || "P";
    }

    function statusLabel(status) {
      switch (status) {
        case "approved": return "تمت الموافقة";
        case "rejected": return "مرفوض";
        case "open": return "مفتوح";
        case "reviewing": return "قيد المراجعة";
        case "resolved": return "تم الحل";
        default: return status || "—";
      }
    }

    function setPill(id, label, kind) {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = label;
      el.classList.remove(
        "pill-ok",
        "pill-danger",
        "pill-warning",
        "pill-neutral"
      );
      el.classList.add(kind || "pill-neutral");
    }


function errorTypeLabel(type) {
  switch (type) {
    case "rpc":
      return "RPC";
    case "image_upload":
      return "رفع صور";
    case "message_send":
      return "إرسال رسائل";
    case "network":
      return "شبكة";
    case "timeout":
      return "Timeout";
    case "other":
      return "أخرى";
    default:
      return type || "—";
  }
}

function renderErrorSummary() {
  const filter =
    document.getElementById("errorTypeFilter")
      ?.value || "all";

  const rows =
    errorSummaryRows.filter(row =>
      filter === "all" ||
      row.error_type === filter
    );

  const body =
    document.getElementById("settingsErrorRows");

  if (!body) return;

  body.innerHTML = "";

  if (!rows.length) {
    body.innerHTML = `
      <tr>
        <td colspan="6" class="empty-table-cell">
          لا توجد أخطاء مسجلة
        </td>
      </tr>
    `;
  } else {
    for (const row of rows) {
      const tr = document.createElement("tr");

      tr.innerHTML = `
        <td>
          <span class="error-type-chip">
            ${A.safe(errorTypeLabel(row.error_type))}
          </span>
        </td>

        <td>
          ${A.safe(row.operation_name || "—")}
        </td>

        <td>
          <strong>
            ${Number(row.occurrences || 0)}
          </strong>
        </td>

        <td>
          ${Number(row.affected_users || 0)}
        </td>

        <td>
          ${A.dateTime(row.last_occurred_at)}
        </td>

        <td class="wide-text">
          ${A.safe(row.latest_message || "—")}
        </td>
      `;

      body.appendChild(tr);
    }
  }

  const totalOccurrences =
    rows.reduce(
      (sum, row) =>
        sum + Number(row.occurrences || 0),
      0
    );

  const affectedUsers =
    rows.reduce(
      (max, row) =>
        Math.max(
          max,
          Number(row.affected_users || 0)
        ),
      0
    );

  const latest =
    rows
      .map(row => row.last_occurred_at)
      .filter(Boolean)
      .sort(
        (a, b) =>
          new Date(b).getTime() -
          new Date(a).getTime()
      )[0];

  text(
    "errorTypesCount",
    rows.length
  );

  text(
    "errorOccurrencesCount",
    totalOccurrences
  );

  text(
    "errorAffectedUsersCount",
    affectedUsers
  );

  text(
    "errorLastOccurred",
    latest
      ? A.dateTime(latest)
      : "—"
  );

  A.status(
    "settingsErrorStatus",
    `${rows.length} نوع خطأ`
  );
}

async function loadErrorSummary() {
  const body =
    document.getElementById("settingsErrorRows");

  if (!body) return;

  A.status(
    "settingsErrorStatus",
    "جاري تحميل سجل الأخطاء..."
  );

  try {
    const rows =
      await A.rpc(
        "admin_get_error_summary",
        {
          result_limit: 200
        }
      );

    errorSummaryRows =
      Array.isArray(rows)
        ? rows
        : [];

    renderErrorSummary();

  } catch (e) {
    console.error(
      "admin_get_error_summary failed:",
      e
    );

    body.innerHTML = `
      <tr>
        <td colspan="6" class="empty-table-cell error-text">
          تعذر تحميل سجل الأخطاء
        </td>
      </tr>
    `;

    A.status(
      "settingsErrorStatus",
      e?.message ||
        A.friendlyError(
          e,
          "تعذر تحميل سجل الأخطاء"
        ),
      true
    );
  }
}

    async function loadSettings() {
      const [wallet, ads] = await Promise.all([
        A.db.from("wallet_payment_settings")
          .select("account_label,account_number,note,is_active")
          .eq("id", 1)
          .maybeSingle(),

        A.db.from("ad_purchase_settings")
          .select("one_day,two_days,three_days,seven_days,thirty_days,is_active")
          .eq("id", 1)
          .maybeSingle()
      ]);

      if (wallet.data) {
        document.getElementById("accountLabel").value =
          wallet.data.account_label || "";

        document.getElementById("accountNumber").value =
          wallet.data.account_number || "";

        document.getElementById("accountNote").value =
          wallet.data.note || "";

        document.getElementById("accountActive").checked =
          !!wallet.data.is_active;
      }

      if (ads.data) {
        document.getElementById("ad1").value = ads.data.one_day;
        document.getElementById("ad2").value = ads.data.two_days;
        document.getElementById("ad3").value = ads.data.three_days;
        document.getElementById("ad7").value = ads.data.seven_days;
        document.getElementById("ad30").value = ads.data.thirty_days;
        document.getElementById("adsActive").checked = !!ads.data.is_active;
      }
    }

    async function searchUsers() {
      const raw = (searchInput?.value || "").trim();

      if (!raw) {
        resultsBox?.classList.add("hidden");
        if (resultsBox) resultsBox.innerHTML = "";
        A.status("controlUserStatus", "");
        return;
      }

      const clean = escapeFilter(raw.replace(/^@/, ""));

      A.status("controlUserStatus", "جاري البحث...");

      let query = A.db
        .from("profiles")
        .select("id,username,full_name,avatar_url,is_verified,created_at")
        .limit(8);

      query = query.or(
        `username.ilike.%${clean}%,full_name.ilike.%${clean}%`
      );

      const { data, error } = await query;

      if (error) {
        console.error(error);
        A.status(
          "controlUserStatus",
          "تعذر البحث عن المستخدم",
          true
        );
        return;
      }

      resultsBox.innerHTML = "";

      if (!data?.length) {
        resultsBox.innerHTML =
          '<div class="user-search-empty">لا يوجد مستخدم بهذا الاسم أو اليوزر</div>';

        resultsBox.classList.remove("hidden");

        A.status("controlUserStatus", "0 نتيجة");
        return;
      }

      for (const user of data) {
        const item = document.createElement("button");
        item.type = "button";
        item.className = "user-search-result";

        item.innerHTML = `
          <span class="user-search-avatar">
            ${A.safe(initials(user.full_name, user.username))}
          </span>

          <span class="user-search-info">
            <strong>
              ${A.safe(user.full_name || "بدون اسم")}
              ${user.is_verified ? '<span class="verified-dot">✓</span>' : ""}
            </strong>

            <small>
              @${A.safe(user.username || "—")}
            </small>
          </span>

          <span class="user-search-open">فتح</span>
        `;

        item.addEventListener("click", () => {
          openUserControl(user);
        });

        resultsBox.appendChild(item);
      }

      resultsBox.classList.remove("hidden");
      A.status(
        "controlUserStatus",
        `${data.length} نتيجة`
      );
    }

    async function safeSingle(table, select, filter) {
      try {
        let q = A.db.from(table).select(select);

        for (const [column, value] of Object.entries(filter)) {
          q = q.eq(column, value);
        }

        const { data, error } = await q.maybeSingle();

        if (error) {
          console.warn(`${table}:`, error.message);
          return null;
        }

        return data || null;
      } catch (e) {
        console.warn(`${table}:`, e);
        return null;
      }
    }

    async function safeList(
      table,
      select,
      filterColumn,
      filterValue,
      limit = 10
    ) {
      try {
        const { data, error } = await A.db
          .from(table)
          .select(select)
          .eq(filterColumn, filterValue)
          .order("created_at", { ascending: false })
          .limit(limit);

        if (error) {
          console.warn(`${table}:`, error.message);
          return [];
        }

        return data || [];
      } catch (e) {
        console.warn(`${table}:`, e);
        return [];
      }
    }

    async function countFor(
      table,
      filterColumn,
      filterValue,
      extra = null
    ) {
      try {
        let q = A.db
          .from(table)
          .select("*", { count: "exact", head: true })
          .eq(filterColumn, filterValue);

        if (extra) q = extra(q);

        const { count, error } = await q;

        if (error) return 0;
        return count || 0;
      } catch (_) {
        return 0;
      }
    }

    function renderTransactions(rows) {
      const box = document.getElementById("ucTransactionsList");
      text("ucTransactionsCount", rows.length);

      if (!rows.length) {
        box.innerHTML =
          '<div class="compact-empty">لا توجد حركات مالية</div>';
        return;
      }

      box.innerHTML = rows.map(row => {
        const amount = Number(row.amount || 0);
        const cls = amount < 0 ? "money-out" : "money-in";

        return `
          <div class="compact-list-item">
            <div>
              <strong>${A.safe(row.note || row.transaction_type || "حركة محفظة")}</strong>
              <small>${A.dateTime(row.created_at)}</small>
            </div>
            <span class="${cls}">
              ${amount > 0 ? "+" : ""}${A.money(amount)} د.ع
            </span>
          </div>
        `;
      }).join("");
    }

    function renderTopups(rows) {
      const box = document.getElementById("ucTopupsList");
      text("ucTopupsCount", rows.length);

      if (!rows.length) {
        box.innerHTML =
          '<div class="compact-empty">لا توجد طلبات رصيد</div>';
        return;
      }

      box.innerHTML = rows.map(row => `
        <div class="compact-list-item">
          <div>
            <strong>${A.money(row.requested_amount)} د.ع</strong>
            <small>${A.dateTime(row.created_at)}</small>
          </div>
          <span>${A.safe(statusLabel(row.status))}</span>
        </div>
      `).join("");
    }

    function renderReports(rows) {
      const box = document.getElementById("ucReportsList");

      text("ucReportsListCount", rows.length);

      if (!rows.length) {
        box.innerHTML =
          '<div class="compact-empty">لا توجد بلاغات على الحساب</div>';
        return;
      }

      box.innerHTML = rows.map(row => `
        <div class="compact-list-item compact-list-item-stack">
          <div>
            <strong>${A.safe(row.reason || "بلاغ")}</strong>
            <small>${A.dateTime(row.created_at)}</small>
          </div>
          <span>${A.safe(statusLabel(row.status))}</span>
          <p>${A.safe(row.details || "")}</p>
        </div>
      `).join("");
    }

    function renderActivities(posts, comments) {
      const activities = [
        ...posts.map(row => ({
          type: "منشور",
          content: row.content,
          created_at: row.created_at
        })),

        ...comments.map(row => ({
          type: "تعليق",
          content: row.content,
          created_at: row.created_at
        }))
      ]
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() -
            new Date(a.created_at).getTime()
        )
        .slice(0, 10);

      const box =
        document.getElementById("ucActivitiesList");

      text("ucActivitiesCount", activities.length);

      if (!activities.length) {
        box.innerHTML =
          '<div class="compact-empty">لا توجد نشاطات حديثة</div>';
        return;
      }

      box.innerHTML = activities.map(item => `
        <div class="compact-list-item compact-list-item-stack">
          <div>
            <strong>${A.safe(item.type)}</strong>
            <small>${A.dateTime(item.created_at)}</small>
          </div>
          <p>${A.safe(String(item.content || "").slice(0, 150))}</p>
        </div>
      `).join("");
    }

    async function loadUserControl(userId) {
      A.status(
        "userControlModalStatus",
        "جاري تحميل بيانات المستخدم..."
      );

      const profilePromise = A.db
        .from("profiles")
        .select(
          "id,username,full_name,avatar_url,bio,country,created_at," +
          "is_verified,verification_plan,verification_started_at,verification_ends_at"
        )
        .eq("id", userId)
        .maybeSingle();

      const walletPromise =
        safeSingle(
          "wallet_accounts",
          "user_id,balance,updated_at",
          { user_id: userId }
        );

      const banPromise =
        safeSingle(
          "admin_user_bans",
          "user_id,reason,banned_at,is_active",
          { user_id: userId }
        );

      const walletSecurityPromise =
        safeSingle(
          "wallet_security",
          "user_id,is_frozen,freeze_reason,frozen_at",
          { user_id: userId }
        );

      const transactionsPromise =
        safeList(
          "wallet_transactions",
          "id,amount,transaction_type,note,created_at",
          "user_id",
          userId,
          10
        );

      const topupsPromise =
        safeList(
          "wallet_topup_requests",
          "id,requested_amount,status,created_at,review_note",
          "user_id",
          userId,
          10
        );

      const reportsPromise =
        safeList(
          "support_reports",
          "id,reason,details,status,created_at,reporter_username",
          "reported_user_id",
          userId,
          10
        );

      const postsPromise =
        safeList(
          "posts",
          "id,content,created_at,is_deleted",
          "author_id",
          userId,
          8
        );

      const commentsPromise =
        safeList(
          "post_comments",
          "id,content,created_at,is_deleted",
          "author_id",
          userId,
          8
        );

      const countsPromise = Promise.all([
        countFor(
          "support_reports",
          "reported_user_id",
          userId
        ),
        countFor(
          "posts",
          "author_id",
          userId,
          q => q.eq("is_deleted", false)
        ),
        countFor(
          "post_comments",
          "author_id",
          userId,
          q => q.eq("is_deleted", false)
        )
      ]);

      const [
        profileResult,
        wallet,
        ban,
        walletSecurity,
        transactions,
        topups,
        reports,
        posts,
        comments,
        counts
      ] = await Promise.all([
        profilePromise,
        walletPromise,
        banPromise,
        walletSecurityPromise,
        transactionsPromise,
        topupsPromise,
        reportsPromise,
        postsPromise,
        commentsPromise,
        countsPromise
      ]);

      if (profileResult.error || !profileResult.data) {
        A.status(
          "userControlModalStatus",
          "تعذر تحميل ملف المستخدم",
          true
        );
        return;
      }

      const profile = profileResult.data;

      selectedUser = profile;

      selectedUserDetails = {
        profile,
        wallet,
        ban,
        walletSecurity
      };

      text(
        "ucFullName",
        profile.full_name || "بدون اسم"
      );

      text(
        "ucUsername",
        `@${profile.username || "—"}`
      );

      text(
        "ucAvatar",
        initials(profile.full_name, profile.username)
      );

      text(
        "ucBalance",
        `${A.money(wallet?.balance || 0)} د.ع`
      );

      text(
        "ucReportsCount",
        counts[0]
      );

      text(
        "ucPostsCount",
        counts[1]
      );

      text(
        "ucCommentsCount",
        counts[2]
      );

      text(
        "ucUserId",
        profile.id
      );

      setPill(
        "ucVerificationStatus",
        profile.is_verified
          ? "موثّق"
          : "غير موثّق",
        profile.is_verified
          ? "pill-ok"
          : "pill-neutral"
      );

      const banned =
        !!ban?.is_active;

      setPill(
        "ucBanStatus",
        banned
          ? "الحساب محظور"
          : "غير محظور",
        banned
          ? "pill-danger"
          : "pill-ok"
      );

      const frozen =
        !!walletSecurity?.is_frozen;

      setPill(
        "ucWalletFreezeStatus",
        frozen
          ? "المحفظة مجمّدة"
          : "المحفظة فعالة",
        frozen
          ? "pill-warning"
          : "pill-ok"
      );

      const verificationBtn =
        document.getElementById("ucVerificationBtn");

      verificationBtn.textContent =
        profile.is_verified
          ? "إلغاء التوثيق"
          : "تفعيل التوثيق";

      verificationBtn.className =
        profile.is_verified
          ? "btn btn-danger"
          : "btn btn-outline";

      const freezeBtn =
        document.getElementById("ucFreezeWalletBtn");

      freezeBtn.textContent =
        frozen
          ? "رفع تجميد المحفظة"
          : "تجميد المحفظة";

      freezeBtn.className =
        frozen
          ? "btn btn-outline"
          : "btn btn-danger";

      const banBtn =
        document.getElementById("ucBanBtn");

      banBtn.textContent =
        banned
          ? "رفع حظر الحساب"
          : "حظر الحساب";

      banBtn.className =
        banned
          ? "btn btn-outline"
          : "btn btn-danger";

      renderTransactions(transactions);
      renderTopups(topups);
      renderReports(reports);

      renderActivities(
        posts.filter(x => !x.is_deleted),
        comments.filter(x => !x.is_deleted)
      );

      A.status(
        "userControlModalStatus",
        ""
      );
    }

    async function openUserControl(user) {
      selectedUser = user;

      resultsBox?.classList.add("hidden");

      userControlModal?.classList.remove("hidden");

      await loadUserControl(user.id);
    }

    function closeUserControl() {
      selectedUser = null;
      selectedUserDetails = null;
      userControlModal?.classList.add("hidden");
      A.status("userControlModalStatus", "");
    }

    document.getElementById(
      "controlUserSearchBtn"
    )?.addEventListener(
      "click",
      searchUsers
    );

    searchInput?.addEventListener(
      "input",
      () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(
          searchUsers,
          220
        );
      }
    );

    searchInput?.addEventListener(
      "keydown",
      event => {
        if (event.key === "Enter") {
          clearTimeout(searchTimer);
          searchUsers();
        }
      }
    );

    document.getElementById(
      "closeUserControlModal"
    )?.addEventListener(
      "click",
      closeUserControl
    );

    userControlModal?.addEventListener(
      "click",
      event => {
        if (event.target === userControlModal) {
          closeUserControl();
        }
      }
    );

    document.getElementById(
      "ucCopyUserId"
    )?.addEventListener(
      "click",
      async () => {
        if (!selectedUser?.id) return;

        try {
          await navigator.clipboard.writeText(
            selectedUser.id
          );

          A.status(
            "userControlModalStatus",
            "تم نسخ User ID"
          );
        } catch (_) {
          A.status(
            "userControlModalStatus",
            "تعذر النسخ",
            true
          );
        }
      }
    );

    document.getElementById(
      "ucAdjustWalletBtn"
    )?.addEventListener(
      "click",
      async () => {
        if (!selectedUser) return;

        const raw = prompt(
          `تعديل رصيد @${selectedUser.username || "user"}\n` +
          "مثال: 5000 للإضافة أو -5000 للخصم",
          ""
        );

        if (raw === null) return;

        const delta = Number(raw);

        if (!Number.isFinite(delta) || delta === 0) {
          alert("المبلغ غير صحيح");
          return;
        }

        const note =
          prompt(
            "سبب التعديل:",
            "تعديل من مركز التحكم بالمستخدم"
          ) || "";

        try {
          await A.rpc(
            "admin_adjust_wallet",
            {
              target_user_id:
                selectedUser.id,

              amount_delta:
                delta,

              admin_note:
                note
            }
          );

          await loadUserControl(
            selectedUser.id
          );

          A.status(
            "userControlModalStatus",
            "تم تعديل الرصيد"
          );
        } catch (e) {
          A.status(
            "userControlModalStatus",
            A.friendlyError(
              e,
              "تعذر تعديل الرصيد"
            ),
            true
          );
        }
      }
    );

    document.getElementById(
      "ucVerificationBtn"
    )?.addEventListener(
      "click",
      async () => {
        if (!selectedUserDetails) return;

        const enabled =
          !selectedUserDetails
            .profile
            .is_verified;

        let days = 0;

        if (enabled) {
          days = Number(
            prompt(
              "مدة التوثيق بالأيام:",
              "30"
            )
          );

          if (
            !Number.isFinite(days) ||
            days <= 0
          ) {
            return;
          }
        }

        const confirmText =
          enabled
            ? "تفعيل توثيق هذا المستخدم؟"
            : "إلغاء توثيق هذا المستخدم؟";

        if (!confirm(confirmText)) return;

        try {
          await A.rpc(
            "admin_set_user_verification",
            {
              target_user_id:
                selectedUser.id,

              enabled_value:
                enabled,

              duration_days_value:
                days,

              admin_note:
                "إجراء من مركز التحكم بالمستخدم"
            }
          );

          await loadUserControl(
            selectedUser.id
          );
        } catch (e) {
          A.status(
            "userControlModalStatus",
            A.friendlyError(
              e,
              "تعذر تعديل التوثيق"
            ),
            true
          );
        }
      }
    );

    document.getElementById(
      "ucBanBtn"
    )?.addEventListener(
      "click",
      async () => {
        if (!selectedUserDetails) return;

        const banned =
          !!selectedUserDetails
            .ban
            ?.is_active;

        try {
          if (banned) {
            if (
              !confirm(
                "رفع الحظر عن هذا الحساب؟"
              )
            ) return;

            await A.rpc(
              "admin_unban_user",
              {
                target_user_id:
                  selectedUser.id
              }
            );
          } else {
            const reason =
              prompt(
                "سبب حظر الحساب:",
                "مخالفة شروط الاستخدام"
              );

            if (
              reason === null ||
              !reason.trim()
            ) return;

            if (
              !confirm(
                "سيتم حظر الحساب من التطبيق. تأكيد؟"
              )
            ) return;

            await A.rpc(
              "admin_ban_user",
              {
                target_user_id:
                  selectedUser.id,

                reason_value:
                  reason.trim()
              }
            );
          }

          await loadUserControl(
            selectedUser.id
          );
        } catch (e) {
          A.status(
            "userControlModalStatus",
            A.friendlyError(
              e,
              "تعذر تعديل حالة الحظر"
            ),
            true
          );
        }
      }
    );

    document.getElementById(
      "ucFreezeWalletBtn"
    )?.addEventListener(
      "click",
      async () => {
        if (!selectedUserDetails) return;

        const frozen =
          !!selectedUserDetails
            .walletSecurity
            ?.is_frozen;

        let reason = null;

        if (!frozen) {
          reason =
            prompt(
              "سبب تجميد المحفظة:",
              "مراجعة أمنية"
            );

          if (
            reason === null ||
            !reason.trim()
          ) return;
        }

        const message =
          frozen
            ? "رفع تجميد المحفظة؟"
            : "تجميد المحفظة ومنع أي تغيير على الرصيد؟";

        if (!confirm(message)) return;

        try {
          await A.rpc(
            "admin_set_wallet_frozen",
            {
              target_user_id:
                selectedUser.id,

              frozen_value:
                !frozen,

              reason_value:
                reason
            }
          );

          await loadUserControl(
            selectedUser.id
          );
        } catch (e) {
          A.status(
            "userControlModalStatus",
            A.friendlyError(
              e,
              "تعذر تعديل حالة المحفظة"
            ),
            true
          );
        }
      }
    );

    document.getElementById(
      "ucRevokeSessionsBtn"
    )?.addEventListener(
      "click",
      async () => {
        if (!selectedUser) return;

        if (
          !confirm(
            "إنهاء كل جلسات هذا المستخدم على أجهزته؟"
          )
        ) return;

        try {
          const result =
            await A.rpc(
              "admin_revoke_user_sessions",
              {
                target_user_id:
                  selectedUser.id
              }
            );

          const count =
            Number(result || 0);

          A.status(
            "userControlModalStatus",
            `تم إنهاء ${count} جلسة`
          );
        } catch (e) {
          A.status(
            "userControlModalStatus",
            A.friendlyError(
              e,
              "تعذر إنهاء جلسات المستخدم"
            ),
            true
          );
        }
      }
    );

    document.getElementById(
      "saveWalletSettings"
    )?.addEventListener(
      "click",
      async () => {
        try {
          await A.rpc(
            "admin_set_wallet_payment_settings",
            {
              label_value:
                document
                  .getElementById("accountLabel")
                  .value
                  .trim(),

              number_value:
                document
                  .getElementById("accountNumber")
                  .value
                  .trim(),

              note_value:
                document
                  .getElementById("accountNote")
                  .value
                  .trim(),

              active_value:
                document
                  .getElementById("accountActive")
                  .checked
            }
          );

          A.status(
            "settingsStatus",
            "تم حفظ حساب التحويل"
          );
        } catch (e) {
          A.status(
            "settingsStatus",
            A.friendlyError(
              e,
              "تعذر الحفظ"
            ),
            true
          );
        }
      }
    );

    document.getElementById(
      "saveAdPrices"
    )?.addEventListener(
      "click",
      async () => {
        try {
          await A.rpc(
            "admin_set_ad_prices",
            {
              one_day_value:
                Number(
                  document
                    .getElementById("ad1")
                    .value
                ),

              two_days_value:
                Number(
                  document
                    .getElementById("ad2")
                    .value
                ),

              three_days_value:
                Number(
                  document
                    .getElementById("ad3")
                    .value
                ),

              seven_days_value:
                Number(
                  document
                    .getElementById("ad7")
                    .value
                ),

              thirty_days_value:
                Number(
                  document
                    .getElementById("ad30")
                    .value
                ),

              active_value:
                document
                  .getElementById("adsActive")
                  .checked
            }
          );

          A.status(
            "settingsStatus",
            "تم حفظ أسعار الإعلانات"
          );
        } catch (e) {
          A.status(
            "settingsStatus",
            A.friendlyError(
              e,
              "تعذر حفظ أسعار الإعلانات"
            ),
            true
          );
        }
      }
    );


document.getElementById(
  "refreshErrorLogs"
)?.addEventListener(
  "click",
  loadErrorSummary
);

document.getElementById(
  "errorTypeFilter"
)?.addEventListener(
  "change",
  renderErrorSummary
);

    document.getElementById(
      "refreshBtn"
    )?.addEventListener(
      "click",
      async () => {
        await Promise.all([
          loadSettings(),
          loadErrorSummary()
        ]);

        if (selectedUser?.id) {
          await loadUserControl(
            selectedUser.id
          );
        }
      }
    );

    await Promise.all([
      loadSettings(),
      loadErrorSummary()
    ]);
  });
});
