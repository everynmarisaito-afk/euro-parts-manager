import { getVehicleMaster } from "../../../lib/fitment";

export const dynamic = "force-dynamic";

// 車両マスタ（WordPress「商品 → 車両マスタ」）の確認画面。編集は WordPress で行う。
export default async function VehiclesPage() {
  let master = null;
  let error = "";
  try {
    master = await getVehicleMaster();
  } catch (err) {
    error = err.message;
  }

  // メーカー → 車種 → 型式 にまとめる
  const tree = new Map();
  for (const r of master || []) {
    if (!tree.has(r.make)) tree.set(r.make, { label: r.make_label, models: new Map() });
    const mk = tree.get(r.make);
    if (!mk.models.has(r.model)) mk.models.set(r.model, { label: r.model_label, chassis: new Map() });
    const md = mk.models.get(r.model);
    if (!md.chassis.has(r.chassis)) md.chassis.set(r.chassis, { label: r.chassis_label, rows: [] });
    md.chassis.get(r.chassis).rows.push(r);
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">車両マスタ</h1>
          <p className="page-sub">
            WordPress の「商品 → 車両マスタ」の内容です（{master ? master.length : 0}件）。追加・修正は WordPress の CSV 登録で行います。
          </p>
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}
      {master === null && !error && (
        <div className="alert-error">
          車両マスタを読み取れません。WordPress で「Euro Parts Tools（1.1.0以上）」と「Euro Parts Vehicle Fitment」が有効になっているか確認してください。
        </div>
      )}

      {master && (
        <div className="card">
          {tree.size === 0 && <p className="form-hint">車両マスタが未登録です。</p>}
          <ul className="vh-list">
            {[...tree.entries()].map(([mk, m]) => (
              <li key={mk}>
                <details>
                  <summary>
                    <b>{m.label}</b>
                    <span className="vh-count">{m.models.size}車種</span>
                  </summary>
                  <ul className="vh-list">
                    {[...m.models.entries()].map(([md, d]) => (
                      <li key={md}>
                        <details>
                          <summary>
                            {d.label}
                            <span className="vh-count">{d.chassis.size}型式</span>
                          </summary>
                          <ul className="vh-list">
                            {[...d.chassis.entries()].map(([ch, c]) => (
                              <li key={ch}>
                                {c.label}
                                <span className="vh-count">
                                  {Math.min(...c.rows.map((r) => r.from))}〜
                                  {Math.max(...c.rows.map((r) => r.to))}年
                                  {c.rows.some((r) => r.grade)
                                    ? `・グレード ${[...new Set(c.rows.filter((r) => r.grade).map((r) => r.grade_label))].join("、")}`
                                    : ""}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </details>
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
