document.addEventListener("DOMContentLoaded",()=>window.postlyAdmin.boot(async()=>{
const A=window.postlyAdmin,$=id=>document.getElementById(id),M=$("featureModal"),B=$("featureBody"),T=$("featureTitle");
const money=n=>`${A.money(Number(n||0))} د.ع`;
function close(){M.classList.add("hidden");B.innerHTML="";A.status("featureStatus","")}
$("closeFeature")?.addEventListener("click",close);M?.addEventListener("click",e=>{if(e.target===M)close()});
async function open(k){M.classList.remove("hidden");B.innerHTML="جاري التحميل...";
try{
if(k==="monitor"){T.textContent="مركز المراقبة";const x=await A.rpc("admin_monitoring_snapshot");B.innerHTML=`<div class="feature-grid"><div><span>المتصلون حالياً</span><strong>${x.online_users??0}</strong></div><div><span>تسجيلات الدخول / 24 ساعة</span><strong>${x.logins_24h??0}</strong></div><div><span>منشورات اليوم</span><strong>${x.posts_today??0}</strong></div><div><span>رسائل اليوم</span><strong>${x.messages_today??0}</strong></div><div><span>أخطاء آخر ساعة</span><strong>${x.errors_1h??0}</strong></div><div><span>أخطاء 24 ساعة</span><strong>${x.errors_24h??0}</strong></div><div><span>العمليات المالية اليوم</span><strong>${x.transactions_today??0}</strong></div><div><span>حالة الأخطاء</span><strong>${x.error_spike?"تنبيه":"طبيعي"}</strong></div></div>`}
else if(k==="finance"){T.textContent="المركز المالي";const x=await A.rpc("admin_finance_center_snapshot");B.innerHTML=`<div class="feature-grid"><div><span>إجمالي الأرصدة</span><strong>${money(x.total_balances)}</strong></div><div><span>المضاف اليوم</span><strong>${money(x.credits_today)}</strong></div><div><span>المصروف اليوم</span><strong>${money(x.debits_today)}</strong></div><div><span>تحويلات اليوم</span><strong>${x.transfers_today??0}</strong></div><div><span>إيرادات التوثيق</span><strong>${money(x.verification_revenue)}</strong></div><div><span>إيرادات الإعلانات</span><strong>${money(x.ads_revenue)}</strong></div></div><div class="feature-search"><input class="input" id="statementUser" placeholder="يوزر كشف الحساب"><button class="btn btn-primary" id="statementBtn">كشف الحساب</button></div><div id="statementBox"></div>`;$("statementBtn").onclick=async()=>{const u=$("statementUser").value.trim().replace(/^@/,"");if(!u)return;const r=await A.rpc("admin_get_user_statement",{username_value:u,result_limit:100});$("statementBox").innerHTML=`<div class="table-wrap"><table><thead><tr><th>النوع</th><th>المبلغ</th><th>الملاحظة</th><th>التاريخ</th></tr></thead><tbody>${r.map(x=>`<tr><td>${A.safe(x.transaction_type)}</td><td>${money(x.amount)}</td><td>${A.safe(x.note||"—")}</td><td>${A.dateTime(x.created_at)}</td></tr>`).join("")}</tbody></table></div>`}}
else if(k==="suspicious"){T.textContent="إدارة الحسابات المشبوهة";const r=await A.rpc("admin_get_suspicious_accounts",{result_limit:100});B.innerHTML=`<div class="table-wrap"><table><thead><tr><th>المستخدم</th><th>الدرجة</th><th>الأسباب</th></tr></thead><tbody>${r.map(x=>`<tr><td>${A.safe(x.full_name||"—")}<br>@${A.safe(x.username||"—")}</td><td>${x.risk_score}</td><td>${A.safe(x.reasons||"—")}</td></tr>`).join("")||'<tr><td colspan="3">لا توجد حسابات تحتاج مراجعة</td></tr>'}</tbody></table></div>`}
else{T.textContent="إرسال إشعارات";B.innerHTML=`<div class="form-grid"><label>المستلمون<select class="input" id="aud"><option value="all">كل المستخدمين</option><option value="user">مستخدم واحد</option><option value="verified">الموثقون</option><option value="group">مجموعة محددة</option></select></label><label>اليوزر / اليوزرات<input class="input" id="targets"></label><label>العنوان<input class="input" id="ntitle"></label><label>النص<textarea class="input" id="nbody" rows="4"></textarea></label></div><button class="btn btn-primary" id="sendN">إرسال</button>`;$("sendN").onclick=async()=>{const r=await A.rpc("admin_send_notification",{audience_value:$("aud").value,targets_value:$("targets").value.trim()||null,title_value:$("ntitle").value.trim(),body_value:$("nbody").value.trim()});A.status("featureStatus",`تم تسجيل الإشعار لـ ${r.recipients_count||0} مستخدم`)}}
}catch(e){console.error(e);B.innerHTML="";A.status("featureStatus",e?.message||"تعذر تحميل الميزة",true)}}
document.querySelectorAll("[data-feature]").forEach(b=>b.onclick=()=>open(b.dataset.feature));
}));

document.querySelectorAll("[data-settings-modal]").forEach(b=>b.addEventListener("click",()=>{document.getElementById(b.dataset.settingsModal)?.classList.remove("hidden");document.body.classList.add("modal-open")}));
document.querySelectorAll("[data-close-settings-modal]").forEach(b=>b.addEventListener("click",()=>{b.closest(".settings-popup")?.classList.add("hidden");document.body.classList.remove("modal-open")}));
document.querySelectorAll(".settings-popup").forEach(m=>m.addEventListener("click",e=>{if(e.target===m){m.classList.add("hidden");document.body.classList.remove("modal-open")}}));


/* Close the lightweight search popup when the full user control modal opens. */
(function closeUserSearchPopupBeforeProfile(){
  const results = document.getElementById("controlUserResults");
  const searchPopup = document.getElementById("settingsAutoPopup1");

  results?.addEventListener("click", event => {
    const item = event.target.closest(".user-search-result");
    if (!item) return;

    window.setTimeout(() => {
      searchPopup?.classList.add("hidden");
    }, 0);
  });
})();
