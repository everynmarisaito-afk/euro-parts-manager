import Link from "next/link";
import { listOrders } from "../../../lib/woocommerce";
import {
  formatDateTime,
  formatMoney,
  personName,
} from "../../../lib/format";
import { CARRIERS, getTracking } from "../../../lib/shipping";
import { markShippedAction } from "./actions";
import { shipTo, getExportMap, listExportBatches, orderToEhidenRow, formatPostcode } from "../../../lib/sagawa";
import { prefectureName } from "../../../lib/format";
import CopyButton from "./components/CopyButton";
import SelectAll from "./components/SelectAll";

import { syncStockQuietly } from "../../../lib/stock";

export const dynamic = "force-dynamic";

const TABS = [
  { value: "pending", label: "未発送" },
  { value: "shipped", label: "発送済み" },
  { value: "labels", label: "伝票の出力履歴" },
];

function buildHref({ tab, page }) {
  const p = new URLSearchParams();
  if (tab && tab !== "pending") p.set("tab", tab);
  if (page && page > 1) p.set("page", String(page));
  const qs = p.toString();
  return qs ? `/shipping?${qs}` : "/shipping";
}

function daysSince(gmt) {
  if (!gmt) return 0;
  const d = new Date(gmt.endsWith("Z") ? gmt : `${gmt}Z`);
  return Math.floor((Date.now() - d.getTime()) / 86400000);
}

function OrderItems({ order }) {
  return (
    <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14 }}>
      {(order.line_items || []).map((li) => (
        <li key={li.id}>
          {li.name} <b>×{li.quantity}</b>
          {li.sku && (
            <span style={{ fontSize: 12, color: "#6b7280" }}>（{li.sku}）</span>
          )}
        </li>
      ))}
    </ul>
  );
}

function Address({ order }) {
  const to = shipTo(order);
  const name = personName(to);
  const post = formatPostcode(to.postcode);
  const addr = [prefectureName(to.state), to.city, to.address_1, to.address_2].filter(Boolean).join(" ");
  const all = [`〒${post}`, addr, to.company, `${name} 様`, to.phone ? `TEL ${to.phone}` : ""]
    .filter(Boolean)
    .join("\n");
  return (
    <div style={{ fontSize: 14, lineHeight: 1.8 }}>
      <div>
        <b>{name} 様</b>
        <CopyButton text={name} />
      </div>
      {post && (
        <div>
          〒{post}
          <CopyButton text={post} />
        </div>
      )}
      {addr && (
        <div>
          {addr}
          <CopyButton text={addr} />
        </div>
      )}
      {to.company && (
        <div>
          {to.company}
          <CopyButton text={to.company} />
        </div>
      )}
      {to.phone && (
        <div>
          TEL {to.phone}
          <CopyButton text={to.phone} />
        </div>
      )}
      <div style={{ marginTop: 4 }}>
        <CopyButton text={all} label="まとめてコピー" />
      </div>
    </div>
  );
}

