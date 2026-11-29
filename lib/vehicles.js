// 適合車種（WordPressプラグイン「Euro Parts Tools」のAPIを使う）
import { pluginFetch } from "./woocommerce";

const NS = "/wc-epm/v1";

// 車種の木構造。プラグインが入っていなければ null
export async function getVehicleTree() {
  try {
    return await pluginFetch(NS, "/vehicles");
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

export async function getProductVehicleIds(productId) {
  try {
    return await pluginFetch(NS, `/products/${encodeURIComponent(productId)}/vehicles`);
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

export async function setProductVehicleIds(productId, ids) {
  return pluginFetch(NS, `/products/${encodeURIComponent(productId)}/vehicles`, {
    method: "PUT",
    body: { ids },
  });
}

export async function addVehicle(name, parent = 0) {
  return pluginFetch(NS, "/vehicles", {
    method: "POST",
    body: { name, parent },
  });
}

// 木構造 → { id: "Audi A4 B9" } の表示名
export function vehicleLabels(tree) {
  const map = {};
  const walk = (nodes, prefix) => {
    for (const n of nodes || []) {
      const label = prefix ? `${prefix} ${n.name}` : n.name;
      map[n.id] = label;
      walk(n.children, label);
    }
  };
  walk(tree, "");
  return map;
}
