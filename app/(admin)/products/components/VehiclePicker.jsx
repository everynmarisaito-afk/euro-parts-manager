"use client";

import { useMemo, useState } from "react";

// 適合車種の選択（メーカー → 車種 → 型式）。選んだIDを hidden で送る。
export default function VehiclePicker({ tree, selected = [] }) {
  const [checked, setChecked] = useState(() => new Set(selected.map(Number)));
  const [open, setOpen] = useState(() => {
    // 選択済みの車種があるメーカー・車種は最初から開いておく
    const s = new Set();
    const sel = new Set(selected.map(Number));
    const walk = (nodes, parents) => {
      for (const n of nodes || []) {
        if (sel.has(n.id)) parents.forEach((p) => s.add(p));
        walk(n.children, [...parents, n.id]);
      }
    };
    walk(tree, []);
    return s;
  });
  const [filter, setFilter] = useState("");

  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return null;
    const ids = new Set();
    const walk = (nodes, parents) => {
      for (const n of nodes || []) {
        const hit = n.name.toLowerCase().includes(q);
        if (hit) {
          ids.add(n.id);
          parents.forEach((p) => ids.add(p));
          // ヒットしたノードの子もすべて表示
          const addAll = (ns) => ns.forEach((c) => { ids.add(c.id); addAll(c.children || []); });
          addAll(n.children || []);
        }
        walk(n.children, [...parents, n.id]);
      }
    };
    walk(tree, []);
    return ids;
  }, [filter, tree]);

  function toggle(id) {
    setChecked((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleOpen(id) {
    setOpen((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function Node({ node, depth }) {
    if (visible && !visible.has(node.id)) return null;
    const hasChildren = node.children?.length > 0;
    const isOpen = visible ? true : open.has(node.id);
    return (
      <div>
        <div className="vp-row" style={{ paddingLeft: depth * 20 }}>
          {hasChildren ? (
            <button type="button" className="vp-toggle" onClick={() => toggleOpen(node.id)}>
              {isOpen ? "▾" : "▸"}
            </button>
          ) : (
            <span className="vp-toggle" />
          )}
          <label>
            <input
              type="checkbox"
              checked={checked.has(node.id)}
              onChange={() => toggle(node.id)}
            />{" "}
            {node.name}
          </label>
        </div>
        {hasChildren && isOpen &&
          node.children.map((c) => <Node key={c.id} node={c} depth={depth + 1} />)}
      </div>
    );
  }

  return (
    <div>
      <input type="hidden" name="has_vehicles" value="1" />
      {[...checked].map((id) => (
        <input key={id} type="hidden" name="vehicle_ids" value={id} />
      ))}
      {tree.length === 0 ? (
        <p className="form-hint">
          車種がまだ登録されていません。左メニューの「適合車種」から登録してください。
        </p>
      ) : (
        <>
          <input
            className="input"
            placeholder="車種名で絞り込み（例：A4、Golf）"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            style={{ width: "100%", marginBottom: 8 }}
          />
          <div className="vp-tree">
            {tree.map((n) => (
              <Node key={n.id} node={n} depth={0} />
            ))}
          </div>
          <div className="form-hint">
            型式まで選ぶのがおすすめです（型式を選ぶと、そのメーカー・車種の一覧にも自動で表示されます）。選択中：{checked.size}件
          </div>
        </>
      )}
    </div>
  );
}
