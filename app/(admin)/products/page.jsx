import Link from "next/link";
import { listProducts, listProductsByIds, listShippingClasses } from "../../../lib/woocommerce";
import { bulkShippingClassAction } from "./actions";
import { getPartNumbers, searchProductIdsByOem } from "../../../lib/oem";
import {
  PRODUCT_STATUSES,
  productStatusInfo,
  formatMoney,
  parcelSize,
} from "../../../lib/format";
import { LOW_STOCK, stockKey, getStockMap } from "../../../lib/stock";

export const dynamic = "force-dynamic";

const TABS = [
  { value: "", label: "すべて" },
  { value: "publish", label: PRODUCT_STATUSES.publish.label },
  { value: "draft", label: PRODUCT_STATUSES.draft.label },
  { value: "private", label: PRODUCT_STATUSES.private.label },
];

function buildHref({ status, search, page }) {
  const p = new URLSearchParams();
  if (status) p.set("status", status);
  if (search) p.set("q", search);
  if (page && page > 1) p.set("page", String(page));
  const qs = p.toString();
  return qs ? `/products?${qs}` : "/products";
}

function priceText(p) {
  if (p.type === "variable") {
    return p.price ? `${formatMoney(p.price)}〜` : "-";
  }
  if (p.sale_price) {
    return (
      <>
        <span style={{ textDecoration: "line-through", color: "#9ca3af", fontSize: 12 }}>
          {formatMoney(p.regular_price)}
        </span>{" "}
        <span style={{ color: "#b91c1c", fontWeight: 700 }}>
          {formatMoney(p.sale_price)}
        </span>
      </>
    );
  }
  return p.regular_price ? formatMoney(p.regular_price) : "-";
}

