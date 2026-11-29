// AST（Advanced Shipment Tracking）プラグインとの連携。
// 追跡番号をASTに登録すると、ASTが注文を「Shipped（完了）」にして
// 追跡番号付きのメールをお客様に送る。マイアカウント画面にも追跡が表示される。

import { pluginFetch } from "./woocommerce";

const NS = "/wc-shipment-tracking/v3";

// 管理アプリの配送業者 → AST の業者名を探すためのキーワード
const KEYWORDS = {
  yamato: [/yamato/i, /ヤマト/, /kuroneko/i, /クロネコ/],
  sagawa: [/sagawa/i, /佐川/],
  japanpost: [/japan\s*post/i, /日本郵便/, /yubin/i, /ゆうパック/],
  seino: [/seino/i, /西濃/],
};

// ASTに登録されている配送業者の一覧（ASTが入っていなければ null）
async function getProviders(orderId) {
  try {
    const data = await pluginFetch(
      NS,
      `/orders/${encodeURIComponent(orderId)}/shipment-trackings/providers`
    );
    // { "Japan": { "Yamato Transport": "https://...", ... }, ... } の形
    const names = [];
    for (const [country, list] of Object.entries(data || {})) {
      if (list && typeof list === "object") {
        for (const name of Object.keys(list)) names.push({ name, country });
      }
    }
    return names;
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

function findProvider(carrier, providers) {
  const patterns = KEYWORDS[carrier];
  if (!patterns) return null;
  // 日本の業者を優先
  const sorted = [...providers].sort(
    (a, b) => (b.country === "Japan") - (a.country === "Japan")
  );
  return sorted.find((p) => patterns.some((re) => re.test(p.name)))?.name || null;
}

function jstToday() {
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

// ASTに追跡番号を登録して発送済みにする。
// 戻り値：{ ok: true, provider } / { ok: false, reason }
export async function addAstTracking(orderId, { carrier, number }) {
  const providers = await getProviders(orderId);
  if (providers === null) {
    return { ok: false, reason: "AST が見つかりません" };
  }
  const provider = findProvider(carrier, providers);
  if (!provider) {
    return {
      ok: false,
      reason: "AST の「Shipping Carriers」でこの配送業者が有効になっていません",
    };
  }

  await pluginFetch(NS, `/orders/${encodeURIComponent(orderId)}/shipment-trackings`, {
    method: "POST",
    body: {
      tracking_provider: provider,
      tracking_number: number,
      date_shipped: jstToday(),
      status_shipped: 1,
    },
  });
  return { ok: true, provider };
}
