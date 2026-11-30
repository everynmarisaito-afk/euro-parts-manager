import { requireAdmin } from "../../../lib/staff";
import { PREFECTURES } from "../../../lib/format";
import {
  listClasses,
  listZones,
  readZoneRates,
  locationLabel,
} from "../../../lib/shipping-rates";
import {
  addClassAction,
  renameClassAction,
  saveRatesAction,
  createJapanZoneAction,
  createRegionZoneAction,
  deleteZoneAction,
} from "./actions";
import ConfirmSubmit from "./ConfirmSubmit";

export const dynamic = "force-dynamic";

function YenInput({ name, defaultValue, placeholder = "0" }) {
  return (
    <div className="yen-input">
      <span>¥</span>
      <input
        name={name}
        className="input"
        inputMode="numeric"
        defaultValue={defaultValue}
        placeholder={placeholder}
      />
    </div>
  );
}

export default async function ShippingSettingsPage({ searchParams }) {
  await requireAdmin();
  const sp = await searchParams;

  let classes = [];
  let zones = [];
  let error = "";
  try {
    [classes, zones] = await Promise.all([listClasses(), listZones()]);
  } catch (err) {
    error = err.message;
  }
  const hasJapan = zones.some((z) =>
    z.locations.some((l) => l.type === "country" && l.code === "JP")
  );

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">送料設定</h1>
          <p className="page-sub">
            商品の大きさ（荷物サイズ）ごとの送料を設定します。ECサイトのカート・購入画面にすぐ反映されます。
          </p>
        </div>
      </div>

      {typeof sp?.ok === "string" && <div className="alert-success">{sp.ok}</div>}
      {typeof sp?.error === "string" && <div className="alert-error">{sp.error}</div>}
      {error && <div className="alert-error">{error}</div>}

      {/* ---------- 荷物サイズ ---------- */}
      <div className="card">
        <h2 className="card-title">1. 荷物サイズ（S・M・L など）</h2>
        {classes.length === 0 && (
          <p className="form-hint">
            まだありません。まず「S」「M」「L」などを追加してください。
          </p>
        )}
        {classes.map((c) => (
          <form key={c.id} action={renameClassAction} className="sc-row">
            <input type="hidden" name="id" value={c.id} />
            <input name="name" className="input" defaultValue={c.name} required />
            <span className="form-hint" style={{ margin: 0 }}>
              商品 {c.count ?? 0}件
            </span>
            <button type="submit" className="btn">
              名前を変更
            </button>
          </form>
        ))}
        <form action={addClassAction} className="sc-row" style={{ marginTop: 10 }}>
          <input name="name" className="input" placeholder="例：L（バンパー・マフラーなど）" required />
          <button type="submit" className="btn btn-primary">
            ＋ 区分を追加
          </button>
        </form>
        <p className="form-hint">
          商品への区分の設定は、「商品管理」の一覧でまとめて、または商品画面の「荷物サイズ」で行います。
        </p>
      </div>

      {/* ---------- 配送エリアと送料 ---------- */}
      <h2 className="section-title">2. 配送エリアごとの送料</h2>

      {!hasJapan && !error && (
        <div className="card" style={{ background: "#eff6ff", borderColor: "#bfdbfe" }}>
          <p style={{ margin: "0 0 10px", fontSize: 14 }}>
            全国向けの配送エリアがまだありません。まず「日本」のエリアを作ってください。
          </p>
          <form action={createJapanZoneAction}>
            <button type="submit" className="btn btn-primary">
              配送エリア「日本」を作る
            </button>
          </form>
        </div>
      )}

      {zones.map((z) => {
        const r = readZoneRates(z, classes);
        const save = saveRatesAction.bind(null, z.id);
        const del = deleteZoneAction.bind(null, z.id);
        const isNational = z.locations.some((l) => l.type === "country" && l.code === "JP");
        return (
          <div key={z.id} className="card">
            <div className="zone-head">
              <div>
                <h3 className="card-title" style={{ margin: 0 }}>
                  {z.name}
                </h3>
                <div className="form-hint" style={{ marginTop: 4 }}>
                  対象：
                  {z.locations.length
                    ? z.locations.map((l) => locationLabel(l, PREFECTURES)).join("、")
                    : "地域が未設定"}
                  {!isNational && "（全国の送料より優先）"}
                </div>
              </div>
              <form action={del}>
                <ConfirmSubmit
                  message={`配送エリア「${z.name}」を削除します。この地域のお客様には別のエリアの送料が使われます。よろしいですか？`}
                  className="btn"
                >
                  削除
                </ConfirmSubmit>
              </form>
            </div>

            <form action={save}>
              <div className="rate-grid">
                {classes.map((c) => (
                  <label key={c.id}>
                    {c.name}
                    <YenInput name={`class_${c.id}`} defaultValue={r.classCosts[c.id]} />
                  </label>
                ))}
                <label>
                  区分なしの商品
                  <YenInput name="no_class" defaultValue={r.noClass} />
                </label>
                <label>
                  基本料金（全注文に加算）
                  <YenInput name="base" defaultValue={r.base} />
                </label>
              </div>

              <div className="form-grid" style={{ marginTop: 14 }}>
                <div className="form-field">
                  <label>計算方法</label>
                  <select name="type" className="select" defaultValue={r.type}>
                    <option value="order">一番高い区分の送料を1回だけ（おすすめ）</option>
                    <option value="class">区分ごとに送料を足す</option>
                  </select>
                  <div className="form-hint">
                    例：小物と大型を一緒に買ったとき、「1回だけ」なら大型の送料のみ
                  </div>
                </div>
                <div className="form-field">
                  <label>送料無料になる金額（空欄＝送料無料なし）</label>
                  <YenInput name="free_min" defaultValue={r.freeMin} placeholder="例：11000" />
                  <div className="form-hint">
                    この金額以上の注文はすべて送料無料になります（大型も含みます）
                  </div>
                </div>
                <div className="form-field">
                  <label>お客様に表示する名前</label>
                  <input name="title" className="input" defaultValue={r.title} />
                </div>
              </div>

              <div style={{ marginTop: 14, textAlign: "right" }}>
                <button type="submit" className="btn btn-primary">
                  {z.name} の送料を保存
                </button>
              </div>
            </form>
          </div>
        );
      })}

      {/* ---------- 地域別エリアの追加 ---------- */}
      <div className="card">
        <h3 className="card-title">地域別の送料を追加（北海道・沖縄など）</h3>
        <form action={createRegionZoneAction}>
          <div className="form-field" style={{ maxWidth: 360 }}>
            <label>エリア名</label>
            <input name="name" className="input" placeholder="例：北海道・沖縄" required />
          </div>
          <div className="pref-grid">
            {PREFECTURES.map((p, i) => {
              const code = `JP${String(i + 1).padStart(2, "0")}`;
              return (
                <label key={code}>
                  <input type="checkbox" name="pref" value={code} /> {p}
                </label>
              );
            })}
          </div>
          <div style={{ marginTop: 12, textAlign: "right" }}>
            <button type="submit" className="btn">
              ＋ このエリアを作る
            </button>
          </div>
        </form>
        <p className="form-hint">
          作ったあと、上にそのエリアの送料の入力欄が出ます。選んだ都道府県は、全国の送料ではなくこちらの送料になります。
        </p>
      </div>
    </>
  );
}
