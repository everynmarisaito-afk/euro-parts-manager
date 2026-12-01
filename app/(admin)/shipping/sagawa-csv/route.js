import { getOrder } from "../../../../lib/woocommerce";
import { requireStaff, staffLabel } from "../../../../lib/staff";
import { buildEhidenCsv, recordExports } from "../../../../lib/sagawa";

export const dynamic = "force-dynamic";

function jstStamp() {
  const d = new Date(Date.now() + 9 * 3600 * 1000);
  return d.toISOString().slice(0, 16).replace(/[-:]/g, "").replace("T", "-");
}

function back(req, params) {
  const url = new URL("/shipping", req.url);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return Response.redirect(url, 303);
}

// 選んだ注文を e飛伝Ⅲ 取込用CSV（Shift_JIS）でダウンロード
export async function POST(req) {
  const me = await requireStaff();
  const form = await req.formData();
  const ids = [...new Set(form.getAll("orderIds").map(Number))].filter(Boolean).slice(0, 100);
  const again = form.get("again") === "1";
  if (!ids.length) return back(req, { error: "伝票を作る注文にチェックを入れてください" });

  let orders;
  try {
    orders = await Promise.all(ids.map((id) => getOrder(id)));
  } catch (err) {
    return back(req, { error: `注文を読み込めませんでした：${err.message}` });
  }

  const { bytes } = buildEhidenCsv(orders);
  if (!again) {
    try {
      await recordExports(orders, staffLabel(me));
    } catch (err) {
      console.error("[sagawa] 履歴の保存に失敗", err);
    }
  }

  const name = `sagawa-ehiden3-${jstStamp()}.csv`;
  return new Response(bytes, {
    headers: {
      "Content-Type": "text/csv; charset=Shift_JIS",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