export default async function ShippingPage({ searchParams }) {
  const sp = await searchParams;
  await syncStockQuietly();
  const tab = ["shipped", "labels"].includes(sp?.tab) ? sp.tab : "pending";
  const page = Math.max(1, Number(sp?.page) || 1);
  const returnTo = buildHref({ tab, page });

  let orders = [];
  let total = 0;
  let totalPages = 1;
  let error = "";

  let exportMap = {};
  let batches = [];
  try {
    if (tab === "labels") {
      batches = await listExportBatches();
    } else {
    const res = await listOrders({
      page,
      perPage: 20,
      status: tab === "pending" ? "processing" : "completed",
      // 未発送は古い注文から、発送済みは新しい順
      order: tab === "pending" ? "asc" : "desc",
    });
    orders = res.data;
    total = res.total;
    totalPages = Math.max(1, res.totalPages);
    }
    if (tab === "pending" && orders.length) {
      try {
        exportMap = await getExportMap(orders.map((o) => o.id));
      } catch (err) {
        console.error("[sagawa] 出力履歴を読めません", err);
      }
    }
  } catch (err) {
    error = err.message;
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">発送管理</h1>
          <p className="page-sub">
            {tab === "pending"
              ? `ステータスが「処理中」の注文（${total}件）を古い順に表示`
              : tab === "shipped"
              ? `ステータスが「完了」の注文（${total}件）`
              : "佐川 e飛伝Ⅲ 用CSVを出力した記録（新しい順）"}
          </p>
        </div>
      </div>

      <div className="status-tabs">
        {TABS.map((t) => (
          <Link
            key={t.value}
            href={buildHref({ tab: t.value })}
            className={`status-tab${tab === t.value ? " is-active" : ""}`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {typeof sp?.shipped === "string" && (
        <div className="alert-success">注文 #{sp.shipped} を発送済みにしました</div>
      )}
      {typeof sp?.astinfo === "string" && (
        <div className="alert-error" style={{ background: "#fffbeb", color: "#92400e", borderColor: "#fde68a" }}>
          発送済みにしましたが、AST には登録できませんでした（{sp.astinfo}）。
          お客様には管理アプリから追跡番号のお知らせを送っています。
        </div>
      )}
      {typeof sp?.error === "string" && <div className="alert-error">{sp.error}</div>}
      {error && <div className="alert-error">{error}</div>}

      {!error && tab !== "labels" && orders.length === 0 && (
        <div className="card placeholder">
          {tab === "pending" ? "未発送の注文はありません 🎉" : "発送済みの注文はありません"}
        </div>
      )}

      {tab === "pending" && orders.length > 0 && (
        <form
          id="sagawa-form"
          action="/shipping/sagawa-csv"
          method="post"
          className="card label-bar"
          style={{ marginBottom: 12 }}
        >
          <div>
            <b>佐川の送り状（e飛伝Ⅲ）</b>
            <div className="form-hint" style={{ marginTop: 2 }}>
              チェックした注文を e飛伝Ⅲ に取り込むCSVで出力します。e飛伝Ⅲ の「送り状データ取込」で
              共通テンプレート「標準_飛脚宅配便_CSV_ヘッダ有」を選んで取り込んでください。
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <SelectAll form="sagawa-form" />
            <button type="submit" className="btn btn-primary">
              佐川CSVを出力
            </button>
          </div>
        </form>
      )}

      {tab === "pending" &&
        orders.map((o) => {
          const days = daysSince(o.date_created_gmt);
          const exp = exportMap[o.id];
          const { warnings } = orderToEhidenRow(o);
          return (
            <div key={o.id} className="card ship-card">
              <div className="ship-head">
                <div>
                  <label className="ship-pick">
                    <input
                      type="checkbox"
                      name="orderIds"
                      value={o.id}
                      form="sagawa-form"
                      defaultChecked={!exp}
                    />
                    伝票
                  </label>
                  <Link href={`/orders/${o.id}`} className="row-link">
                    注文 #{o.number}
                  </Link>
                  <span style={{ fontSize: 12, color: "#6b7280", marginLeft: 8 }}>
                    {formatDateTime(o.date_created_gmt)}
                  </span>
                  {days >= 3 && (
                    <span
                      className="badge"
                      style={{ marginLeft: 8, color: "#991b1b", background: "#fee2e2" }}
                    >
                      注文から{days}日
                    </span>
                  )}
                  {exp && (
                    <span
                      className="badge"
                      style={{ marginLeft: 8, color: "#1e40af", background: "#dbeafe" }}
                      title={`${exp.by}${exp.count > 1 ? `・${exp.count}回出力` : ""}`}
                    >
                      佐川CSV出力済み {formatDateTime(exp.at)}
                    </span>
                  )}
                  {warnings.length > 0 && (
                    <div className="ship-warn">⚠ {warnings.join(" / ")}</div>
                  )}
                </div>
                <div style={{ fontSize: 13, color: "#6b7280" }}>
                  {o.shipping_lines?.[0]?.method_title || "配送方法未設定"}・
                  {formatMoney(o.total, o.currency)}
                </div>
              </div>

              <div className="grid-2" style={{ marginTop: 12 }}>
                <div>
                  <div className="ship-label">お届け先</div>
                  <Address order={o} />
                </div>
                <div>
                  <div className="ship-label">商品</div>
                  <OrderItems order={o} />
                  {o.customer_note && (
                    <div className="ship-note">備考：{o.customer_note}</div>
                  )}
                </div>
              </div>

              <form action={markShippedAction} className="ship-form">
                <input type="hidden" name="orderId" value={o.id} />
                <input type="hidden" name="returnTo" value={returnTo} />
                <select name="carrier" className="select" defaultValue="sagawa" required>
                  {Object.entries(CARRIERS).map(([k, c]) => (
                    <option key={k} value={k}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  name="tracking"
                  className="input"
                  placeholder="追跡番号"
                  inputMode="numeric"
                  autoComplete="off"
                  required
                  style={{ flex: 1, minWidth: 160 }}
                />
                <label className="ship-notify">
                  <input type="checkbox" name="notify" defaultChecked />
                  お客様にメールで知らせる（AST未使用時）
                </label>
                <button type="submit" className="btn btn-primary">
                  発送済みにする
                </button>
              </form>
            </div>
          );
        })}

      {tab === "shipped" && orders.length > 0 && (
        <div className="card" style={{ padding: 0 }}>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>注文番号</th>
                  <th>お届け先</th>
                  <th className="hide-sm">商品</th>
                  <th>配送業者・追跡番号</th>
                  <th className="hide-sm">発送日時</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => {
                  const t = getTracking(o);
                  const to = shipTo(o);
                  return (
                    <tr key={o.id}>
                      <td>
                        <Link href={`/orders/${o.id}`} className="row-link">
                          #{o.number}
                        </Link>
                      </td>
                      <td>{personName(to)}</td>
                      <td className="hide-sm" style={{ fontSize: 13 }}>
                        {o.line_items?.[0]?.name || "-"}
                        {o.line_items?.length > 1 ? ` ほか${o.line_items.length - 1}点` : ""}
                      </td>
                      <td>
                        {t ? (
                          <>
                            <div style={{ fontSize: 12, color: "#6b7280" }}>
                              {t.carrierLabel}
                            </div>
                            {t.url ? (
                              <a href={t.url} target="_blank" rel="noreferrer">
                                {t.number}
                              </a>
                            ) : (
                              t.number
                            )}
                          </>
                        ) : (
                          <span style={{ fontSize: 12, color: "#9ca3af" }}>
                            追跡番号なし
                          </span>
                        )}
                      </td>
                      <td className="hide-sm" style={{ whiteSpace: "nowrap" }}>
                        {t?.shippedAt
                          ? formatDateTime(t.shippedAt)
                          : formatDateTime(o.date_completed_gmt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "labels" && !error && batches.length === 0 && (
        <div className="card placeholder">まだ佐川CSVを出力していません</div>
      )}
      {tab === "labels" && batches.length > 0 && (
        <div className="card" style={{ padding: 0 }}>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>出力日時</th>
                  <th>担当</th>
                  <th>注文</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {batches.map((b) => (
                  <tr key={b.id}>
                    <td style={{ whiteSpace: "nowrap" }}>{formatDateTime(b.at)}</td>
                    <td style={{ fontSize: 13 }}>{b.by}</td>
                    <td style={{ fontSize: 13 }}>
                      {b.orders.map((x, i) => (
                        <span key={x.id}>
                          {i > 0 && "、"}
                          <Link href={`/orders/${x.id}`} className="row-link">
                            #{x.number}
                          </Link>
                          {x.recipient && <span style={{ color: "#6b7280" }}> {x.recipient}様</span>}
                        </span>
                      ))}
                    </td>
                    <td>
                      <form action="/shipping/sagawa-csv" method="post">
                        <input type="hidden" name="again" value="1" />
                        {b.orders.map((x) => (
                          <input key={x.id} type="hidden" name="orderIds" value={x.id} />
                        ))}
                        <button type="submit" className="btn btn-sm">
                          もう一度ダウンロード
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab !== "labels" && totalPages > 1 && (
        <div className="pager">
          <Link
            className="btn"
            aria-disabled={page <= 1}
            href={buildHref({ tab, page: page - 1 })}
          >
            ← 前へ
          </Link>
          <span>
            {page} / {totalPages}
          </span>
          <Link
            className="btn"
            aria-disabled={page >= totalPages}
            href={buildHref({ tab, page: page + 1 })}
          >
            次へ →
          </Link>
        </div>
      )}
    </>
  );
}
