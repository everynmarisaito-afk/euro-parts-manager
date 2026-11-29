"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStaff } from "../../../lib/staff";
import { addVehicle } from "../../../lib/vehicles";

export async function addVehicleAction(formData) {
  await requireStaff();
  const name = String(formData.get("name") || "").trim();
  const parent = Number(formData.get("parent") || 0);
  if (!name) redirect(`/vehicles?error=${encodeURIComponent("名前を入力してください")}`);

  let errorMessage = "";
  let existing = false;
  try {
    const res = await addVehicle(name, parent);
    existing = Boolean(res?.existing);
  } catch (err) {
    errorMessage = err.message || "追加に失敗しました";
  }
  revalidatePath("/vehicles");
  if (errorMessage) redirect(`/vehicles?error=${encodeURIComponent(errorMessage)}`);
  redirect(`/vehicles?${existing ? "exists" : "added"}=${encodeURIComponent(name)}&open=${parent}`);
}
