import { getVehicleTree } from "../../../lib/vehicles";
import { addVehicleAction } from "./actions";

export const dynamic = "force-dynamic";

const LEVELS = ["メーカー", "車種", "型式"];
const EXAMPLES = ["例：Audi", "例：A4", "例：B9（8W）"];

function AddForm({ parent, level }) {
  return (
    <form action={addVehicleAction} className="vh-add">
      <input type="hidden" name="parent" value={parent} />
      <input
        name="name"
        className="input"
        required
        placeholder={`${LEVELS[level]}を追加（${EXAMPLES[level]}）`}
      />
      <button type="submit" className="btn">
        追加
      </button>
    </form>
  );
}

function Branch({ nodes, level, openId }) {
  return (
    <ul className="vh-list">
      {nodes.map((n) => (
        <li key={n.id}>
          {level < 2 ? (
            <details open={openId === n.id || n.children?.some((c) => c.id === openId)}>
              <summary>
                <b>{n.name}</b>
                <span className="vh-count">
                  {n.children?.length || 0}
                  {level === 0 ? "車種" : "型式"}・商品{n.count}件
                </span>
              </summary>
              {n.children?.length > 0 && (
                <Branch nodes={n.children} level={level + 1} openId={openId} />
              )}
              <AddForm parent={n.id} level={level + 1} />
            </details>
          ) : (
            <span>
              {n.name}
              <span className="vh-count">商品{n.count}件</span>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

export default async function VehiclesPage({ searchParams }) {
  const sp = await searchParams;
  let tree = null;
  let error = "";
  try {
    tree = await getVehicleTree();
  } catch (err) {
    error = err.message;
  }
  const openId = Number(sp?.open) || 0;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">適合車種</h1>
          <p className="page-sub">
            メーカー → 車種 → 型式 の順に登録します。ECサイトの「車種から探す」に使われます。
          </p>
        </div>
      </div>

      {typeof sp?.added === "string" && <div className="alert-success">「{sp.added}」を追加しました</div>}
      {typeof sp?.exists === "string" && <div className="alert-success">「{sp.exists}」はすでに登録されています</div>}
      {typeof sp?.error === "string" && <div className="alert-error">{sp.error}</div>}
      {error && <div className="alert-error">{error}</div>}

      {tree === null && !error && (
        <div className="alert-error">
          WordPress にプラグイン「Euro Parts Tools」が入っていないため、適合車種を使えません。プラグインを有効化してください。
        </div>
      )}

      {tree && (
        <div className="card">
          {tree.length > 0 ? (
            <Branch nodes={tree} level={0} openId={openId} />
          ) : (
            <p className="form-hint">まだ登録がありません。まずメーカーを追加してください。</p>
          )}
          <div style={{ marginTop: 12 }}>
            <AddForm parent={0} level={0} />
          </div>
        </div>
      )}
    </>
  );
}
