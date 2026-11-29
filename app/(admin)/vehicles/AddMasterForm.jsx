"use client";

import { useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import { addMasterRowAction } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary" disabled={pending}>
      {pending ? "追加中…" : "車両マスタに追加"}
    </button>
  );
}

// 車両マスタに1行追加。車種・型式・グレードは既存から選ぶか、新しい名前を入力
export default function AddMasterForm({ makes, master }) {
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [chassis, setChassis] = useState("");

  const lists = useMemo(() => {
    const uniq = (rows, f) => [...new Map(rows.filter((r) => r[f]).map((r) => [r[`${f}_label`], r])).keys()];
    const byMake = master.filter((r) => r.make === make);
    const byModel = byMake.filter((r) => r.model_label === model || r.model === model);
    const byChassis = byModel.filter((r) => r.chassis_label === chassis || r.chassis === chassis);
    return {
      models: uniq(byMake, "model"),
      chassis: uniq(byModel, "chassis"),
      grades: uniq(byChassis.length ? byChassis : master, "grade"),
    };
  }, [master, make, model, chassis]);

  return (
    <form action={addMasterRowAction}>
      <div className="form-grid">
        <div className="form-field">
          <label>メーカー *</label>
          <select name="make" className="select" required value={make} onChange={(e) => { setMake(e.target.value); setModel(""); setChassis(""); }}>
            <option value="">選択</option>
            {makes.map((m) => (
              <option key={m.slug} value={m.slug}>{m.name}</option>
            ))}
          </select>
          <div className="form-hint">WordPress の親カテゴリーから選びます</div>
        </div>
        <div className="form-field">
          <label>車種 *</label>
          <input name="model" className="input" list="vm-models" required value={model} onChange={(e) => { setModel(e.target.value); setChassis(""); }} placeholder="例：5シリーズ" autoComplete="off" />
          <datalist id="vm-models">{lists.models.map((v) => <option key={v} value={v} />)}</datalist>
        </div>
        <div className="form-field">
          <label>型式 *</label>
          <input name="chassis" className="input" list="vm-chassis" required value={chassis} onChange={(e) => setChassis(e.target.value)} placeholder="例：G30" autoComplete="off" />
          <datalist id="vm-chassis">{lists.chassis.map((v) => <option key={v} value={v} />)}</datalist>
        </div>
        <div className="form-field">
          <label>グレード（任意）</label>
          <input name="grade" className="input" list="vm-grades" placeholder="空欄＝すべて" autoComplete="off" />
          <datalist id="vm-grades">{lists.grades.map((v) => <option key={v} value={v} />)}</datalist>
        </div>
        <div className="form-field">
          <label>開始年 *</label>
          <input name="from" type="number" min="1950" max="2100" className="input" required placeholder="例：2017" />
        </div>
        <div className="form-field">
          <label>終了年 *</label>
          <input name="to" type="number" min="1950" max="2100" className="input" required placeholder="例：2023" />
        </div>
        <div className="form-field">
          <label>前期・後期</label>
          <select name="phase" className="select" defaultValue="">
            <option value="">指定なし</option>
            <option value="early">前期</option>
            <option value="late">後期</option>
          </select>
        </div>
      </div>
      <p className="form-hint" style={{ marginTop: 10 }}>
        車種・型式・グレードは、候補から選ぶか新しい名前を入力します（新しい名前は WordPress の属性に自動で追加されます）。表記ゆれ（「5シリーズ」と「5 Series」など）に注意してください。
      </p>
      <div style={{ marginTop: 12, textAlign: "right" }}>
        <Submit />
      </div>
    </form>
  );
}
