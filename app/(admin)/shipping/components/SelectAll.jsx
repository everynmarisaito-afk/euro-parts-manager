"use client";

// 伝票CSVに入れる注文を まとめてチェック／解除
export default function SelectAll({ form }) {
  function set(checked) {
    document
      .querySelectorAll(`input[form="${form}"][name="orderIds"]`)
      .forEach((el) => (el.checked = checked));
  }
  return (
    <span style={{ display: "inline-flex", gap: 6 }}>
      <button type="button" className="btn btn-sm" onClick={() => set(true)}>すべて選ぶ</button>
      <button type="button" className="btn btn-sm" onClick={() => set(false)}>すべて外す</button>
    </span>
  );
}
