"use client";

import { deleteMasterRowAction } from "./actions";

export default function DeleteRowButton({ row, label }) {
  return (
    <form
      action={deleteMasterRowAction}
      onSubmit={(e) => {
        if (!window.confirm(`車両マスタから「${label}」を削除します。商品の適合情報は消えません。よろしいですか？`)) {
          e.preventDefault();
        }
      }}
      style={{ display: "inline" }}
    >
      {["make", "model", "chassis", "grade", "from", "to", "phase"].map((k) => (
        <input key={k} type="hidden" name={k} value={row[k] ?? ""} />
      ))}
      <button type="submit" className="vm-delete" title="削除">
        削除
      </button>
    </form>
  );
}
