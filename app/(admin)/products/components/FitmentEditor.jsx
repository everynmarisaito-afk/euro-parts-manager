"use client";

import { useMemo, useState } from "react";

// 適合車両の行エディタ（WordPress の「車両適合情報（Euro Parts）」と同じ内容）
// 選択肢は車両マスタの組み合わせに絞る。結果は JSON で hidden に入れて送る。
export default function FitmentEditor({ master, initial = [] }) {
  const [rows, setRows] = useState(() =>
    initial.length ? initial.map((r) => ({ ...r })) : []
  );

  const opts = useMemo(() => {
    const makes = new Map();
    for (const r of master) {
      if (!makes.has(r.make)) makes.set(r.make, r.make_label || r.make);
    }
    return { makes: [...makes.entries()] };
  }, [master]);

  function choices(row, field) {
    const filtered = master.filter(
      (r) =>
        (field === "model" ? r.make === row.make : true) &&
        (field === "chassis" ? r.make === row.make && r.model === row.model : true) &&
        (field === "grade"
          ? r.make === row.make && r.model === row.model && r.chassis === row.chassis && r.grade
          : true)
    );
    const map = new Map();
    for (const r of filtered) {
      if (!map.has(r[field])) map.set(r[field], r[`${field}_label`] || r[field]);
    }
    return [...map.entries()];
  }

  // 型式を選んだら、車両マスタの年式の範囲を初期値に入れる
  function yearRange(row) {
    const ms = master.filter(
      (r) => r.make === row.make && r.model === row.model && r.chassis === row.chassis
    );
    if (!ms.length) return null;
    return {
      from: Math.min(...ms.map((r) => r.from)),
      to: Math.max(...ms.map((r) => r.to)),
    };
  }

  function update(i, patch) {
    setRows((prev) =>
      prev.map((r, idx) => {
        if (idx !== i) return r;
        const next = { ...r, ...patch };
        if ("make" in patch) Object.assign(next, { model: "", chassis: "", grade: "" });
        if ("model" in patch) Object.assign(next, { chassis: "", grade: "" });
        if ("chassis" in patch) {
          next.grade = "";
          const yr = yearRange(next);
          if (yr) Object.assign(next, yr);
        }
        return next;
      })
    );
  }

  function add() {
    setRows((prev) => [
      ...prev,
      { make: "", model: "", chassis: "", grade: "", from: "", to: "", phase: "" },
    ]);
  }

  function remove(i) {
    setRows((prev) => prev.filter((_, idx) => idx !== i));
  }

  return (
    <div>
      <input type="hidden" name="has_fitments" value="1" />
      <input type="hidden" name="fitments_json" value={JSON.stringify(rows)} />

      {rows.length === 0 && (
        <p className="form-hint">適合車両はまだ登録されていません。</p>
      )}

      {rows.map((row, i) => (
        <div key={i} className="fit-row">
          <div className="fit-fields">
            <label>
              メーカー
              <select className="select" value={row.make} onChange={(e) => update(i, { make: e.target.value })}>
                <option value="">選択</option>
                {opts.makes.map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </label>
            <label>
              車種
              <select className="select" value={row.model} disabled={!row.make} onChange={(e) => update(i, { model: e.target.value })}>
                <option value="">選択</option>
                {choices(row, "model").map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </label>
            <label>
              型式
              <select className="select" value={row.chassis} disabled={!row.model} onChange={(e) => update(i, { chassis: e.target.value })}>
                <option value="">選択</option>
                {choices(row, "chassis").map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </label>
            <label>
              グレード
              <select className="select" value={row.grade} disabled={!row.chassis} onChange={(e) => update(i, { grade: e.target.value })}>
                <option value="">すべて</option>
                {choices(row, "grade").map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </label>
            <label>
              開始年
              <input className="input" type="number" min="1950" max="2100" value={row.from} onChange={(e) => update(i, { from: e.target.value })} />
            </label>
            <label>
              終了年
              <input className="input" type="number" min="1950" max="2100" value={row.to} onChange={(e) => update(i, { to: e.target.value })} />
            </label>
            <label>
              前期・後期
              <select className="select" value={row.phase} onChange={(e) => update(i, { phase: e.target.value })}>
                <option value="">指定なし</option>
                <option value="early">前期</option>
                <option value="late">後期</option>
              </select>
            </label>
          </div>
          <button type="button" className="btn fit-remove" onClick={() => remove(i)}>
            削除
          </button>
        </div>
      ))}

      <button type="button" className="btn" onClick={add} style={{ marginTop: 8 }}>
        ＋ 適合車両を追加
      </button>
      <div className="form-hint">
        1行＝1つの適合車両です。選べるのは WordPress の「車両マスタ」に登録された組み合わせだけです。グレード未指定は全グレード扱いです。
      </div>
    </div>
  );
}
