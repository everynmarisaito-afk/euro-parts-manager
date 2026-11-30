"use client";

import { useState } from "react";
import { parcelSize } from "../../../../lib/format";

// 荷物の大きさ（梱包後）。WooCommerce の重量・寸法に保存する
export default function PackageFields({ initial = {} }) {
  const [v, setV] = useState({
    length: initial.length || "",
    width: initial.width || "",
    height: initial.height || "",
    weight: initial.weight || "",
  });
  const size = parcelSize(v.length, v.width, v.height);
  const set = (k) => (e) => setV((p) => ({ ...p, [k]: e.target.value }));

  return (
    <div>
      <input type="hidden" name="has_package" value="1" />
      <div className="pkg-grid">
        <label>
          縦（cm）
          <input name="pkg_length" className="input" inputMode="decimal" value={v.length} onChange={set("length")} />
        </label>
        <label>
          横（cm）
          <input name="pkg_width" className="input" inputMode="decimal" value={v.width} onChange={set("width")} />
        </label>
        <label>
          高さ（cm）
          <input name="pkg_height" className="input" inputMode="decimal" value={v.height} onChange={set("height")} />
        </label>
        <label>
          重さ（kg）
          <input name="pkg_weight" className="input" inputMode="decimal" value={v.weight} onChange={set("weight")} />
        </label>
      </div>
      <div className="pkg-result">
        {size ? (
          <>
            3辺合計 <b>{size.total}cm</b> → <b className="pkg-size">{size.label}</b>
          </>
        ) : (
          <span className="form-hint" style={{ margin: 0 }}>
            縦・横・高さを入れると、宅配便のサイズ（60〜200サイズ）が出ます
          </span>
        )}
      </div>
      <div className="form-hint">梱包したあとの箱のサイズを入れてください。荷物サイズを選ぶときの目安になります。</div>
    </div>
  );
}
