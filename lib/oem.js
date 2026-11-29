// 純正品番・OEM品番
// ・保存先は既存プラグイン「Euro Parts Product Details」の商品メタ（ECサイトの表示・品番検索もそのプラグイン）
// ・管理アプリの検索用に Supabase にも品番の一覧を保存する

import { createAdminClient } from "./supabase/admin";

// 既存プラグイン「Euro Parts Product Details」と同じ商品メタに保存する
export const PART_META = {
  original: "_ep_original_part_number", // 純正品番
  oem: "_ep_oem_part_number", // OEM品番
  maker: "_ep_oem_manufacturer", // OEMメーカー
};

// 検索用の形：全角→半角、英大文字、空白・ハイフン・ドットなどを除く
export function normalizeOem(s) {
  return String(s || "")
    .normalize("NFKC")
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "");
}

// 1つの欄に複数書かれていても分けて検索できるようにする（改行・カンマ・読点・スラッシュ区切り）
export function parseOemInput(raw) {
  const seen = new Set();
  const out = [];
  for (const part of String(raw || "").split(/[\n,，、/／|]+/)) {
    const v = part.normalize("NFKC").trim().replace(/\s+/g, " ");
    const n = normalizeOem(v);
    if (!v || !n || seen.has(n)) continue;
    seen.add(n);
    out.push(v);
  }
  return out.slice(0, 30);
}

function metaValue(product, key) {
  const m = (product?.meta_data || []).find((x) => x.key === key);
  return m && typeof m.value === "string" ? m.value : "";
}

// 商品の 純正品番・OEM品番・OEMメーカー
export function getPartNumbers(product) {
  return {
    original: metaValue(product, PART_META.original),
    oem: metaValue(product, PART_META.oem),
    maker: metaValue(product, PART_META.maker),
  };
}

// 検索用：純正品番とOEM品番を品番ごとに分けた配列
export function oemFromProduct(product) {
  const { original, oem } = getPartNumbers(product);
  return parseOemInput([original, oem].filter(Boolean).join("\n"));
}

// WooCommerce に送る meta_data
export function partNumberMeta({ original, oem, maker }) {
  const clean = (v) => String(v || "").normalize("NFKC").trim().replace(/\s+/g, " ").slice(0, 200);
  return [
    { key: PART_META.original, value: clean(original) },
    { key: PART_META.oem, value: clean(oem) },
    { key: PART_META.maker, value: clean(maker) },
  ];
}

export async function saveOemIndex(productId, numbers) {
  const admin = createAdminClient();
  const pid = Number(productId);
  const { error: delErr } = await admin
    .from("product_oem_numbers")
    .delete()
    .eq("product_id", pid);
  if (delErr) throw delErr;
  if (!numbers.length) return;
  const { error } = await admin.from("product_oem_numbers").insert(
    numbers.map((n) => ({ product_id: pid, oem_number: n, normalized: normalizeOem(n) }))
  );
  if (error) throw error;
}

export async function getOemMap(productIds) {
  const ids = [...new Set(productIds.map(Number))].filter(Boolean);
  if (!ids.length) return {};
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("product_oem_numbers")
    .select("product_id, oem_number")
    .in("product_id", ids)
    .order("created_at", { ascending: true });
  if (error) throw error;
  const map = {};
  for (const r of data || []) (map[r.product_id] ||= []).push(r.oem_number);
  return map;
}

// 純正品番で検索（前方一致・部分一致）。4文字未満は誤ヒットが多いので対象外
export async function searchProductIdsByOem(query) {
  const n = normalizeOem(query);
  if (n.length < 4) return [];
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("product_oem_numbers")
    .select("product_id")
    .ilike("normalized", `%${n}%`)
    .limit(200);
  if (error) throw error;
  return [...new Set((data || []).map((r) => r.product_id))];
}