export default async function ProductsPage({ searchParams }) {
  const sp = await searchParams;
  const status = typeof sp?.status === "string" ? sp.status : "";
  const search = typeof sp?.q === "string" ? sp.q.trim() : "";
  const page = Math.max(1, Number(sp?.page) || 1);

  let products = [];
  let total = 0;
  let totalPages = 1;
  let error = "";
  let stock = {};
  let oemHits = new Set();
  let shippingClasses = [];

  try {
    const res = await listProducts({
      page,
      perPage: 20,
      search,
      status: status || "any",
      orderby: "date",
      order: "desc",
    });
    products = res.data;
    total = res.total;
    totalPages = Math.max(1, res.totalPages);

    // 純正品番でも探す（1ページ目の先頭に追加）
    if (search && page === 1) {
      const oemIds = await searchProductIdsByOem(search);
      const missing = oemIds.filter((id) => !products.some((p) => p.id === id));
      if (missing.length) {
        const extra = await listProductsByIds(missing);
        oemHits = new Set(oemIds);
        products = [...extra, ...products];
        total += extra.length;
      } else {
        oemHits = new Set(oemIds);
      }
    }

    [stock, shippingClasses] = await Promise.all([
      getStockMap(products.map((p) => p.id)),
      listShippingClasses().catch(() => []),
    ]);
  } catch (err) {
    error = err.message;
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">商品管理</h1>
          <p className="page-sub">WooCommerce の商品一覧（{total}件）</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Link href="/products/new" className="btn btn-primary">
          ＋ 商品を登録
        </Link>
        <form method="get" action="/products" style={{ display: "flex", gap: 8 }}>
          {status && <input type="hidden" name="status" value={status} />}
          <input
            className="input"
            type="search"
            name="q"
            defaultValue={search}
            placeholder="商品名・SKU・純正/OEM品番で検索"
            style={{ width: 220 }}
          />
          <button type="submit" className="btn">
            検索
          </button>
        </form>
        </div>
      </div>

      <div className="status-tabs">
        {TABS.map((t) => (
          <Link
            key={t.value || "all"}
            href={buildHref({ status: t.value, search })}
            className={`status-tab${status === t.value ? " is-active" : ""}`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {sp?.updated && <div className="alert-success">荷物サイズを設定しました</div>}
      {typeof sp?.error === "string" && <div className="alert-error">{sp.error}</div>}
      {error && <div className="alert-error">{error}</div>}

      <div className="card" style={{ padding: 0 }}>
        {shippingClasses.length > 0 && products.length > 0 && (
          <form id="bulk-form" action={bulkShippingClassAction} className="bulk-bar">
            <input type="hidden" name="returnTo" value={buildHref({ status, search, page })} />
            <span>チェックした商品の荷物サイズを</span>
            <select name="bulk_shipping_class" className="select" defaultValue="">
              <option value="">選択</option>
              {shippingClasses.map((c) => (
                <option key={c.id} value={c.slug}>{c.name}</option>
              ))}
              <option value="__none__">区分なしにする</option>
            </select>
            <button type="submit" className="btn">まとめて設定</button>
          </form>
        )}
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: 28 }}></th>
                <th className="hide-sm"></th>
                <th>商品</th>
                <th className="hide-sm">カテゴリー</th>
                <th className="num">価格</th>
                <th>社内在庫</th>
                <th>公開</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const ps = productStatusInfo(p.status);
                const img = p.images?.[0]?.src;
                return (
                  <tr key={p.id}>
                    <td>
                      <input type="checkbox" name="ids" value={p.id} form="bulk-form" aria-label={`${p.name}を選択`} />
                    </td>
                    <td className="hide-sm" style={{ width: 44 }}>
                      {img ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={img} alt="" className="thumb" loading="lazy" />
                      ) : (
                        <div className="thumb" />
                      )}
                    </td>
                    <td>
                      <Link href={`/products/${p.id}`} className="row-link">
                        {p.name}
                      </Link>
                      <div style={{ fontSize: 12, color: "#6b7280" }}>
                        {p.sku ? `SKU: ${p.sku}` : "SKUなし"}
                        {p.type === "variable" ? "・バリエーションあり" : ""}
                      </div>
                      {(() => {
                        const pn = getPartNumbers(p);
                        if (!pn.original && !pn.oem) return null;
                        return (
                          <div
                            style={{
                              fontSize: 12,
                              color: oemHits.has(p.id) ? "#1e40af" : "#6b7280",
                              fontWeight: oemHits.has(p.id) ? 700 : 400,
                            }}
                          >
                            {pn.original && `純正品番: ${pn.original}`}
                            {pn.original && pn.oem && "・"}
                            {pn.oem && `OEM品番: ${pn.oem}`}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="hide-sm" style={{ fontSize: 13 }}>
                      {(p.categories || []).map((c) => c.name).join("、") || "-"}
                      <div style={{ fontSize: 11, color: "#6b7280", marginTop: 2 }}>
                        荷物サイズ：{shippingClasses.find((c) => c.slug === p.shipping_class)?.name || "未設定"}
                        {(() => {
                          const sz = parcelSize(p.dimensions?.length, p.dimensions?.width, p.dimensions?.height);
                          return sz ? `・${sz.label}` : "・サイズ未入力";
                        })()}
                        {p.weight ? `・${p.weight}kg` : ""}
                      </div>
                    </td>
                    <td className="num">{priceText(p)}</td>
                    <td style={{ whiteSpace: "nowrap", fontSize: 13 }}>
                      {p.type === "variable" ? (
                        <span style={{ color: "#6b7280" }}>バリエーション別</span>
                      ) : (
                        (() => {
                          const q = stock[stockKey(p.id)]?.quantity ?? 0;
                          return (
                            <span
                              style={{
                                fontWeight: q <= LOW_STOCK ? 700 : 400,
                                color: q <= 0 ? "#b91c1c" : q <= LOW_STOCK ? "#92400e" : "#374151",
                              }}
                            >
                              {q}個{q <= 0 ? "（要発注）" : ""}
                            </span>
                          );
                        })()
                      )}
                      {p.stock_status === "outofstock" && (
                        <div style={{ fontSize: 11, color: "#6b7280" }}>販売停止中</div>
                      )}
                    </td>
                    <td>
                      <span className="badge" style={{ color: ps.color, background: ps.bg }}>
                        {ps.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {!error && products.length === 0 && (
                <tr>
                  <td colSpan={7} className="placeholder">
                    該当する商品はありません
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {totalPages > 1 && (
        <div className="pager">
          <Link
            className="btn"
            aria-disabled={page <= 1}
            href={buildHref({ status, search, page: page - 1 })}
          >
            ← 前へ
          </Link>
          <span>
            {page} / {totalPages}
          </span>
          <Link
            className="btn"
            aria-disabled={page >= totalPages}
            href={buildHref({ status, search, page: page + 1 })}
          >
            次へ →
          </Link>
        </div>
      )}
    </>
  );
}
