// 佐川急便 e飛伝Ⅲ 用の送り状データCSV
// e飛伝Ⅲ の「送り状データ取込」→ 共通テンプレート「標準_飛脚宅配便_CSV_ヘッダ有」で取り込む形式（74項目・Shift_JIS）
// 出力した履歴は Supabase の shipping_label_exports に残す

import { randomUUID } from "node:crypto";
import { createAdminClient } from "./supabase/admin";
import { prefectureName } from "./format";

export const EHIDEN_COLUMNS = [
  "お届け先コード取得区分", "お届け先コード", "お届け先電話番号", "お届け先郵便番号",
  "お届け先住所１", "お届け先住所２", "お届け先住所３", "お届け先名称１", "お届け先名称２",
  "お客様管理番号", "お客様コード", "部署ご担当者コード取得区分", "部署ご担当者コード",
  "部署ご担当者名称", "荷送人電話番号", "ご依頼主コード取得区分", "ご依頼主コード",
  "ご依頼主電話番号", "ご依頼主郵便番号", "ご依頼主住所１", "ご依頼主住所２",
  "ご依頼主名称１", "ご依頼主名称２", "荷姿", "品名１", "品名２", "品名３", "品名４", "品名５",
  "荷札荷姿", "荷札品名1", "荷札品名2", "荷札品名3", "荷札品名4", "荷札品名5", "荷札品名6",
  "荷札品名7", "荷札品名8", "荷札品名9", "荷札品名10", "荷札品名11", "出荷個数", "スピード指定",
  "クール便指定", "配達日", "配達指定時間帯", "配達指定時間（時分）", "代引金額", "消費税",
  "決済種別", "保険金額", "指定シール1", "指定シール2", "指定シール3", "営業店受取",
  "ＳＲＣ区分", "営業所受取営業所コード", "元着区分", "メールアドレス", "ご不在時連絡先",
  "出荷日", "お問い合せ送り状No.", "出荷場印字区分", "集約解除指定",
  "編集1", "編集2", "編集3", "編集4", "編集5", "編集6", "編集7", "編集8", "編集9", "編集10",
];

const FIELD_LEN = 16; // 住所・名称・品名は全角16文字まで

// 配送先が空なら請求先を使う
export function shipTo(order) {
  const s = order.shipping || {};
  const hasShipping = s.address_1 || s.last_name || s.first_name;
  const base = hasShipping ? s : order.billing || {};
  return { ...base, phone: base.phone || order.billing?.phone || "" };
}

// 半角英数記号・半角スペース → 全角
export function toFullWidth(s) {
  return String(s || "")
    .normalize("NFKC")
    .replace(/[!-~]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0))
    .replace(/ /g, "　")
    .replace(/[\r\n\t]+/g, "　")
    .trim();
}

function digits(s) {
  return String(s || "").normalize("NFKC").replace(/[^0-9]/g, "");
}

export function formatPostcode(s) {
  const d = digits(s);
  return d.length === 7 ? `${d.slice(0, 3)}-${d.slice(3)}` : d;
}

export function formatPhone(s) {
  const raw = String(s || "").normalize("NFKC").replace(/^\+81[-\s]?/, "0");
  const t = raw.replace(/[^0-9-]/g, "");
  return t.length <= 14 ? t : digits(raw).slice(0, 14);
}

// 長い文字列を16文字ずつに分ける
function chunks(s, n, count) {
  const chars = Array.from(s);
  const out = [];
  for (let i = 0; i < count; i++) out.push(chars.slice(i * n, (i + 1) * n).join(""));
  return { parts: out, overflow: chars.length > n * count };
}

// 1注文 → CSVの1行（と注意事項）
export function orderToEhidenRow(order) {
  const to = shipTo(order);
  const warnings = [];
  const row = Object.fromEntries(EHIDEN_COLUMNS.map((c) => [c, ""]));

  const phone = formatPhone(to.phone);
  if (!phone) warnings.push("電話番号がありません");
  row["お届け先電話番号"] = phone;

  const post = formatPostcode(to.postcode);
  if (digits(post).length !== 7) warnings.push("郵便番号を確認してください");
  row["お届け先郵便番号"] = post;

  row["お届け先住所１"] = toFullWidth(prefectureName(to.state)).slice(0, FIELD_LEN);
  const addr = toFullWidth([to.city, to.address_1, to.address_2].filter(Boolean).join(" "));
  const a = chunks(addr, FIELD_LEN, 2);
  row["お届け先住所２"] = a.parts[0];
  row["お届け先住所３"] = a.parts[1];
  if (a.overflow) warnings.push("住所が長いため e飛伝Ⅲ で住所を確認してください");

  const person = toFullWidth([to.last_name, to.first_name].filter(Boolean).join(" "));
  const company = toFullWidth(to.company);
  if (company) {
    row["お届け先名称１"] = Array.from(company).slice(0, FIELD_LEN).join("");
    row["お届け先名称２"] = Array.from(person ? `${person}　様` : "").slice(0, FIELD_LEN).join("");
  } else {
    row["お届け先名称１"] = Array.from(person).slice(0, FIELD_LEN).join("");
  }
  if (!row["お届け先名称１"]) warnings.push("お届け先の名前がありません");

  row["お客様管理番号"] = String(order.number || order.id).slice(0, 16);

  const items = order.line_items || [];
  items.slice(0, 5).forEach((li, i) => {
    const name = toFullWidth(`${li.name}${li.quantity > 1 ? ` ×${li.quantity}` : ""}`);
    row[`品名${"１２３４５"[i]}`] = Array.from(name).slice(0, FIELD_LEN).join("");
  });
  if (items.length > 5) row["品名５"] = Array.from(`${row["品名５"].slice(0, 10)}　ほか${items.length - 4}点`).slice(0, FIELD_LEN).join("");

  return { row, warnings };
}

