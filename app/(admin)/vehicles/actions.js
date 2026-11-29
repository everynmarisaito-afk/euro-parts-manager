"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStaff, requireAdmin } from "../../../lib/staff";
import { addMasterRow, deleteMasterRow } from "../../../lib/fitment";

function back(params) {
  revalidatePath("/vehicles");
  redirect(`/vehicles?${new URLSearchParams(params).toString()}`);
}

function rowFrom(formData) {
  return {
    make: String(formData.get("make") || "").trim(),
    model: String(formData.get("model") || "").normalize("NFKC").trim(),
    chassis: String(formData.get("chassis") || "").normalize("NFKC").trim(),
    grade: String(formData.get("grade") || "").normalize("NFKC").trim(),
    from: Number(formData.get("from")) || 0,
    to: Number(formData.get("to")) || 0,
    phase: String(formData.get("phase") || ""),
  };
}

export async function addMasterRowAction(formData) {
  await requireStaff();
  const row = rowFrom(formData);
  if (!row.make) back({ error: "メーカーを選んでください" });
  if (!row.model || !row.chassis) back({ error: "車種と型式を入力してください" });
  if (!row.from || !row.to || row.from > row.to) back({ error: "開始年・終了年を正しく入力してください" });

  let result = null;
  let errorMessage = "";
  try {
    result = await addMasterRow(row);
  } catch (err) {
    errorMessage =
      err.status === 404
        ? "WordPress の Euro Parts Tools を 1.2.0 以上に更新してください"
        : err.message || "追加に失敗しました";
  }
  if (errorMessage) back({ error: errorMessage });
  back({
    [result?.added ? "added" : "exists"]: `${row.model} ${row.chassis}`,
    open: row.make,
  });
}

export async function deleteMasterRowAction(formData) {
  await requireAdmin();
  const row = {
    make: String(formData.get("make") || ""),
    model: String(formData.get("model") || ""),
    chassis: String(formData.get("chassis") || ""),
    grade: String(formData.get("grade") || ""),
    from: Number(formData.get("from")) || 0,
    to: Number(formData.get("to")) || 0,
    phase: String(formData.get("phase") || ""),
  };
  let errorMessage = "";
  let removed = 0;
  try {
    const res = await deleteMasterRow(row);
    removed = res?.removed || 0;
  } catch (err) {
    errorMessage = err.message || "削除に失敗しました";
  }
  if (errorMessage) back({ error: errorMessage });
  back({ deleted: String(removed), open: row.make });
}
