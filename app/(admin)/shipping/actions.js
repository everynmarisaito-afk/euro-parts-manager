"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStaff, staffLabel } from "../../../lib/staff";
import { getOrder, updateOrder, addOrderNote } from "../../../lib/woocommerce";
import { CARRIERS, META_KEYS, trackingUrl } from "../../../lib/shipping";
import { addAstTracking } from "../../../lib/ast";

function safeReturn(raw) {
  const s = String(raw || "");
  if (/^\/(shipping|orders)(\/|\?|$)/.test(s)) return s;
  return "/shipping";
}

function withParam(path, key, value) {
  const [base, qs = ""] = path.split("?");
  const p = new URLSearchParams(qs);
  if (key !== "astinfo") {
    p.delete("shipped");
    p.delete("error");
    p.delete("astinfo");
  }
  p.set(key, value);
  return `${base}?${p.toString()}`;
}

function done(returnTo, key, value) {
  revalidatePath("/shipping");
  revalidatePath("/orders");
  revalidatePath("/");
  redirect(withParam(returnTo, key, value));
}

// 追跡番号を登録して「完了（発送済み）」にする
export async function markShippedAction(formData) {
  const user = await requireStaff();
  const orderId = String(formData.get("orderId") || "");
  const carrier = String(formData.get("carrier") || "");
  const number = String(formData.get("tracking") || "").trim().replace(/\s+/g, "");
  const notify = formData.get("notify") === "on";
  const returnTo = safeReturn(formData.get("returnTo"));

  if (!orderId) done(returnTo, "error", "注文が指定されていません");
  if (!CARRIERS[carrier]) done(returnTo, "error", "配送業者を選んでください");
  if (!number) done(returnTo, "error", "追跡番号を入力してください");

  let orderNumber = orderId;
  let errorMessage = "";
  let viaAst = false;
  let astNote = "";
  try {
    const order = await getOrder(orderId);
    orderNumber = order.number;
    const label = CARRIERS[carrier].label;
    const url = trackingUrl(carrier, number);

    // 1) まず AST に登録する（成功すれば AST が「Shipped」にして追跡メールを送る）
    try {
      const ast = await addAstTracking(orderId, { carrier, number });
      viaAst = ast.ok;
      astNote = ast.ok ? `AST に登録（${ast.provider}）` : `AST 未使用：${ast.reason}`;
    } catch (err) {
      astNote = `AST 登録エラー：${err.message}`;
    }

    // 2) 管理アプリ用の発送記録（AST を使わなかったときはここで完了にする）
    await updateOrder(orderId, {
      ...(viaAst ? {} : { status: "completed" }),
      meta_data: [
        { key: META_KEYS.carrier, value: carrier },
        { key: META_KEYS.number, value: number },
        { key: META_KEYS.shippedAt, value: new Date().toISOString() },
        { key: META_KEYS.shippedBy, value: staffLabel(user) },
      ],
    });

    // スタッフ用の記録
    await addOrderNote(
      orderId,
      `[管理アプリ] ${staffLabel(user)} が発送済みに変更\n${label} 追跡番号: ${number}\n${astNote}`,
      false
    );

    // 3) AST を使えなかったときだけ、追跡番号のお知らせメールを送る
    if (!viaAst && notify) {
      const lines = [
        "ご注文の商品を発送いたしました。",
        `配送業者：${label}`,
        `追跡番号：${number}`,
      ];
      if (url) lines.push(`配送状況の確認：${url}`);
      await addOrderNote(orderId, lines.join("\n"), true);
    }
  } catch (err) {
    errorMessage = err.message || "発送処理に失敗しました";
  }

  if (errorMessage) done(returnTo, "error", errorMessage);
  if (!viaAst && astNote) {
    // 発送はできたが AST は使えなかったことを伝える
    revalidatePath("/shipping");
    revalidatePath("/orders");
    redirect(
      withParam(withParam(returnTo, "shipped", String(orderNumber)), "astinfo", astNote)
    );
  }
  done(returnTo, "shipped", String(orderNumber));
}
