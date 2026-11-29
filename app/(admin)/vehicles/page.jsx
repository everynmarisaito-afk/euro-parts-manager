import { getVehicleMaster, getMakes, fitmentLabel, masterLabels } from "../../../lib/fitment";
import { getCurrentStaff } from "../../../lib/staff";
import AddMasterForm from "./AddMasterForm";
import DeleteRowButton from "./DeleteRowButton";

export const dynamic = "force-dynamic";

// 車両マスタ（WordPress「商品 → 車両マスタ」）の確認画面。編集は WordPress で行う。
export default async function VehiclesPage({ searchParams }) {
  const sp = await searchParams;
  const me = await getCurrentStaff();
  let master = null;
  let makes = null;
  let error = "";
  try {
    [master, makes] = await Promise.all([getVehicleMaster(), getMakes().catch(() => null)]);
  } catch (err) {
    error = err.message;
  }
  const labels = masterLabels(master || []);
  const openMake = typeof sp?.open === "string" ? sp.open : "";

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
            WordPress の「商品 → 車両マスタ」の内容です（{master ? master.length : 0}件）。ここで1件ずつ追加でき、まとめて登録・修正するときは WordPress の CSV を使います。
          </p>
        </div>
      </div>

      {typeof sp?.added === "string" && <div className="alert-success">「{sp.added}」を車両マスタに追加しました</div>}
      {typeof sp?.exists === "string" && <div className="alert-success">「{sp.exists}」は同じ内容がすでに登録されています</div>}
      {sp?.deleted && <div className="alert-success">車両マスタから{sp.deleted}件削除しました</div>}
      {typeof sp?.error === "string" && <div className="alert-error">{sp.error}</div>}
      {error && <div className="alert-error">{error}</div>}

      {master && (
        <div className="card">
          <h2 className="card-title">車両マスタに追加</h2>
          {makes ? (
            <AddMasterForm makes={makes} master={master} />
          ) : (
            <p className="form-hint">
              追加するには、WordPress の Euro Parts Tools を 1.2.0 以上に更新してください。
            </p>
          )}
        </div>
      )}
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
                <details open={openMake === mk}>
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
                                <ul className="vm-rows">
                                  {c.rows.map((r, i) => {
                                    const label = fitmentLabel(r, labels);
                                    return (
                                      <li key={i}>
                                        <span>
                                          {r.grade ? r.grade_label : "全グレード"}・{r.from}〜{r.to}年
                                          {r.phase === "early" ? "（前期）" : r.phase === "late" ? "（後期）" : ""}
                                        </span>
                                        {me?.isAdmin && makes && <DeleteRowButton row={r} label={label} />}
                                      </li>
                                    );
                                  })}
                                </ul>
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
