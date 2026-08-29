document.addEventListener("DOMContentLoaded", () => {
  window.postlyAdmin.boot(async () => {
    const A = window.postlyAdmin;
    let timer;

    let transferSender = null;

    const transferModal =
      document.getElementById("transferModal");

    const transferReceiver =
      document.getElementById("transferReceiver");

    const transferAmount =
      document.getElementById("transferAmount");

    const transferNote =
      document.getElementById("transferNote");

    const transferStatus =
      document.getElementById("transferStatus");


    function closeTransferModal() {
      transferSender = null;

      transferModal?.classList.add(
        "hidden"
      );

      if (transferReceiver) {
        transferReceiver.value = "";
      }

      if (transferAmount) {
        transferAmount.value = "";
      }

      if (transferNote) {
        transferNote.value =
          "تحويل رصيد بين مستخدمين";
      }

      if (transferStatus) {
        transferStatus.textContent = "";
      }
    }


    function openTransferModal(
      sender
    ) {
      transferSender = sender;

      const fromLabel =
        document.getElementById(
          "transferFromLabel"
        );

      if (fromLabel) {
        fromLabel.textContent =
          `من @${sender.username}`;
      }


      const senderBalance =
        document.getElementById(
          "transferSenderBalance"
        );

      if (senderBalance) {
        senderBalance.textContent =
          `${A.money(
            sender.balance
          )} د.ع`;
      }


      transferModal?.classList.remove(
        "hidden"
      );


      setTimeout(() => {
        transferReceiver?.focus();
      }, 50);
    }


    // =====================================
    // تحميل المحافظ
    // =====================================

    async function load() {
      A.status(
        "walletStatus",
        "جاري تحميل المحافظ..."
      );

      try {

        const {
          data,
          error
        } = await A.db
          .from("wallet_accounts")
          .select(
            "user_id,balance,updated_at"
          )
          .order(
            "updated_at",
            {
              ascending: false
            }
          )
          .limit(300);


        if (error) {
          console.error(
            "wallet_accounts load error:",
            error
          );

          A.status(
            "walletStatus",
            error?.message ||
              "تعذر تحميل المحافظ",
            true
          );

          return;
        }


        const profiles =
          await A.profilesMap(
            (data || []).map(
              x => x.user_id
            )
          );


        const search =
          (
            document
              .getElementById(
                "walletSearch"
              )
              ?.value ||
            ""
          )
            .trim()
            .toLowerCase();


        const rows =
          (data || []).filter(
            row => {

              if (!search) {
                return true;
              }


              const p =
                profiles.get(
                  row.user_id
                );


              return (
                (
                  p?.username ||
                  ""
                )
                  .toLowerCase()
                  .includes(
                    search
                  )
                ||
                (
                  p?.full_name ||
                  ""
                )
                  .toLowerCase()
                  .includes(
                    search
                  )
              );
            }
          );


        const body =
          document.getElementById(
            "walletsBody"
          );


        if (!body) {
          console.error(
            "walletsBody not found"
          );

          A.status(
            "walletStatus",
            "خطأ في واجهة جدول المحافظ",
            true
          );

          return;
        }


        body.innerHTML = "";


        for (
          const row
          of rows
        ) {

          const p =
            profiles.get(
              row.user_id
            );


          const tr =
            document.createElement(
              "tr"
            );


          tr.innerHTML = `
            <td>
              ${A.safe(
                p?.full_name ||
                "—"
              )}
            </td>

            <td>
              @${A.safe(
                p?.username ||
                "—"
              )}
            </td>

            <td>
              <strong>
                ${A.money(
                  row.balance
                )} د.ع
              </strong>
            </td>

            <td>
              ${A.dateTime(
                row.updated_at
              )}
            </td>

            <td>
              <div
                class="row-actions"
              >

                <button
                  class="btn btn-outline adjust"
                  data-id="${row.user_id}"
                  data-user="${A.safe(
                    p?.username ||
                    ""
                  )}"
                >
                  تعديل
                </button>


                <button
                  class="btn btn-primary transfer"
                  data-id="${row.user_id}"
                  data-user="${A.safe(
                    p?.username ||
                    ""
                  )}"
                  data-balance="${row.balance}"
                >
                  تحويل
                </button>

              </div>
            </td>
          `;


          body.appendChild(
            tr
          );
        }


        // =====================================
        // تعديل الرصيد
        // =====================================

        document
          .querySelectorAll(
            ".adjust"
          )
          .forEach(
            button => {

              button.onclick =
                async () => {

                  const raw =
                    prompt(
                      `تعديل رصيد @${button.dataset.user}\n` +
                      `مثال: 5000 أو -5000`,
                      ""
                    );


                  if (
                    raw === null
                  ) {
                    return;
                  }


                  const amount =
                    Number(raw);


                  if (
                    !Number.isFinite(
                      amount
                    ) ||
                    amount === 0
                  ) {
                    alert(
                      "المبلغ غير صحيح"
                    );

                    return;
                  }


                  const note =
                    prompt(
                      "سبب التعديل:",
                      "تعديل يدوي من الإدارة"
                    ) ||
                    "";


                  try {

                    await A.rpc(
                      "admin_adjust_wallet",
                      {
                        target_user_id:
                          button.dataset.id,

                        amount_delta:
                          amount,

                        admin_note:
                          note
                      }
                    );


                    await load();


                  } catch (e) {

                    console.error(
                      "admin_adjust_wallet:",
                      e
                    );


                    alert(
                      A.friendlyError(
                        e,
                        e?.message ||
                        "تعذر تعديل الرصيد"
                      )
                    );
                  }
                };
            }
          );


        // =====================================
        // فتح التحويل
        // =====================================

        document
          .querySelectorAll(
            ".transfer"
          )
          .forEach(
            button => {

              button.onclick =
                () => {

                  openTransferModal(
                    {
                      userId:
                        button.dataset.id,

                      username:
                        button.dataset.user,

                      balance:
                        Number(
                          button
                            .dataset
                            .balance ||
                          0
                        )
                    }
                  );
                };
            }
          );


        A.status(
          "walletStatus",
          `${rows.length} محفظة`
        );


      } catch (e) {

        console.error(
          "load wallets failed:",
          e
        );


        A.status(
          "walletStatus",
          e?.message ||
            "تعذر تحميل المحافظ",
          true
        );
      }
    }


    // =====================================
    // البحث
    // =====================================

    document
      .getElementById(
        "walletSearch"
      )
      ?.addEventListener(
        "input",
        () => {

          clearTimeout(
            timer
          );


          timer =
            setTimeout(
              load,
              180
            );
        }
      );


    // =====================================
    // إغلاق نافذة التحويل
    // =====================================

    document
      .getElementById(
        "closeTransferModal"
      )
      ?.addEventListener(
        "click",
        closeTransferModal
      );


    document
      .getElementById(
        "cancelTransfer"
      )
      ?.addEventListener(
        "click",
        closeTransferModal
      );


    transferModal
      ?.addEventListener(
        "click",
        event => {

          if (
            event.target ===
            transferModal
          ) {
            closeTransferModal();
          }
        }
      );


    // =====================================
    // تنفيذ التحويل
    // =====================================

    document
      .getElementById(
        "confirmTransfer"
      )
      ?.addEventListener(
        "click",
        async () => {

          if (
            !transferSender
          ) {
            return;
          }


          const receiverUsername =
            (
              transferReceiver
                ?.value ||
              ""
            )
              .trim()
              .replace(
                /^@/,
                ""
              );


          const amount =
            Number(
              transferAmount
                ?.value ||
              0
            );


          const note =
            (
              transferNote
                ?.value ||
              ""
            )
              .trim();


          if (
            !receiverUsername
          ) {

            A.status(
              "transferStatus",
              "أدخل يوزر المستلم",
              true
            );

            return;
          }


          if (
            receiverUsername
              .toLowerCase() ===
            transferSender
              .username
              .toLowerCase()
          ) {

            A.status(
              "transferStatus",
              "لا يمكن التحويل لنفس المستخدم",
              true
            );

            return;
          }


          if (
            !Number.isFinite(
              amount
            ) ||
            amount <= 0
          ) {

            A.status(
              "transferStatus",
              "المبلغ غير صحيح",
              true
            );

            return;
          }


          if (
            amount >
            transferSender.balance
          ) {

            A.status(
              "transferStatus",
              "رصيد المرسل غير كافٍ",
              true
            );

            return;
          }


          const confirmed =
            confirm(
              `تحويل ${A.money(
                amount
              )} د.ع ` +
              `من @${transferSender.username} ` +
              `إلى @${receiverUsername}؟`
            );


          if (
            !confirmed
          ) {
            return;
          }


          const confirmBtn =
            document.getElementById(
              "confirmTransfer"
            );


          if (
            confirmBtn
          ) {
            confirmBtn.disabled =
              true;
          }


          A.status(
            "transferStatus",
            "جاري تنفيذ التحويل..."
          );


          try {

            const result =
              await A.rpc(
                "admin_transfer_wallet_balance",
                {
                  sender_user_id:
                    transferSender.userId,

                  receiver_username_value:
                    receiverUsername,

                  amount_value:
                    amount,

                  admin_note:
                    note ||
                    "تحويل رصيد بين مستخدمين"
                }
              );


            console.log(
              "admin_transfer_wallet_balance result:",
              result
            );


            const receiver =
              result
                ?.receiver_username ||
              receiverUsername;


            alert(
              `تم تحويل ${A.money(
                amount
              )} د.ع ` +
              `إلى @${receiver} بنجاح`
            );


            closeTransferModal();

            await load();


          } catch (e) {

            // =====================================
            // هنا نعرض الخطأ الحقيقي
            // =====================================

            console.error(
              "admin_transfer_wallet_balance failed:",
              e
            );


            console.error(
              "code:",
              e?.code
            );


            console.error(
              "message:",
              e?.message
            );


            console.error(
              "details:",
              e?.details
            );


            console.error(
              "hint:",
              e?.hint
            );


            const raw =
              String(
                e?.message ||
                e?.details ||
                e?.hint ||
                e?.code ||
                "تعذر تنفيذ التحويل"
              );


            let message =
              raw;


            if (
              raw.includes(
                "INSUFFICIENT_BALANCE"
              )
            ) {
              message =
                "رصيد المرسل غير كافٍ";
            }

            else if (
              raw.includes(
                "RECEIVER_NOT_FOUND"
              )
            ) {
              message =
                "المستخدم المستلم غير موجود";
            }

            else if (
              raw.includes(
                "CANNOT_TRANSFER_TO_SELF"
              )
            ) {
              message =
                "لا يمكن التحويل لنفس المستخدم";
            }

            else if (
              raw.includes(
                "RECEIVER_BANNED"
              )
            ) {
              message =
                "الحساب المستلم محظور";
            }

            else if (
              raw.includes(
                "SENDER_WALLET_NOT_FOUND"
              )
            ) {
              message =
                "محفظة المرسل غير موجودة";
            }

            else if (
              raw.includes(
                "WALLET_FROZEN"
              )
            ) {
              message =
                "إحدى المحافظ مجمّدة";
            }

            else if (
              raw.includes(
                "INVALID_AMOUNT"
              )
            ) {
              message =
                "المبلغ غير صحيح";
            }


            A.status(
              "transferStatus",
              message,
              true
            );


          } finally {

            if (
              confirmBtn
            ) {
              confirmBtn.disabled =
                false;
            }
          }
        }
      );


    // =====================================
    // تحديث
    // =====================================

    document
      .getElementById(
        "refreshBtn"
      )
      ?.addEventListener(
        "click",
        load
      );


    // =====================================
    // تحميل أول مرة
    // =====================================

    await load();
  });
});