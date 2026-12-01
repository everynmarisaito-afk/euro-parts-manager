"use client";

import { useState } from "react";

// 佐川の画面に手入力するとき用：押すとクリップボードにコピー
export default function CopyButton({ text, label = "コピー" }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 1200);
  }
  if (!text) return null;
  return (
    <button type="button" className="copy-btn" onClick={copy} title={text}>
      {done ? "コピーしました" : label}
    </button>
  );
}