// ===== Shift_JIS（Windows-31J）へ変換 =====
let sjisMap = null;
function getSjisMap() {
  if (sjisMap) return sjisMap;
  const dec = new TextDecoder("shift_jis");
  sjisMap = new Map();
  const lead = [];
  for (let b = 0x81; b <= 0x9f; b++) lead.push(b);
  for (let b = 0xe0; b <= 0xfc; b++) lead.push(b);
  for (const b1 of lead) {
    for (let b2 = 0x40; b2 <= 0xfc; b2++) {
      if (b2 === 0x7f) continue;
      const ch = dec.decode(new Uint8Array([b1, b2]));
      if (ch.length === 1 && ch !== "�" && !sjisMap.has(ch)) sjisMap.set(ch, [b1, b2]);
    }
  }
  for (let b = 0xa1; b <= 0xdf; b++) sjisMap.set(String.fromCharCode(0xff61 + b - 0xa1), [b]);
  // よく混ざる記号の揺れ
  const alias = { "～": "〜", "−": "－", "‐": "－", "―": "－", "‑": "－", "–": "－", "—": "－", "￠": "¢", "￡": "£", "￢": "¬" };
  for (const [from, to] of Object.entries(alias)) {
    if (!sjisMap.has(from) && sjisMap.has(to)) sjisMap.set(from, sjisMap.get(to));
  }
  return sjisMap;
}

// 変換できない文字は「？」にして、その文字を返す
export function encodeSjis(text) {
  const map = getSjisMap();
  const out = [];
  const bad = new Set();
  for (const ch of text) {
    const code = ch.codePointAt(0);
    if (code < 0x80) {
      out.push(code);
      continue;
    }
    const b = map.get(ch);
    if (b) out.push(...b);
    else {
      bad.add(ch);
      out.push(0x81, 0x48); // ？
    }
  }
  return { bytes: Uint8Array.from(out), bad: [...bad] };
}

function csvCell(v) {
  const s = String(v ?? "");
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// 注文一覧 → { bytes, problems: [{ orderId, number, warnings }] }
export function buildEhidenCsv(orders) {
  const lines = [EHIDEN_COLUMNS.map(csvCell).join(",")];
  const problems = [];
  for (const o of orders) {
    const { row, warnings } = orderToEhidenRow(o);
    const line = EHIDEN_COLUMNS.map((c) => csvCell(row[c])).join(",");
    const { bad } = encodeSjis(line);
    if (bad.length) warnings.push(`佐川で使えない文字（${bad.join(" ")}）を「？」にしました`);
    lines.push(line);
    if (warnings.length) problems.push({ orderId: o.id, number: o.number, warnings });
  }
  const { bytes } = encodeSjis(lines.join("\r\n") + "\r\n");
  return { bytes, problems };
}

// ===== 出力履歴 =====
export async function recordExports(orders, by) {
  const admin = createAdminClient();
  const batch = randomUUID();
  const { error } = await admin.from("shipping_label_exports").insert(
    orders.map((o) => ({
      batch_id: batch,
      order_id: o.id,
      order_number: String(o.number || o.id),
      recipient: [shipTo(o).last_name, shipTo(o).first_name].filter(Boolean).join(" ") || shipTo(o).company || "",
      carrier: "sagawa",
      exported_by: by,
    }))
  );
  if (error) throw error;
  return batch;
}

// 注文ID → 最後に出力した日時・担当
export async function getExportMap(orderIds) {
  const ids = [...new Set(orderIds.map(Number))].filter(Boolean);
  if (!ids.length) return {};
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("shipping_label_exports")
    .select("order_id, exported_at, exported_by")
    .in("order_id", ids)
    .order("exported_at", { ascending: true });
  if (error) throw error;
  const map = {};
  for (const r of data || []) {
    const prev = map[r.order_id];
    map[r.order_id] = { at: r.exported_at, by: r.exported_by, count: (prev?.count || 0) + 1 };
  }
  return map;
}

// 出力履歴（新しい順、まとめて出力した単位）
export async function listExportBatches(limit = 300) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("shipping_label_exports")
    .select("batch_id, order_id, order_number, recipient, exported_at, exported_by")
    .order("exported_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  const batches = [];
  const byId = {};
  for (const r of data || []) {
    if (!byId[r.batch_id]) {
      byId[r.batch_id] = { id: r.batch_id, at: r.exported_at, by: r.exported_by, orders: [] };
      batches.push(byId[r.batch_id]);
    }
    byId[r.batch_id].orders.push({ id: r.order_id, number: r.order_number, recipient: r.recipient });
  }
  return batches;
}
