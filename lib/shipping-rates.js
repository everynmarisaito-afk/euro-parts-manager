// 送料設定（WooCommerce の配送クラス・配送エリア・配送方法）
import { pluginFetch, sortShippingClasses } from "./woocommerce";

const NS = "/wc/v3";
const api = (path, opts) => pluginFetch(NS, path, opts);

// ---------- 配送クラス（送料区分） ----------

export async function listClasses() {
  return sortShippingClasses(await api("/products/shipping_classes?per_page=100"));
}

export async function createClass(name) {
  return api("/products/shipping_classes", { method: "POST", body: { name } });
}

export async function renameClass(id, name) {
  return api(`/products/shipping_classes/${id}`, { method: "PUT", body: { name } });
}

// ---------- 配送エリア ----------

export async function listZones() {
  const zones = await api("/shipping/zones");
  // id 0 は「どのエリアにも当てはまらない地域」
  const real = zones.filter((z) => z.id !== 0).sort((a, b) => a.order - b.order);
  return Promise.all(
    real.map(async (z) => {
      const [locations, methods] = await Promise.all([
        api(`/shipping/zones/${z.id}/locations`),
        api(`/shipping/zones/${z.id}/methods`),
      ]);
      return { ...z, locations, methods };
    })
  );
}

export async function createZone({ name, locations, order }) {
  const zone = await api("/shipping/zones", { method: "POST", body: { name, order } });
  await api(`/shipping/zones/${zone.id}/locations`, { method: "PUT", body: locations });
  return zone;
}

export async function updateZone(id, { name, locations, order }) {
  const body = {};
  if (name !== undefined) body.name = name;
  if (order !== undefined) body.order = order;
  if (Object.keys(body).length) await api(`/shipping/zones/${id}`, { method: "PUT", body });
  if (locations) await api(`/shipping/zones/${id}/locations`, { method: "PUT", body: locations });
}

export async function deleteZone(id) {
  return api(`/shipping/zones/${id}?force=true`, { method: "DELETE" });
}

// ---------- 配送方法（定額・送料無料） ----------

function settingValue(method, key) {
  return method?.settings?.[key]?.value ?? "";
}

// 画面で使う形にする
export function readZoneRates(zone, classes) {
  const flat = zone.methods.find((m) => m.method_id === "flat_rate");
  const free = zone.methods.find((m) => m.method_id === "free_shipping");
  return {
    flatId: flat?.instance_id || null,
    flatEnabled: flat ? flat.enabled : false,
    title: flat ? settingValue(flat, "title") || "宅配便" : "宅配便",
    base: flat ? settingValue(flat, "cost") : "",
    noClass: flat ? settingValue(flat, "no_class_cost") : "",
    type: flat ? settingValue(flat, "type") || "class" : "order",
    classCosts: Object.fromEntries(
      classes.map((c) => [c.id, flat ? settingValue(flat, `class_cost_${c.id}`) : ""])
    ),
    freeId: free?.instance_id || null,
    freeEnabled: free ? free.enabled : false,
    freeMin: free ? settingValue(free, "min_amount") : "",
  };
}

export async function saveZoneRates(zoneId, rates, classes) {
  const settings = {
    title: rates.title || "宅配便",
    tax_status: "taxable",
    cost: rates.base || "0",
    no_class_cost: rates.noClass,
    type: rates.type === "class" ? "class" : "order",
  };
  for (const c of classes) settings[`class_cost_${c.id}`] = rates.classCosts[c.id] ?? "";

  if (rates.flatId) {
    await api(`/shipping/zones/${zoneId}/methods/${rates.flatId}`, {
      method: "PUT",
      body: { enabled: true, settings },
    });
  } else {
    await api(`/shipping/zones/${zoneId}/methods`, {
      method: "POST",
      body: { method_id: "flat_rate", enabled: true, settings },
    });
  }

  // 送料無料（金額が空なら無効にする）
  const min = String(rates.freeMin || "").trim();
  if (min) {
    const freeSettings = { title: "送料無料", requires: "min_amount", min_amount: min };
    if (rates.freeId) {
      await api(`/shipping/zones/${zoneId}/methods/${rates.freeId}`, {
        method: "PUT",
        body: { enabled: true, settings: freeSettings },
      });
    } else {
      await api(`/shipping/zones/${zoneId}/methods`, {
        method: "POST",
        body: { method_id: "free_shipping", enabled: true, settings: freeSettings },
      });
    }
  } else if (rates.freeId) {
    await api(`/shipping/zones/${zoneId}/methods/${rates.freeId}`, {
      method: "PUT",
      body: { enabled: false },
    });
  }
}

// エリアの地域を表示用の文字にする
export function locationLabel(loc, prefectures) {
  if (loc.type === "country") return loc.code === "JP" ? "日本全国" : loc.code;
  if (loc.type === "state") {
    const m = /^JP:JP(\d{2})$/.exec(loc.code);
    return m ? prefectures[Number(m[1]) - 1] || loc.code : loc.code;
  }
  if (loc.type === "postcode") return `〒${loc.code}`;
  return loc.code;
}
