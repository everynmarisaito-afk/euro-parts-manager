"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../../lib/staff";
import {
  listClasses,
  createClass,
  renameClass,
  listZones,
  createZone,
  updateZone,
  deleteZone,
  saveZoneRates,
  readZoneRates,
} from "../../../lib/shipping-rates";

function back(params) {
  revalidatePath("/shipping-settings");
  redirect(`/shipping-settings?${new URLSearchParams(params).toString()}`);
}

function yen(raw) {
  const s = String(raw ?? "").trim().replace(/[,，円¥\s]/g, "");
  if (s === "") return "";
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) return null;
  return String(Math.round(n));
}

export async function addClassAction(formData) {
  await requireAdmin();
  const name = String(formData.get("name") || "").trim();
  if (!name) back({ error: "区分の名前を入力してください" });
  let err = "";
  try {
    await createClass(name);
  } catch (e) {
    err = e.message;
  }
  if (err) back({ error: err });
  back({ ok: `荷物サイズ「${name}」を追加しました` });
}

export async function renameClassAction(formData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  const name = String(formData.get("name") || "").trim();
  if (!id || !name) back({ error: "名前を入力してください" });
  let err = "";
  try {
    await renameClass(id, name);
  } catch (e) {
    err = e.message;
  }
  if (err) back({ error: err });
  back({ ok: "荷物サイズの名前を変更しました" });
}

export async function saveRatesAction(zoneId, formData) {
  await requireAdmin();
  let err = "";
  try {
    const [classes, zones] = await Promise.all([listClasses(), listZones()]);
    const zone = zones.find((z) => z.id === zoneId);
    if (!zone) throw new Error("配送エリアが見つかりません");
    const current = readZoneRates(zone, classes);

    const base = yen(formData.get("base"));
    const noClass = yen(formData.get("no_class"));
    const freeMin = yen(formData.get("free_min"));
    if (base === null || noClass === null || freeMin === null) {
      throw new Error("金額は0以上の数字で入力してください");
    }
    const classCosts = {};
    for (const c of classes) {
      const v = yen(formData.get(`class_${c.id}`));
      if (v === null) throw new Error(`「${c.name}」の送料は0以上の数字で入力してください`);
      classCosts[c.id] = v;
    }
    await saveZoneRates(
      zoneId,
      {
        ...current,
        title: String(formData.get("title") || "").trim() || "宅配便",
        base,
        noClass,
        type: formData.get("type") === "class" ? "class" : "order",
        classCosts,
        freeMin,
      },
      classes
    );
  } catch (e) {
    err = e.message;
  }
  if (err) back({ error: err });
  back({ ok: "送料を保存しました" });
}

// 配送エリア「日本」（全国）を作る
export async function createJapanZoneAction() {
  await requireAdmin();
  let err = "";
  try {
    await createZone({ name: "日本", order: 10, locations: [{ code: "JP", type: "country" }] });
  } catch (e) {
    err = e.message;
  }
  if (err) back({ error: err });
  back({ ok: "配送エリア「日本」を作りました。送料を入力してください" });
}

// 北海道・沖縄など、地域別のエリアを作る（全国より優先されるように並べる）
export async function createRegionZoneAction(formData) {
  await requireAdmin();
  const name = String(formData.get("name") || "").trim();
  const prefs = formData.getAll("pref").map(String).filter((p) => /^JP\d{2}$/.test(p));
  if (!name) back({ error: "エリア名を入力してください" });
  if (!prefs.length) back({ error: "都道府県を1つ以上選んでください" });
  let err = "";
  try {
    const zones = await listZones();
    await createZone({
      name,
      order: 0,
      locations: prefs.map((p) => ({ code: `JP:${p}`, type: "state" })),
    });
    // 全国のエリアは地域別より後ろにする
    for (const z of zones) {
      if (z.locations.some((l) => l.type === "country" && l.code === "JP") && z.order < 10) {
        await updateZone(z.id, { order: 10 });
      }
    }
  } catch (e) {
    err = e.message;
  }
  if (err) back({ error: err });
  back({ ok: `配送エリア「${name}」を作りました。送料を入力してください` });
}

export async function deleteZoneAction(zoneId) {
  await requireAdmin();
  let err = "";
  try {
    await deleteZone(zoneId);
  } catch (e) {
    err = e.message;
  }
  if (err) back({ error: err });
  back({ ok: "配送エリアを削除しました" });
}
