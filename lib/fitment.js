// 車両適合（既存プラグイン「Euro Parts Vehicle Fitment」と同じ形で保存する）
// 商品メタ _ep_vehicle_fitments に
//   [{ make, model, chassis, grade, from, to, phase }]（make〜grade はスラッグ）
// 選べる組み合わせは WordPress の「車両マスタ」（Euro Parts Tools のAPIで読む）

import { pluginFetch } from "./woocommerce";

export const FITMENT_META = "_ep_vehicle_fitments";
const PHASES = new Set(["", "early", "late"]);

// 車両マスタ（表示名つき）。読めなければ null
export async function getVehicleMaster() {
  try {
    return await pluginFetch("/wc-epm/v1", "/vehicle-master");
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

export function fitmentsFromProduct(product) {
  const m = (product?.meta_data || []).find((x) => x.key === FITMENT_META);
  return Array.isArray(m?.value) ? m.value : [];
}

// スラッグ → 表示名
export function masterLabels(master) {
  const labels = { make: {}, model: {}, chassis: {}, grade: {} };
  for (const r of master || []) {
    for (const f of ["make", "model", "chassis", "grade"]) {
      if (r[f]) labels[f][r[f]] = r[`${f}_label`] || r[f];
    }
  }
  return labels;
}

export function fitmentLabel(row, labels) {
  const name = (f) => labels?.[f]?.[row[f]] || row[f];
  const parts = [name("make"), name("model"), name("chassis")];
  if (row.grade) parts.push(name("grade"));
  let s = parts.filter(Boolean).join(" ");
  s += ` ${row.from}〜${row.to}年`;
  if (row.phase === "early") s += "（前期）";
  if (row.phase === "late") s += "（後期）";
  return s;
}

// 画面から送られた行をチェックして、保存できる形にする
export function validateFitments(rows, master) {
  const combos = new Set((master || []).map((r) => `${r.make}|${r.model}|${r.chassis}`));
  const grades = new Set(
    (master || []).filter((r) => r.grade).map((r) => `${r.make}|${r.model}|${r.chassis}|${r.grade}`)
  );
  const out = [];
  const seen = new Set();
  for (const [i, raw] of (Array.isArray(rows) ? rows : []).slice(0, 150).entries()) {
    const r = {
      make: String(raw?.make || ""),
      model: String(raw?.model || ""),
      chassis: String(raw?.chassis || ""),
      grade: String(raw?.grade || ""),
      from: Number(raw?.from) || 0,
      to: Number(raw?.to) || 0,
      phase: String(raw?.phase || ""),
    };
    if (!r.make && !r.model && !r.chassis && !r.from && !r.to) continue; // 空行
    const n = i + 1;
    if (!r.make || !r.model || !r.chassis) {
      return { error: `${n}行目：メーカー・車種・型式を選んでください` };
    }
    if (!combos.has(`${r.make}|${r.model}|${r.chassis}`)) {
      return { error: `${n}行目：車両マスタにない組み合わせです` };
    }
    if (r.grade && !grades.has(`${r.make}|${r.model}|${r.chassis}|${r.grade}`)) {
      return { error: `${n}行目：このグレードは車両マスタにありません` };
    }
    if (!Number.isInteger(r.from) || !Number.isInteger(r.to) || r.from < 1950 || r.to > 2100 || r.from > r.to) {
      return { error: `${n}行目：年式（開始年・終了年）を正しく入れてください` };
    }
    if (!PHASES.has(r.phase)) {
      return { error: `${n}行目：前期・後期の指定が正しくありません` };
    }
    const key = JSON.stringify(r);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(r);
  }
  return { rows: out };
}

// ===== 車両マスタの追加・削除（Euro Parts Tools 1.2.0 以上） =====

export async function getMakes() {
  try {
    return await pluginFetch("/wc-epm/v1", "/makes");
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

export async function addMasterRow(row) {
  return pluginFetch("/wc-epm/v1", "/vehicle-master", { method: "POST", body: row });
}

export async function deleteMasterRow(row) {
  return pluginFetch("/wc-epm/v1", "/vehicle-master/delete", { method: "POST", body: row });
}
