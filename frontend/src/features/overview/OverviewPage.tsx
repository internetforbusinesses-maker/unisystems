import { Icon } from "../../components/Icon";
import type { InventoryMovement } from "../inventory/InventoryPage";
import type { Product } from "../pos/products";
import { tenderMethodLabels, type SaleRecord, type TenderMethod } from "../sales/types";
import { formatMoney } from "../../utils/money";
import { getPurchaseOrderStatus, type PurchaseOrder } from "../inventory/purchaseOrderTypes";
import { getDiscountAllocations } from "../reports/reportUtils";
import type { ReturnRecord } from "../returns/types";

type OverviewWorkspace = "pos" | "products" | "inventory" | "sales" | "returns" | "reports" | "settings";

type OverviewPageProps = {
  products: Product[];
  sales: SaleRecord[];
  returns: ReturnRecord[];
  movements: InventoryMovement[];
  purchaseOrders: PurchaseOrder[];
  onNavigate: (workspace: OverviewWorkspace) => void;
  onOpenPurchaseOrders: () => void;
};

function formatQuantity(quantity: number) {
  return new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 3 }).format(quantity);
}

function formatActivityTime(value: string) {
  return new Date(value).toLocaleString("en-ZA", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function OverviewPage({
  products,
  sales,
  returns,
  movements,
  purchaseOrders,
  onNavigate,
  onOpenPurchaseOrders,
}: OverviewPageProps) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const weeklyDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + index);
    const nextDay = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    const daySales = sales.filter((sale) => {
      const completedAt = new Date(sale.completedAt).getTime();
      return completedAt >= date.getTime() && completedAt < nextDay.getTime();
    });
    const dayReturnCents = returns
      .filter((record) => {
        const returnedAt = new Date(record.createdAt).getTime();
        return returnedAt >= date.getTime() && returnedAt < nextDay.getTime();
      })
      .reduce((sum, record) => sum + record.valueCents, 0);
    return {
      date,
      key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`,
      count: daySales.length,
      totalCents: daySales.reduce((sum, sale) => sum + sale.totalCents, 0),
      returnCents: dayReturnCents,
    };
  });
  const weeklySales = weeklyDays.reduce((sum, day) => sum + day.totalCents - day.returnCents, 0);
  const weeklyReturnsCents = weeklyDays.reduce((sum, day) => sum + day.returnCents, 0);
  const weeklyTransactions = weeklyDays.reduce((sum, day) => sum + day.count, 0);
  const maxDailySalesCents = Math.max(...weeklyDays.map((day) => Math.max(0, day.totalCents - day.returnCents)), 0);
  const todaySales = sales.filter((sale) => {
    const completedAt = new Date(sale.completedAt).getTime();
    return completedAt >= startOfToday && completedAt < startOfTomorrow;
  });
  const todayGrossCents = todaySales.reduce((sum, sale) => sum + sale.totalCents, 0);
  const todayReturns = returns.filter((record) => {
    const returnedAt = new Date(record.createdAt).getTime();
    return returnedAt >= startOfToday && returnedAt < startOfTomorrow;
  });
  const todayReturnCents = todayReturns.reduce((sum, record) => sum + record.valueCents, 0);
  const todayTotalCents = todayGrossCents - todayReturnCents;
  const discountTotalCents = todaySales.reduce((sum, sale) => sum + sale.discountCents, 0);
  const tenderTotals = new Map<TenderMethod, { amountCents: number; count: number }>();
  for (const sale of todaySales) {
    for (const tender of sale.tenders) {
      const current = tenderTotals.get(tender.method) ?? { amountCents: 0, count: 0 };
      current.amountCents += tender.amountCents;
      current.count += 1;
      tenderTotals.set(tender.method, current);
    }
  }
  const tenderBreakdown = [...tenderTotals.entries()]
    .map(([method, total]) => ({ method, ...total }))
    .sort((first, second) => second.amountCents - first.amountCents);

  const todayMovements = movements.filter((movement) => {
    const createdAt = new Date(movement.createdAt).getTime();
    return createdAt >= startOfToday && createdAt < startOfTomorrow;
  });
  const receivingMovements = todayMovements.filter((movement) => movement.kind === "receipt");
  const receivedProductCount = new Set(receivingMovements.map((movement) => movement.productId)).size;
  const purchaseOrdersToday = purchaseOrders.filter((order) => {
    const createdAt = new Date(order.createdAt).getTime();
    return createdAt >= startOfToday && createdAt < startOfTomorrow;
  });
  const orderedProductIdsToday = new Set(
    purchaseOrdersToday.flatMap((purchaseOrder) => purchaseOrder.lines.map((line) => line.productId)),
  );
  const orderedLineCountToday = purchaseOrdersToday.reduce((sum, purchaseOrder) => sum + purchaseOrder.lines.length, 0);
  const openPurchaseOrderCount = purchaseOrders.filter(
    (purchaseOrder) => getPurchaseOrderStatus(purchaseOrder) !== "Received",
  ).length;
  const stockTotalsByUnit = new Map<string, {
    sold: number;
    ordered: number;
    received: number;
    returned: number;
    quarantined: number;
    supplierReturn: number;
    writeoff: number;
    waste: number;
    adjustment: number;
  }>();
  for (const movement of todayMovements) {
    const totals = stockTotalsByUnit.get(movement.stockUnit) ?? {
      sold: 0,
      ordered: 0,
      received: 0,
      returned: 0,
      quarantined: 0,
      supplierReturn: 0,
      writeoff: 0,
      waste: 0,
      adjustment: 0,
    };
    if (movement.kind === "sale") totals.sold += movement.quantity;
    if (movement.kind === "receipt") totals.received += movement.quantity;
    if (movement.kind === "return") totals.returned += movement.quantity;
    if (movement.kind === "quarantine") totals.quarantined += movement.quantity;
    if (movement.kind === "supplier-return") totals.supplierReturn += movement.quantity;
    if (movement.kind === "writeoff") totals.writeoff += movement.quantity;
    if (movement.kind === "waste") totals.waste += movement.quantity;
    if (movement.kind === "count") totals.adjustment += movement.newStock - movement.previousStock;
    stockTotalsByUnit.set(movement.stockUnit, totals);
  }
  for (const purchaseOrder of purchaseOrdersToday) {
    for (const line of purchaseOrder.lines) {
      const totals = stockTotalsByUnit.get(line.stockUnit) ?? {
        sold: 0,
        ordered: 0,
        received: 0,
        returned: 0,
        quarantined: 0,
        supplierReturn: 0,
        writeoff: 0,
        waste: 0,
        adjustment: 0,
      };
      totals.ordered += line.orderedQuantity;
      stockTotalsByUnit.set(line.stockUnit, totals);
    }
  }

  const activeProducts = products.filter((product) => product.active !== false);
  const lowStockProducts = activeProducts.filter(
    (product) =>
      product.stock > 0 &&
      product.reorderLevel !== undefined &&
      product.stock <= product.reorderLevel,
  );
  const outOfStockProducts = activeProducts.filter((product) => product.stock <= 0);
  const stockAttention = [...outOfStockProducts, ...lowStockProducts]
    .sort((first, second) =>
      Number(second.stock > 0) - Number(first.stock > 0) ||
      first.name.localeCompare(second.name),
    );

  const productSales = new Map<string, {
    productId: string;
    name: string;
    quantity: number;
    unit: string;
    totalCents: number;
  }>();
  for (const sale of todaySales) {
    const discountAllocations = getDiscountAllocations(sale);
    sale.items.forEach((item, index) => {
      const current = productSales.get(item.productId) ?? {
        productId: item.productId,
        name: item.name,
        quantity: 0,
        unit: item.unit,
        totalCents: 0,
      };
      current.quantity += item.quantity;
      current.totalCents += Math.max(0, item.lineTotalCents - discountAllocations[index]);
      productSales.set(item.productId, current);
    });
  }
  for (const record of todayReturns) {
    for (const line of record.lines) {
      const current = productSales.get(line.productId) ?? {
        productId: line.productId,
        name: line.productName,
        quantity: 0,
        unit: line.unit,
        totalCents: 0,
      };
      current.quantity -= line.quantity;
      current.totalCents -= line.valueCents;
      productSales.set(line.productId, current);
    }
  }
  const topProducts = [...productSales.values()]
    .sort((first, second) => second.totalCents - first.totalCents)
    .slice(0, 5);
  const productsSoldThisWeek = new Set(
    weeklyDays.flatMap((day) => {
      const dayStart = new Date(day.date.getFullYear(), day.date.getMonth(), day.date.getDate()).getTime();
      const nextDay = new Date(day.date.getFullYear(), day.date.getMonth(), day.date.getDate() + 1).getTime();
      return sales
        .filter((sale) => {
          const completedAt = new Date(sale.completedAt).getTime();
          return completedAt >= dayStart && completedAt < nextDay;
        })
        .flatMap((sale) => sale.items.map((item) => item.productId));
    }),
  );
  const productsWithoutSales = activeProducts
    .filter((product) => !productsSoldThisWeek.has(product.id))
    .sort((first, second) => first.name.localeCompare(second.name))
    .slice(0, 5);

  const recentActivity = [
    ...returns.map((record) => ({
      id: record.id,
      occurredAt: record.createdAt,
      title: "Customer return recorded",
      description: `${record.returnNumber} · ${record.originalReceiptNumber}`,
      amountCents: -record.valueCents,
      kind: "return" as const,
    })),
    ...sales.map((sale) => ({
      id: sale.id,
      occurredAt: sale.completedAt,
      title: "Sale completed",
      description: `${sale.receiptNumber} · ${sale.items.length} ${sale.items.length === 1 ? "line" : "lines"}`,
      amountCents: sale.totalCents,
      kind: "sale" as const,
    })),
    ...movements
      .filter((movement) => movement.kind !== "sale")
      .map((movement) => ({
        id: movement.id,
        occurredAt: movement.createdAt,
        title: movement.kind === "receipt"
          ? "Stock received"
          : movement.kind === "return"
            ? "Returned stock restocked"
            : movement.kind === "quarantine"
              ? "Returned stock quarantined"
              : movement.kind === "supplier-return"
                ? "Return sent to supplier"
                : movement.kind === "writeoff"
                  ? "Returned stock written off"
            : movement.kind === "count"
            ? "Stock count recorded"
            : "Waste recorded",
        description: `${movement.productName} · ${movement.reason}`,
        amountCents: undefined,
        kind: movement.kind,
      })),
  ]
    .sort((first, second) => new Date(second.occurredAt).getTime() - new Date(first.occurredAt).getTime())
    .slice(0, 6);

  return (
    <div className="products-page overview-page">
      <div className="page-heading products-page__heading overview-page__heading">
        <div>
          <div className="section-eyebrow">STORE OPERATIONS</div>
          <h1>Overview</h1>
          <p>Your sales, stock alerts, and recent store activity in one place.</p>
        </div>
        <div className="overview-heading-actions">
          <button type="button" className="overview-settings-link" onClick={() => onNavigate("settings")}>
            <Icon name="settings" size={16} />
            Store settings
          </button>
          <div className="overview-date">
            <Icon name="clock" size={17} />
            <span>{now.toLocaleDateString("en-ZA", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}</span>
          </div>
        </div>
      </div>

      <div className="overview-preview-note" role="note">
        <Icon name="info" size={18} />
        <p><strong>Preview workspace.</strong> Figures use this browser session and reset on refresh. There is no live payment processing, tax calculation, or cloud persistence.</p>
        <span className="currency-tag">ZAR · SAMPLE</span>
      </div>

      <section className="overview-quick-actions" aria-label="Quick actions">
        <div>
          <span className="section-eyebrow">QUICK ACTIONS</span>
          <strong>What would you like to do?</strong>
        </div>
        <div className="overview-quick-actions__buttons">
          <button className="product-primary-action" type="button" onClick={() => onNavigate("pos")}>
            <Icon name="checkout" size={18} />
            Start a sale
          </button>
          <button className="product-secondary-action" type="button" onClick={() => onNavigate("products")}>
            <Icon name="products" size={18} />
            Manage products
          </button>
          <button className="product-secondary-action" type="button" onClick={() => onNavigate("inventory")}>
            <Icon name="inventory" size={18} />
            Update stock
          </button>
          <button className="product-secondary-action" type="button" onClick={() => onNavigate("reports")}>
            <Icon name="reports" size={18} />
            View reports
          </button>
          <button className="product-secondary-action" type="button" onClick={() => onNavigate("returns")}>
            <Icon name="returns" size={18} />
            Record a return
          </button>
        </div>
      </section>

      <section className="product-metrics overview-metrics" aria-label="Today's store summary">
        <article className="product-metric">
          <span>Sales before returns</span>
          <strong>{formatMoney(todayGrossCents)}</strong>
          <small>{todaySales.length} transactions · after discounts</small>
        </article>
        <article className="product-metric">
          <span>Returns recorded</span>
          <strong>{formatMoney(todayReturnCents)}</strong>
          <small>{todayReturns.length} returns · not settled in preview</small>
        </article>
        <article className="product-metric">
          <span>Net sales today</span>
          <strong>{formatMoney(todayTotalCents)}</strong>
          <small>Sales less return value · before tax</small>
        </article>
        <article className="product-metric product-metric--attention">
          <span>Stock needs attention</span>
          <strong>{stockAttention.length}</strong>
          <small>{outOfStockProducts.length} out · {lowStockProducts.length} low</small>
        </article>
      </section>

      <div className="overview-panels">
        <section className="overview-panel" aria-labelledby="overview-weekly-title">
          <div className="overview-panel__heading">
            <div>
              <h2 id="overview-weekly-title">Daily sales record</h2>
              <p>Last 7 days in this browser session.</p>
            </div>
            <div className="overview-panel__summary">
              <strong>{formatMoney(weeklySales)}</strong>
              <small>{weeklyTransactions} sales · {formatMoney(weeklyReturnsCents)} returned</small>
            </div>
          </div>
          <ol className="overview-weekly-list" aria-label="Sales totals for the last seven days">
            {weeklyDays.map((day) => {
              const netSalesCents = day.totalCents - day.returnCents;
              const percentage = maxDailySalesCents > 0
                ? (Math.max(0, netSalesCents) / maxDailySalesCents) * 100
                : 0;
              return (
                <li key={day.key}>
                  <time dateTime={day.key}>{day.date.toLocaleDateString("en-ZA", { weekday: "short", day: "2-digit" })}</time>
                  <span className="overview-weekly-list__track" aria-hidden="true">
                    <span style={{ width: `${percentage}%` }} />
                  </span>
                  <small>{day.count} {day.count === 1 ? "sale" : "sales"}</small>
                  <strong>{formatMoney(netSalesCents)}</strong>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="overview-panel" aria-labelledby="overview-tender-title">
          <div className="overview-panel__heading">
            <div>
              <h2 id="overview-tender-title">How sales were paid</h2>
              <p>Today's tender breakdown; payment methods are simulated in this preview.</p>
            </div>
          </div>
          {tenderBreakdown.length > 0 ? (
            <>
              <ul className="overview-tender-list">
                {tenderBreakdown.map((tender) => {
                  const percentage = todayGrossCents > 0
                    ? Math.round((tender.amountCents / todayGrossCents) * 100)
                    : 0;
                  return (
                    <li key={tender.method}>
                      <span className="overview-tender-list__label">
                        <strong>{tenderMethodLabels[tender.method]}</strong>
                        <small>{tender.count} tender {tender.count === 1 ? "entry" : "entries"} · {percentage}%</small>
                      </span>
                      <strong>{formatMoney(tender.amountCents)}</strong>
                    </li>
                  );
                })}
              </ul>
              <div className="overview-discount-total">
                <span>Return value recorded</span>
                <strong>−{formatMoney(todayReturnCents)}</strong>
              </div>
              <div className="overview-discount-total">
                <span>Discounts applied</span>
                <strong>−{formatMoney(discountTotalCents)}</strong>
              </div>
              <p className="overview-profit-note">Sales are revenue after discounts, not profit. Product costs and VAT are not configured.</p>
            </>
          ) : (
            <div className="overview-empty overview-empty--compact">
              <span className="overview-empty__icon"><Icon name="bag" size={20} /></span>
              <strong>No payments recorded today</strong>
              <p>Completed sales and their tender types will appear here.</p>
            </div>
          )}
        </section>

        <section className="overview-panel" aria-labelledby="overview-top-products">
          <div className="overview-panel__heading">
            <div>
              <h2 id="overview-top-products">Top net products today</h2>
              <p>Ranked by item sales value after discounts and returns, for this session.</p>
            </div>
            <button type="button" className="overview-text-action" onClick={() => onNavigate("sales")}>
              View sales
            </button>
          </div>
          {topProducts.length > 0 ? (
            <ol className="overview-top-products">
              {topProducts.map((item, index) => (
                <li key={item.productId}>
                  <span className="overview-rank">{String(index + 1).padStart(2, "0")}</span>
                  <span className="overview-top-products__name">
                    <strong>{item.name}</strong>
                    <small>{formatQuantity(item.quantity)} {item.unit} net quantity</small>
                  </span>
                  <strong className="overview-top-products__total">{formatMoney(item.totalCents)}</strong>
                </li>
              ))}
            </ol>
          ) : (
            <div className="overview-empty">
              <span className="overview-empty__icon"><Icon name="sales" size={20} /></span>
              <strong>No sales recorded today</strong>
              <p>Completed preview sales will appear here.</p>
              <button type="button" className="overview-text-action" onClick={() => onNavigate("pos")}>
                Start a sale
              </button>
            </div>
          )}
        </section>

        <section className="overview-panel" aria-labelledby="overview-slow-products-title">
          <div className="overview-panel__heading">
            <div>
              <h2 id="overview-slow-products-title">Products with no recorded sales</h2>
              <p>Active products with no sale in the preview's last-7-day window.</p>
            </div>
            <button type="button" className="overview-text-action" onClick={() => onNavigate("products")}>
              View products
            </button>
          </div>
          {weeklyTransactions === 0 ? (
            <div className="overview-empty overview-empty--compact">
              <span className="overview-empty__icon"><Icon name="products" size={20} /></span>
              <strong>Not enough sales data yet</strong>
              <p>Sales history resets on refresh, so slow movers cannot be identified across sessions.</p>
            </div>
          ) : productsWithoutSales.length > 0 ? (
            <ul className="overview-slow-list">
              {productsWithoutSales.map((product) => (
                <li key={product.id}>
                  <span>
                    <strong>{product.name}</strong>
                    <small>No sale recorded in this preview week</small>
                  </span>
                  <span className="overview-slow-list__stock">
                    {formatQuantity(product.stock)} {product.stockUnit} on hand
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="overview-empty overview-empty--compact">
              <span className="overview-empty__icon"><Icon name="check" size={20} /></span>
              <strong>Every active product has sold</strong>
              <p>All active products had at least one sale in this preview week.</p>
            </div>
          )}
        </section>

        <section className="overview-panel" aria-labelledby="overview-stock-title">
          <div className="overview-panel__heading">
            <div>
              <h2 id="overview-stock-title">Stock to watch</h2>
              <p>Items at or below their configured reorder point, plus out-of-stock items.</p>
            </div>
            <button type="button" className="overview-text-action" onClick={() => onNavigate("inventory")}>
              Open inventory
            </button>
          </div>
          {stockAttention.length > 0 ? (
            <ul className="overview-stock-list">
              {stockAttention.slice(0, 5).map((product) => {
                const outOfStock = product.stock <= 0;
                return (
                  <li key={product.id}>
                    <button type="button" onClick={() => onNavigate("inventory")}>
                      <span className={`overview-stock-status${outOfStock ? " overview-stock-status--out" : ""}`}>
                        {outOfStock ? "Out" : "Low"}
                      </span>
                      <span className="overview-stock-list__name">
                        <strong>{product.name}</strong>
                        <small>{product.reorderLevel === undefined
                          ? "Reorder point not set"
                          : `Reorder at ${formatQuantity(product.reorderLevel)} ${product.stockUnit}`}</small>
                      </span>
                      <span className="overview-stock-list__quantity">
                        <strong>{formatQuantity(product.stock)}</strong>
                        <small>{product.stockUnit} on hand</small>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="overview-empty overview-empty--compact">
              <span className="overview-empty__icon"><Icon name="check" size={20} /></span>
              <strong>No stock alerts</strong>
              <p>Products with configured reorder levels are currently above threshold.</p>
            </div>
          )}
        </section>

        <section className="overview-panel" aria-labelledby="overview-stock-flow-title">
          <div className="overview-panel__heading">
            <div>
              <h2 id="overview-stock-flow-title">Stock movement today</h2>
              <p>{todayMovements.length} movement records · ordered and moved quantities are grouped by stock unit.</p>
            </div>
            <button type="button" className="overview-text-action" onClick={() => onNavigate("inventory")}>
              Open inventory
            </button>
          </div>
          <div className="overview-receiving-summary">
            <div>
              <span>Orders placed today</span>
              <strong>{purchaseOrdersToday.length}</strong>
            </div>
            <div>
              <span>Products ordered</span>
              <strong>{orderedProductIdsToday.size}</strong>
              <small>{orderedLineCountToday} order lines</small>
            </div>
            <div>
              <span>Receiving lines</span>
              <strong>{receivingMovements.length}</strong>
            </div>
            <div>
              <span>Products received</span>
              <strong>{receivedProductCount}</strong>
            </div>
          </div>
          {stockTotalsByUnit.size > 0 ? (
            <ul className="overview-stock-flow-list">
              {[...stockTotalsByUnit.entries()].sort(([first], [second]) => first.localeCompare(second)).map(([unit, totals]) => (
                <li key={unit}>
                  <strong>{unit}</strong>
                  <span>
                    Sold {formatQuantity(totals.sold)} · Ordered {formatQuantity(totals.ordered)} ·
                    Received {formatQuantity(totals.received)} · Restocked {formatQuantity(totals.returned)} ·
                    Quarantined {formatQuantity(totals.quarantined)} · Supplier return {formatQuantity(totals.supplierReturn)} ·
                    Written off {formatQuantity(totals.writeoff)} ·
                    Waste {formatQuantity(totals.waste)} · Count adjustment{" "}
                    {totals.adjustment > 0 ? "+" : ""}{formatQuantity(totals.adjustment)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="overview-empty overview-empty--compact">
              <span className="overview-empty__icon"><Icon name="inventory" size={20} /></span>
              <strong>No stock movement recorded today</strong>
              <p>Sales, receiving, waste, and counts will be summarized here.</p>
            </div>
          )}
          <div className="overview-order-link">
            <span>{openPurchaseOrderCount} open supplier {openPurchaseOrderCount === 1 ? "order" : "orders"}</span>
            <button type="button" className="overview-text-action" onClick={onOpenPurchaseOrders}>
              Manage purchase orders
            </button>
          </div>
        </section>

        <section className="overview-panel overview-panel--activity" aria-labelledby="overview-activity-title">
          <div className="overview-panel__heading">
            <div>
              <h2 id="overview-activity-title">Recent activity</h2>
              <p>Sales and stock actions recorded in this browser session.</p>
            </div>
            <button type="button" className="overview-text-action" onClick={() => onNavigate("sales")}>
              Sales history
            </button>
          </div>
          {recentActivity.length > 0 ? (
            <ol className="overview-activity-list">
              {recentActivity.map((activity) => (
                <li key={`${activity.kind}-${activity.id}`}>
                  <span className={`overview-activity-icon overview-activity-icon--${activity.kind}`}>
                    <Icon name={activity.kind === "sale" ? "sales" : activity.kind === "return" ? "returns" : "inventory"} size={17} />
                  </span>
                  <span className="overview-activity-list__copy">
                    <strong>{activity.title}</strong>
                    <small>{activity.description}</small>
                  </span>
                  {activity.amountCents !== undefined && (
                    <strong className="overview-activity-list__amount">{formatMoney(activity.amountCents)}</strong>
                  )}
                  <time dateTime={activity.occurredAt}>{formatActivityTime(activity.occurredAt)}</time>
                </li>
              ))}
            </ol>
          ) : (
            <div className="overview-empty overview-empty--compact">
              <span className="overview-empty__icon"><Icon name="clock" size={20} /></span>
              <strong>No activity yet</strong>
              <p>Sales, receiving, counts, and waste entries will appear here.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
