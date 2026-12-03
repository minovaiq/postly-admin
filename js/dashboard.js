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



    const A = window.postlyAdmin;
    const fmt = n => Number(n || 0).toLocaleString("en-US");
    const money = n => A.money(n) + " د.ع";
    const date = v => v ? new Date(v).toLocaleString("ar-IQ", {timeZone:"Asia/Baghdad"}) : "—";
    const todayStart = () => {
      const d = new Date(Date.now() + 10800000);
      d.setUTCHours(0,0,0,0);
      return new Date(d.getTime() - 10800000).toISOString();
    };
    async function allRows(table, columns, orderColumn, configure = q => q) {
      const result = [];
      for (let start = 0; ; start += 500) {
        const q = A.db.from(table).select(columns).order(orderColumn,{ascending:true});
        const {data,error} = await configure(q).range(start,start+499);
        if (error) throw error;
        result.push(...(data || []));
        if (!data || data.length < 500) return result;
      }
    }
    async function versionData() {
      const [profiles,logs] = await Promise.all([
        allRows("profiles","id","id"),
        allRows("app_error_logs","id,user_id,app_version,created_at","id",q=>q.not("app_version","is",null).not("user_id","is",null))
      ]);
      const ids = new Set(profiles.map(p=>p.id));
      const latest = new Map();
      for (const log of logs) {
        const version = String(log.app_version ?? "").trim();
        if (!version || !ids.has(log.user_id)) continue;
        const prev = latest.get(log.user_id);
        const timestamp = Date.parse(log.created_at) || 0;
        if (!prev || timestamp > prev.timestamp || (timestamp === prev.timestamp && log.id > prev.id)) latest.set(log.user_id,{version,timestamp,id:log.id});
      }
      const grouped = new Map();
      for (const row of latest.values()) grouped.set(row.version,(grouped.get(row.version)||0)+1);
      const rows = [...grouped].sort((a,b)=>b[0].localeCompare(a[0],"en",{numeric:true}));
      rows.push(["غير معروف",ids.size-latest.size]);
      return {known:latest.size,total:ids.size,rows:rows.map(([v,n])=>[v,fmt(n),(ids.size?n/ids.size*100:0).toFixed(1)+"%"])};
    }
    let versionPromise;
    function fetchVersions() {
      if (!versionPromise) versionPromise = versionData().finally(()=>{versionPromise=null;});
      return versionPromise;
    }
    async function loadVersions() {
      const el = document.getElementById("versionKnownCount");
      try { const d=await fetchVersions(); el.textContent=fmt(d.known)+" / "+fmt(d.total); }
      catch(e) { console.error("Version stats",e); el.textContent="—"; }
    }

    async function recent(table,columns,filter=q=>q,order="created_at",ascending=false) {
      const {data,error,count:total}=await filter(A.db.from(table).select(columns,{count:"exact"}))
        .order(order,{ascending}).limit(100);
      if(error) throw error;
      return {rows:data||[],total:total??(data||[]).length};
    }
    function username(p,id) { return p?.username ? "@"+p.username : (p?.full_name || (id ? id.slice(0,8)+"…" : "—")); }
    async function named(rows,key) {
      const ids=[...new Set(rows.map(r=>r[key]).filter(Boolean))];
      const map=new Map();
      for(let i=0;i<ids.length;i+=50) {
        const result=await A.profilesMap(ids.slice(i,i+50));
        for(const [id,p] of result) map.set(id,p);
      }
      return r=>username(map.get(r[key]),r[key]);
    }
    const profileColumns="id,username,full_name,is_verified,created_at";
    async function people(verified=false) {
      const d=await recent("profiles",profileColumns,q=>verified?q.eq("is_verified",true):q);
      return {summary:"إجمالي الحسابات: "+fmt(d.total),total:d.total,headers:["المستخدم","الاسم","التسجيل"],rows:d.rows.map(p=>[username(p,p.id),p.full_name||"—",date(p.created_at)])};
    }
    let presencePromise, storyPromise;
    function presenceStats() {
      if (!presencePromise) presencePromise=A.rpc("admin_get_presence_stats").then(d=>Array.isArray(d)?d[0]:d).finally(()=>{presencePromise=null;});
      return presencePromise;
    }
    function storyStats() {
      if (!storyPromise) storyPromise=A.rpc("admin_get_story_dashboard_data").finally(()=>{storyPromise=null;});
      return storyPromise;
    }
    async function presenceDetails(online) {
      const {data,error,count:total}=await A.db.rpc(online?"admin_get_online_users":"admin_get_active_24h_users",{}, {count:"exact"}).range(0,99);
      if(error)throw error;
      const rows=data||[], n=total??rows.length;
      return {summary:"عدد المستخدمين: "+fmt(n),total:n,headers:["المستخدم","الاسم","آخر ظهور"],rows:rows.map(p=>[username(p,p.user_id),p.full_name||"—",date(p.last_seen)])};
    }
    const details={
      onlineNowCount:{title:"المتصلون الآن",note:"المستخدمون الذين سجلوا نشاطاً خلال آخر دقيقتين.",get:()=>presenceDetails(true)},
      active24hCount:{title:"المتصلون آخر 24 ساعة",note:"المستخدمون الذين سجلوا نشاطاً خلال آخر 24 ساعة، وليس تسجيل الدخول فقط.",get:()=>presenceDetails(false)},
      weekStarsCount:{title:"نجوم الأسبوع",note:"الترتيب بحسب عدد المنشورات، وفق قائمة نجوم الأسبوع الموجودة في التطبيق.",link:"week-stars.html",get:async()=>{
        const d=await recent("week_stars_v2","user_id,full_name,username,posts_count,is_verified",q=>q,"posts_count");
        return {summary:"نجوم الأسبوع: "+fmt(d.total),total:d.total,headers:["الترتيب","المستخدم","المنشورات"],rows:d.rows.map((p,i)=>[i+1,username(p,p.user_id)+(p.is_verified?" ✓":""),fmt(p.posts_count)])};
      }},
      allPostsCount:{title:"إجمالي المنشورات",note:"جميع المنشورات غير المحذوفة، منذ إطلاق التطبيق.",link:"posts.html",get:async()=>{
        const d=await recent("posts","id,author_id,content,created_at",q=>q.or("is_deleted.is.null,is_deleted.eq.false"));
        const name=await named(d.rows,"author_id");
        return {summary:"إجمالي المنشورات: "+fmt(d.total),total:d.total,headers:["الناشر","المنشور","التاريخ"],rows:d.rows.map(r=>[name(r),r.content||"—",date(r.created_at)])};
      }},
      storiesCount:{title:"الستوريات",note:"إجمالي القصص الموجودة في قاعدة البيانات، مع حالة النشر والمشاهدات والإعجابات. القصص المحذوفة نهائياً لا تدخل في العدد.",get:async()=>{
        const d=await storyStats();
        return {summary:"الإجمالي: "+fmt(d.total)+" | النشطة: "+fmt(d.active)+" | المنتهية: "+fmt(d.expired)+" | اليوم: "+fmt(d.today),total:Number(d.total),headers:["الناشر / الوقت","الحالة","المشاهدات","الإعجابات"],rows:(d.rows||[]).map(r=>[(r.username?"@"+r.username:"—")+" — "+date(r.created_at),r.active?"نشطة":"منتهية",fmt(r.views),fmt(r.likes)])};
      }},

      usersCount:{title:"المستخدمون",note:"أحدث الحسابات المسجلة.",link:"users.html",get:()=>people()},
      verifiedCount:{title:"المستخدمون الموثقون",note:"الحسابات التي تحمل علامة التوثيق.",link:"verification.html",get:()=>people(true)},
      pendingTopupsCount:{title:"طلبات الرصيد المعلقة",note:"طلبات الشحن بانتظار المراجعة.",link:"topup-requests.html",get:async()=>{
        const d=await recent("wallet_topup_requests","id,user_id,requested_amount,created_at",q=>q.eq("status","pending"));
        const name=await named(d.rows,"user_id");
        return {summary:"الطلبات المعلقة: "+fmt(d.total),total:d.total,headers:["المستخدم","المبلغ","التاريخ"],rows:d.rows.map(r=>[name(r),money(r.requested_amount),date(r.created_at)])};
      }},
      activeAdsCount:{title:"الإعلانات الفعالة",note:"إعلانات المحفظة المفعلة وفق نفس شرط الإحصائية.",link:"ads.html",get:async()=>{
        const d=await recent("wallet_feed_ads","id,username_snapshot,ad_text,ends_at,created_at",q=>q.eq("is_active",true));
        return {summary:"الإعلانات الفعالة: "+fmt(d.total),total:d.total,headers:["المعلن","الإعلان","الانتهاء"],rows:d.rows.map(r=>[r.username_snapshot||"—",r.ad_text||"—",date(r.ends_at)])};
      }},
      openReportsCount:{title:"البلاغات الجديدة",note:"البلاغات المفتوحة بانتظار المراجعة.",link:"reports.html",get:async()=>{
        const d=await recent("support_reports","id,reporter_username,reported_username,reason,created_at",q=>q.eq("status","open"));
        return {summary:"البلاغات المفتوحة: "+fmt(d.total),total:d.total,headers:["المبلّغ","الحساب المبلّغ عنه","السبب","التاريخ"],rows:d.rows.map(r=>[r.reporter_username||"—",r.reported_username||"—",r.reason||"—",date(r.created_at)])};
      }},
      postsCount:{title:"منشورات اليوم",note:"من بداية اليوم بتوقيت بغداد، بنفس شرط مربع الإحصائية.",link:"posts.html",get:async()=>{
        const d=await recent("posts","id,author_id,content,created_at,is_deleted",q=>q.gte("created_at",todayStart()));
        const name=await named(d.rows,"author_id");
        return {summary:"منشورات اليوم: "+fmt(d.total),total:d.total,headers:["الناشر","المنشور","التاريخ"],rows:d.rows.map(r=>[name(r),(r.is_deleted?"[محذوف] ":"")+(r.content||"—"),date(r.created_at)])};
      }},
      totalWalletBalance:{title:"إجمالي رصيد المحفظة",note:"أرصدة المستخدمين مرتبة من الأعلى إلى الأقل.",link:"wallets.html",get:async()=>{
        const [all,d]=await Promise.all([allRows("wallet_accounts","balance","user_id"),recent("wallet_accounts","user_id,balance,updated_at",q=>q,"balance")]);
        const name=await named(d.rows,"user_id");
        return {summary:"إجمالي الرصيد: "+money(all.reduce((s,r)=>s+Number(r.balance||0),0)),total:d.total,headers:["المستخدم","الرصيد","آخر تحديث"],rows:d.rows.map(r=>[name(r),money(r.balance),date(r.updated_at)])};
      }},
      versionKnownCount:{title:"المستخدمون حسب إصدار التطبيق",note:"آخر إصدار مرصود من سجلات الأخطاء، وليس بالضرورة الإصدار المثبت حالياً. الحسابات دون إصدار مرصود تظهر ضمن غير معروف.",get:async()=>{
        const d=await fetchVersions();
        return {summary:"إجمالي الحسابات: "+fmt(d.total)+" | الإصدار المرصود: "+fmt(d.known),headers:["الإصدار","المستخدمون","النسبة"],rows:d.rows};
      }}
    };
    // Add missing cards without replacing any existing dashboard cards.
    for(const [id,label] of [
      ["onlineNowCount","المتصلون الآن"],
      ["active24hCount","المتصلون آخر 24 ساعة"],
      ["weekStarsCount","نجوم الأسبوع"],
      ["allPostsCount","إجمالي المنشورات"],
      ["storiesCount","الستوريات"],
      ["versionKnownCount","إصدارات التطبيق"]
    ]){
      if(document.getElementById(id))continue;
      const card=document.createElement("article");
      card.className="stat-card";
      const span=document.createElement("span");span.textContent=label;
      const value=document.createElement("strong");value.id=id;value.textContent="—";
      card.append(span,value);
      document.querySelector(".dashboard-grid").append(card);
    }
    const style=document.createElement("style");
    style.textContent=`
      .dashboard-grid .stat-card.stat-button{font:inherit;text-align:right;cursor:pointer;width:100%;color:inherit;min-width:0;align-items:stretch;transition:border-color .15s,background .15s}
      .dashboard-grid .stat-button:hover{border-color:var(--red);background:#fffafa}
      .dashboard-grid .stat-button:focus-visible{outline:2px solid var(--red);outline-offset:2px}
      .dashboard-grid .stat-button small{font-size:10px;color:var(--muted);font-weight:400;margin-top:auto}
      .dashboard-stat-dialog{width:min(480px,calc(100% - 24px));height:min(480px,85vh);max-height:85vh;max-width:calc(100% - 24px);border:1px solid var(--border);border-radius:12px;padding:16px;color:var(--text);background:var(--surface);font:inherit;overflow:hidden}
      .dashboard-stat-dialog::backdrop{background:#0007}
      .dashboard-stat-dialog[open]{display:flex;flex-direction:column;gap:9px}
      .dashboard-stat-dialog .ds-head,.dashboard-stat-dialog .ds-footer{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
      .dashboard-stat-dialog h2{margin:0;font-size:17px}
      .dashboard-stat-dialog p{margin:0}
      .dashboard-stat-dialog .ds-note,.dashboard-stat-dialog .ds-updated{font-size:11px;color:var(--muted)}
      .dashboard-stat-dialog .ds-scroll{flex:1;min-height:0;overflow:auto}
      .dashboard-stat-dialog table{width:100%;border-collapse:collapse;text-align:right;table-layout:fixed}
      .dashboard-stat-dialog th,.dashboard-stat-dialog td{padding:8px 4px;border-bottom:1px solid var(--border);overflow-wrap:anywhere;vertical-align:top;font-size:12px}
      .dashboard-stat-dialog th{position:sticky;top:0;background:var(--surface)}
    `;
    document.head.append(style);
    const dialog=document.createElement("dialog");
    dialog.className="dashboard-stat-dialog";
    dialog.dir="rtl";
    dialog.setAttribute("aria-labelledby","dashboardStatTitle");
    dialog.innerHTML='<div class="ds-head"><h2 id="dashboardStatTitle"></h2><button type="button" class="btn btn-outline" data-close>إغلاق</button></div><p class="ds-note"></p><p class="ds-status" role="status"></p><div class="ds-scroll"><table><thead></thead><tbody></tbody></table></div><p class="ds-updated"></p><div class="ds-footer"><button type="button" class="btn btn-outline" data-refresh>تحديث الإحصائية</button><a class="btn btn-outline" data-link hidden>عرض الكل</a></div>';
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s);
    let selected=null,request=0;
    function row(parent,values,tag="td") {
      const tr=document.createElement("tr");
      for(const value of values){const cell=document.createElement(tag);cell.textContent=String(value??"—");tr.append(cell);}
      parent.append(tr);
    }
    async function showDetails(id) {
      const config=details[id];
      if(!config)return;
      selected=id;
      const current=++request;
      $("#dashboardStatTitle").textContent=config.title;
      $(".ds-note").textContent=config.note;
      $(".ds-status").textContent="جاري تحميل التفاصيل...";
      $(".ds-updated").textContent="";
      $("thead").replaceChildren();$("tbody").replaceChildren();
      $("[data-refresh]").disabled=true;
      const link=$("[data-link]");
      link.hidden=!config.link;link.style.display=config.link?"":"none";
      if(config.link)link.href=config.link;else link.removeAttribute("href");
      if(!dialog.open)dialog.showModal();
      try{
        const d=await config.get();
        if(current!==request||!dialog.open)return;
        $(".ds-status").textContent=d.summary;
        row($("thead"),d.headers,"th");
        for(const values of d.rows)row($("tbody"),values);
        if(!d.rows.length){const tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=d.headers.length;td.textContent="لا توجد سجلات";tr.append(td);$("tbody").append(tr);}
        $(".ds-updated").textContent=(d.total>d.rows.length?"عرض "+fmt(d.rows.length)+" من "+fmt(d.total)+" | ":"")+"آخر تحديث: "+date(new Date());
      }catch(e){if(current===request){console.error("Dashboard details",id,e);$(".ds-status").textContent="تعذر تحميل التفاصيل. حاول مجدداً.";}}
      finally{if(current===request)$("[data-refresh]").disabled=false;}
    }
    for(const id of Object.keys(details)){
      const value=document.getElementById(id),card=value?.closest(".stat-card");
      if(!card)continue;
      const button=document.createElement("button");
      button.type="button";button.className="stat-card stat-button";
      button.setAttribute("aria-haspopup","dialog");
      while(card.firstChild)button.append(card.firstChild);
      const hint=document.createElement("small");hint.textContent="عرض التفاصيل";button.append(hint);
      card.replaceWith(button);
      button.addEventListener("click",()=>showDetails(id));
    }
    $("[data-close]").addEventListener("click",()=>dialog.close());
    $("[data-refresh]").addEventListener("click",()=>{if(selected)showDetails(selected);});
    dialog.addEventListener("close",()=>{request++;selected=null;});
    dialog.addEventListener("click",e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});

    let statsLoading = false;
    async function load() {
      if (statsLoading) return;
      statsLoading = true;
      const A = window.postlyAdmin;
      A.status("dashStatus", "جاري تحميل البيانات...");
      try {
        const baghdad = new Date(Date.now() + 3 * 60 * 60 * 1000);
        baghdad.setUTCHours(0, 0, 0, 0);
        const today = new Date(baghdad.getTime() - 3 * 60 * 60 * 1000);
        const tasks = {
          onlineNowCount: async () => {const d=await presenceStats(); if(!d)throw Error("Presence data unavailable"); return fmt(d.online_now);},
          active24hCount: async () => {const d=await presenceStats(); if(!d)throw Error("Presence data unavailable"); return fmt(d.active_24h);},
          weekStarsCount: () => count("week_stars_v2"),
          allPostsCount: () => count("posts",q=>q.or("is_deleted.is.null,is_deleted.eq.false")),
          storiesCount: async () => {const d=await storyStats(); if(!d)throw Error("Story data unavailable"); return fmt(d.total);},
          usersCount: () => count("profiles"),
          verifiedCount: () => count("profiles", q => q.eq("is_verified", true)),
          pendingTopupsCount: () => count("wallet_topup_requests", q => q.eq("status", "pending")),
          activeAdsCount: () => count("wallet_feed_ads", q => q.eq("is_active", true)),
          openReportsCount: () => count("support_reports", q => q.eq("status", "open")),
          postsCount: () => count("posts", q => q.gte("created_at", today.toISOString())),
          totalWalletBalance: async () => {
            const rows = await allRows("wallet_accounts", "balance", "user_id");
            return A.money(rows.reduce((sum, row) => sum + Number(row.balance || 0), 0)) + " د.ع";
          }
        };
        const entries = Object.entries(tasks);
        const results = await Promise.allSettled(entries.map(async ([id, task]) => {
          const value = await task();
          const el = document.getElementById(id);
          if (el) el.textContent = value;
        }));
        const failures = [];
        results.forEach((result, index) => {
          const id = entries[index][0];
          const el = document.getElementById(id);
          if (result.status === "rejected") {
            console.error(id, result.reason);
            if (el) { el.textContent = "—"; el.title = "تعذر تحميل الإحصائية"; }
            failures.push(el?.closest(".stat-card")?.querySelector("span")?.textContent || id);
          } else if (el) {
            el.removeAttribute("title");
          }
        });
        A.status("dashStatus", failures.length ? "تعذر تحميل: " + failures.join("، ") : "", failures.length > 0);
      } finally {
        statsLoading = false;
      }
    }

    document.getElementById("refreshBtn")?.addEventListener("click", () => { load(); loadVersions(); });
    await Promise.all([load(), loadVersions()]);
  });
});
