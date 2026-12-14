import { Icon } from "../../components/Icon";
import type { InventoryMovement } from "../inventory/InventoryPage";
import type { PurchaseOrder } from "../inventory/purchaseOrderTypes";
import type { SaleRecord, MerchantReceiptProfile } from "../sales/types";
import { formatMoney } from "../../utils/money";

type OperatorWorkspace = "pos" | "sales" | "inventory" | "settings";

type OperatorPageProps = {
  merchant: MerchantReceiptProfile;
  sales: SaleRecord[];
  movements: InventoryMovement[];
  purchaseOrders: PurchaseOrder[];
  onNavigate: (workspace: OperatorWorkspace) => void;
};

function formatActivityTime(value: string) {
  return new Date(value).toLocaleString("en-ZA", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function OperatorPage({
  merchant,
  sales,
  movements,
  purchaseOrders,
  onNavigate,
}: OperatorPageProps) {
  const cashierName = merchant.cashierName?.trim();
  const cashierSales = cashierName
    ? sales.filter((sale) =>
        sale.merchant.cashierName?.trim() === cashierName &&
        sale.merchant.registerName === merchant.registerName,
      )
    : [];
  const salesTotalCents = cashierSales.reduce((sum, sale) => sum + sale.totalCents, 0);
  const productsSold = new Map<string, {
    productId: string;
    name: string;
    sku: string;
    unit: string;
    quantity: number;
    transactions: Set<string>;
  }>();
  for (const sale of cashierSales) {
    for (const item of sale.items) {
      const current = productsSold.get(item.productId) ?? {
        productId: item.productId,
        name: item.name,
        sku: item.sku,
        unit: item.unit,
        quantity: 0,
        transactions: new Set<string>(),
      };
      current.quantity += item.quantity;
      current.transactions.add(sale.id);
      productsSold.set(item.productId, current);
    }
  }
  const productRows = [...productsSold.values()].sort((first, second) => second.quantity - first.quantity);
  const recentActivity = [
    ...cashierSales.map((sale) => ({
      id: sale.id,
      date: sale.completedAt,
      title: "Cashier sale completed",
      detail: `${sale.receiptNumber} · ${sale.items.length} ${sale.items.length === 1 ? "line" : "lines"}`,
      amount: formatMoney(sale.totalCents),
      icon: "sales" as const,
    })),
    ...movements.map((movement) => ({
      id: movement.id,
      date: movement.createdAt,
      title: movement.kind === "receipt"
        ? "Stock received"
        : movement.kind === "return"
          ? "Returned stock restocked"
        : movement.kind === "count"
          ? "Stock count recorded"
          : movement.kind === "waste"
            ? "Waste recorded"
            : "Sale stock movement",
      detail: `${movement.productName} · ${movement.reason}`,
      amount: "",
      icon: "inventory" as const,
    })),
    ...purchaseOrders.map((purchaseOrder) => ({
      id: purchaseOrder.id,
      date: purchaseOrder.createdAt,
      title: "Supplier order placed",
      detail: `${purchaseOrder.orderNumber} · ${purchaseOrder.supplierName}`,
      amount: "",
      icon: "bag" as const,
    })),
  ]
    .sort((first, second) => new Date(second.date).getTime() - new Date(first.date).getTime())
    .slice(0, 8);

  return (
    <div className="products-page operator-page">
      <div className="page-heading products-page__heading">
        <div>
          <div className="section-eyebrow">ACCOUNT & SESSION</div>
          <h1>Preview cashier</h1>
          <p>Cashier performance and till context for the current browser preview.</p>
        </div>
        <span className="operator-session-pill"><span />Local preview session</span>
      </div>

      <div className="products-preview-note" role="note">
        <Icon name="info" size={17} />
        <span>Cashier assignment is a preview setting, not a signed-in identity. Sales use the cashier and register saved at checkout; actions and reports reset when the preview refreshes.</span>
      </div>

      <section className="operator-identity-card" aria-label="Current preview cashier">
        <div className="operator-avatar">{cashierName ? cashierName.slice(0, 2).toUpperCase() : "—"}</div>
        <div className="operator-identity-card__main">
          <span className="section-eyebrow">CASHIER ASSIGNED TO THIS TILL</span>
          <h2>{cashierName || "Cashier not assigned"}</h2>
          <p>{merchant.registerName} · preview assignment only</p>
        </div>
        <button className="product-secondary-action" type="button" onClick={() => onNavigate("settings")}>
          <Icon name="settings" size={16} />
          Store settings
        </button>
      </section>

      <section className="product-metrics operator-metrics" aria-label="Current preview session">
        <article className="product-metric">
          <span>Cashier sales</span>
          <strong>{cashierSales.length}</strong>
          <small>On this register in this session</small>
        </article>
        <article className="product-metric">
          <span>Cashier net sales</span>
          <strong>{formatMoney(salesTotalCents)}</strong>
          <small>After discounts; VAT not configured</small>
        </article>
        <article className="product-metric">
          <span>Stock movements</span>
          <strong>{movements.length}</strong>
          <small>Session total; actions are not cashier-attributed</small>
        </article>
        <article className="product-metric">
          <span>Supplier orders</span>
          <strong>{purchaseOrders.length}</strong>
          <small>Session total; orders are not cashier-attributed</small>
        </article>
      </section>

      <div className="operator-panels">
        <section className="settings-card" aria-labelledby="operator-store-title">
          <header className="settings-card__header">
            <span className="settings-card__icon"><Icon name="store" size={19} /></span>
            <div>
              <h2 id="operator-store-title">Current store context</h2>
              <p>Workspace and register labels active in this preview.</p>
            </div>
          </header>
          <dl className="settings-status-list">
            <div><dt>Business</dt><dd>{merchant.businessName}</dd></div>
            <div><dt>Branch</dt><dd>{merchant.locationName || "Main store"}</dd></div>
            <div><dt>Register</dt><dd>{merchant.registerName}</dd></div>
            <div><dt>Assigned cashier</dt><dd>{cashierName || "Not assigned"}</dd></div>
            <div><dt>Access level</dt><dd className="settings-status--pending">Demo only · not enforced</dd></div>
          </dl>
        </section>

        <section className="settings-card" aria-labelledby="operator-access-title">
          <header className="settings-card__header">
            <span className="settings-card__icon"><Icon name="settings" size={19} /></span>
            <div>
              <h2 id="operator-access-title">Account & security</h2>
              <p>Authentication features are not connected in this MVP preview.</p>
            </div>
          </header>
          <ul className="settings-check-list">
            <li><span>Sign-in account</span><strong className="settings-status--pending">Not configured</strong></li>
            <li><span>Role permissions</span><strong className="settings-status--pending">Not enforced</strong></li>
            <li><span>Password / MFA</span><strong className="settings-status--pending">Unavailable</strong></li>
            <li><span>Session persistence</span><strong>Browser session only</strong></li>
          </ul>
        </section>

        <section className="settings-card operator-activity-card" aria-labelledby="operator-activity-title">
          <header className="settings-card__header">
            <span className="settings-card__icon"><Icon name="clock" size={19} /></span>
            <div>
              <h2 id="operator-activity-title">Cashier sales & store activity</h2>
              <p>Sales match this cashier and register; other session events are not attributed to a cashier.</p>
            </div>
          </header>
          {recentActivity.length > 0 ? (
            <ol className="overview-activity-list">
              {recentActivity.map((activity) => (
                <li key={`${activity.icon}-${activity.id}`}>
                  <span className="overview-activity-icon">
                    <Icon name={activity.icon} size={17} />
                  </span>
                  <span className="overview-activity-list__copy">
                    <strong>{activity.title}</strong>
                    <small>{activity.detail}</small>
                  </span>
                  {activity.amount && <strong className="overview-activity-list__amount">{activity.amount}</strong>}
                  <time dateTime={activity.date}>{formatActivityTime(activity.date)}</time>
                </li>
              ))}
            </ol>
          ) : (
            <div className="overview-empty overview-empty--compact">
              <strong>No session activity yet</strong>
              <p>Sales and stock actions will appear here during this preview session.</p>
            </div>
          )}
        </section>

        <section className="settings-card operator-activity-card" aria-labelledby="operator-products-title">
          <header className="settings-card__header">
            <span className="settings-card__icon"><Icon name="products" size={19} /></span>
            <div>
              <h2 id="operator-products-title">Products sold by this cashier</h2>
              <p>Quantities are grouped by product and keep each product's unit separate.</p>
            </div>
          </header>
          {productRows.length > 0 ? (
            <div className="products-table-scroll">
              <table className="products-table reports-table">
                <thead>
                  <tr>
                    <th scope="col">Product</th>
                    <th scope="col">Quantity sold</th>
                    <th scope="col">Transactions</th>
                  </tr>
                </thead>
                <tbody>
                  {productRows.map((product) => (
                    <tr key={product.productId}>
                      <td><strong>{product.name}</strong><small>{product.sku}</small></td>
                      <td>{new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 3 }).format(product.quantity)} {product.unit}</td>
                      <td>{product.transactions.size}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overview-empty overview-empty--compact">
              <strong>{cashierName ? "No sales attributed to this cashier" : "Assign a cashier to this register"}</strong>
              <p>{cashierName ? "Completed sales on this register will add product quantities here." : "Set the register's cashier in Store settings before recording sales."}</p>
            </div>
          )}
        </section>
      </div>

      <section className="operator-quick-actions" aria-label="Operator shortcuts">
        <button className="product-primary-action" type="button" onClick={() => onNavigate("pos")}>
          <Icon name="checkout" size={17} />
          Open point of sale
        </button>
        <button className="product-secondary-action" type="button" onClick={() => onNavigate("sales")}>
          <Icon name="sales" size={17} />
          View sales
        </button>
        <button className="product-secondary-action" type="button" onClick={() => onNavigate("inventory")}>
          <Icon name="inventory" size={17} />
          View inventory
        </button>
      </section>
    </div>
  );
}
