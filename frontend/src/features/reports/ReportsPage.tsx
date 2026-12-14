import { useMemo, useState } from "react";
import { Icon } from "../../components/Icon";
import type { InventoryMovement } from "../inventory/InventoryPage";
import type { PurchaseOrder } from "../inventory/purchaseOrderTypes";
import { getPurchaseOrderStatus } from "../inventory/purchaseOrderTypes";
import type { Product } from "../pos/products";
import { tenderMethodLabels, type SaleRecord, type TenderMethod } from "../sales/types";
import { formatMoney } from "../../utils/money";
import { downloadCsv, getDiscountAllocations } from "./reportUtils";

type ReportsPageProps = {
  products: Product[];
  sales: SaleRecord[];
  movements: InventoryMovement[];
  purchaseOrders: PurchaseOrder[];
};

type ReportRange = "today" | "seven-days" | "thirty-days" | "all";

function formatQuantity(quantity: number) {
  return new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 3 }).format(quantity);
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function toCurrencyDecimal(cents: number) {
  return (cents / 100).toFixed(2);
}

export function ReportsPage({ products, sales, movements, purchaseOrders }: ReportsPageProps) {
  const [range, setRange] = useState<ReportRange>("seven-days");
  const now = new Date();
  const daysInRange = range === "today" ? 1 : range === "seven-days" ? 7 : range === "thirty-days" ? 30 : undefined;
  const rangeStart = daysInRange === undefined
    ? undefined
    : new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysInRange + 1).getTime();
  const inRange = (value: string) => {
    const time = new Date(value).getTime();
    return time <= now.getTime() && (rangeStart === undefined || time >= rangeStart);
  };
  const reportSales = sales.filter((sale) => inRange(sale.completedAt));
  const reportMovements = movements.filter((movement) => inRange(movement.createdAt));
  const reportOrders = purchaseOrders.filter((purchaseOrder) => inRange(purchaseOrder.createdAt));
  const salesTotalCents = reportSales.reduce((sum, sale) => sum + sale.totalCents, 0);
  const discountTotalCents = reportSales.reduce((sum, sale) => sum + sale.discountCents, 0);
  const averageSaleCents = reportSales.length > 0 ? Math.round(salesTotalCents / reportSales.length) : 0;

  const dailyTrend = useMemo(() => {
    const byDate = new Map<string, { date: Date; totalCents: number; count: number }>();
    for (const sale of reportSales) {
      const date = new Date(sale.completedAt);
      const key = dateKey(date);
      const bucket = byDate.get(key) ?? {
        date: new Date(date.getFullYear(), date.getMonth(), date.getDate()),
        totalCents: 0,
        count: 0,
      };
      bucket.totalCents += sale.totalCents;
      bucket.count += 1;
      byDate.set(key, bucket);
    }

    if (daysInRange !== undefined) {
      for (let offset = daysInRange - 1; offset >= 0; offset -= 1) {
        const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
        const key = dateKey(date);
        if (!byDate.has(key)) byDate.set(key, { date, totalCents: 0, count: 0 });
      }
    }
    return [...byDate.entries()]
      .sort(([first], [second]) => first.localeCompare(second))
      .map(([key, bucket]) => ({ key, ...bucket }));
  }, [daysInRange, now.getDate(), now.getFullYear(), now.getMonth(), reportSales]);
  const maxDailySalesCents = Math.max(...dailyTrend.map((day) => day.totalCents), 0);

  const tenderTotals = new Map<TenderMethod, { amountCents: number; entries: number }>();
  for (const sale of reportSales) {
    for (const tender of sale.tenders) {
      const current = tenderTotals.get(tender.method) ?? { amountCents: 0, entries: 0 };
      current.amountCents += tender.amountCents;
      current.entries += 1;
      tenderTotals.set(tender.method, current);
    }
  }
  const tenderRows = [...tenderTotals.entries()]
    .map(([method, total]) => ({ method, ...total }))
    .sort((first, second) => second.amountCents - first.amountCents);

  const productPerformance = new Map<string, {
    productId: string;
    name: string;
    sku: string;
    unit: string;
    quantity: number;
    salesLines: number;
    salesIds: Set<string>;
    netSalesCents: number;
  }>();
  for (const sale of reportSales) {
    const discountAllocations = getDiscountAllocations(sale);
    sale.items.forEach((item, index) => {
      const performance = productPerformance.get(item.productId) ?? {
        productId: item.productId,
        name: item.name,
        sku: item.sku,
        unit: item.unit,
        quantity: 0,
        salesLines: 0,
        salesIds: new Set<string>(),
        netSalesCents: 0,
      };
      performance.quantity += item.quantity;
      performance.salesLines += 1;
      performance.salesIds.add(sale.id);
      performance.netSalesCents += Math.max(0, item.lineTotalCents - discountAllocations[index]);
      productPerformance.set(item.productId, performance);
    });
  }
  const productRows = [...productPerformance.values()]
    .map((product) => ({ ...product, transactions: product.salesIds.size }))
    .sort((first, second) => second.netSalesCents - first.netSalesCents);
  const productsWithoutSales = products
    .filter((product) => product.active !== false && !productPerformance.has(product.id))
    .sort((first, second) => first.name.localeCompare(second.name))
    .slice(0, 10);

  const cashierPerformance = new Map<string, {
    cashierName: string;
    registerName: string;
    sales: number;
    netSalesCents: number;
  }>();
  const cashierProductPerformance = new Map<string, {
    cashierName: string;
    registerName: string;
    productId: string;
    productName: string;
    sku: string;
    unit: string;
    quantity: number;
    netSalesCents: number;
    saleIds: Set<string>;
  }>();
  for (const sale of reportSales) {
    const cashierName = sale.merchant.cashierName?.trim() || "Unassigned cashier";
    const registerName = sale.merchant.registerName || "Unassigned register";
    const cashierKey = `${cashierName}\u0000${registerName}`;
    const cashierTotals = cashierPerformance.get(cashierKey) ?? {
      cashierName,
      registerName,
      sales: 0,
      netSalesCents: 0,
    };
    cashierTotals.sales += 1;
    cashierTotals.netSalesCents += sale.totalCents;
    cashierPerformance.set(cashierKey, cashierTotals);

    const discountAllocations = getDiscountAllocations(sale);
    sale.items.forEach((item, index) => {
      const productKey = `${cashierKey}\u0000${item.productId}`;
      const productTotals = cashierProductPerformance.get(productKey) ?? {
        cashierName,
        registerName,
        productId: item.productId,
        productName: item.name,
        sku: item.sku,
        unit: item.unit,
        quantity: 0,
        netSalesCents: 0,
        saleIds: new Set<string>(),
      };
      productTotals.quantity += item.quantity;
      productTotals.netSalesCents += Math.max(0, item.lineTotalCents - discountAllocations[index]);
      productTotals.saleIds.add(sale.id);
      cashierProductPerformance.set(productKey, productTotals);
    });
  }
  const cashierRows = [...cashierPerformance.values()]
    .sort((first, second) =>
      first.cashierName.localeCompare(second.cashierName) ||
      first.registerName.localeCompare(second.registerName),
    );
  const cashierProductRows = [...cashierProductPerformance.values()]
    .map((product) => ({ ...product, transactions: product.saleIds.size }))
    .sort((first, second) =>
      first.cashierName.localeCompare(second.cashierName) ||
      first.registerName.localeCompare(second.registerName) ||
      second.netSalesCents - first.netSalesCents,
    );

  const movementTotals = new Map<string, {
    productId: string;
    productName: string;
    sku: string;
    stockUnit: string;
    sold: number;
    ordered: number;
    received: number;
    returned: number;
    waste: number;
    adjustment: number;
    events: number;
  }>();
  for (const movement of reportMovements) {
    const movementKey = `${movement.productId}\u0000${movement.stockUnit}`;
    const totals = movementTotals.get(movementKey) ?? {
      productId: movement.productId,
      productName: movement.productName,
      sku: movement.sku,
      stockUnit: movement.stockUnit,
      sold: 0,
      ordered: 0,
      received: 0,
      returned: 0,
      waste: 0,
      adjustment: 0,
      events: 0,
    };
    if (movement.kind === "sale") totals.sold += movement.quantity;
    if (movement.kind === "receipt") totals.received += movement.quantity;
    if (movement.kind === "return") totals.returned += movement.quantity;
    if (movement.kind === "waste") totals.waste += movement.quantity;
    if (movement.kind === "count") totals.adjustment += movement.newStock - movement.previousStock;
    totals.events += 1;
    movementTotals.set(movementKey, totals);
  }
  for (const purchaseOrder of reportOrders) {
    for (const line of purchaseOrder.lines) {
      const movementKey = `${line.productId}\u0000${line.stockUnit}`;
      const totals = movementTotals.get(movementKey) ?? {
        productId: line.productId,
        productName: line.productName,
        sku: line.sku,
        stockUnit: line.stockUnit,
        sold: 0,
        ordered: 0,
        received: 0,
        returned: 0,
        waste: 0,
        adjustment: 0,
        events: 0,
      };
      totals.ordered += line.orderedQuantity;
      movementTotals.set(movementKey, totals);
    }
  }

  const receivedLines = reportMovements.filter((movement) => movement.kind === "receipt");
  const receivedProducts = new Set(receivedLines.map((movement) => movement.productId)).size;
  const openOrders = reportOrders.filter((purchaseOrder) => getPurchaseOrderStatus(purchaseOrder) !== "Received");

  function exportSales() {
    downloadCsv("unisystems-sales-report.csv", [
      ["Receipt", "Completed at", "Cashier", "Register", "Line count", "Subtotal ZAR", "Discount ZAR", "Tax ZAR", "Total ZAR", "Tender breakdown"],
      ...reportSales.map((sale) => [
        sale.receiptNumber,
        sale.completedAt,
        sale.merchant.cashierName || "Unassigned cashier",
        sale.merchant.registerName || "Unassigned register",
        sale.items.length,
        toCurrencyDecimal(sale.subtotalCents),
        toCurrencyDecimal(sale.discountCents),
        toCurrencyDecimal(sale.taxCents),
        toCurrencyDecimal(sale.totalCents),
        sale.tenders.map((tender) => `${tenderMethodLabels[tender.method]} ${formatMoney(tender.amountCents)}`).join("; "),
      ]),
    ]);
  }

  function exportCashierPerformance() {
    downloadCsv("unisystems-cashier-performance.csv", [
      ["Cashier", "Register", "Product", "SKU", "Quantity sold", "Unit", "Transactions", "Net item sales ZAR"],
      ...cashierProductRows.map((row) => [
        row.cashierName,
        row.registerName,
        row.productName,
        row.sku,
        row.quantity,
        row.unit,
        row.transactions,
        toCurrencyDecimal(row.netSalesCents),
      ]),
    ]);
  }

  function exportInventory() {
    downloadCsv("unisystems-stock-movements.csv", [
      ["Date", "Product", "SKU", "Movement", "Quantity", "Unit", "Reason", "Previous stock", "New stock"],
      ...reportMovements.map((movement) => [
        movement.createdAt,
        movement.productName,
        movement.sku,
        movement.kind,
        movement.quantity,
        movement.stockUnit,
        movement.reason,
        movement.previousStock,
        movement.newStock,
      ]),
    ]);
  }

  function exportOrders() {
    downloadCsv("unisystems-purchase-orders.csv", [
      ["Order number", "Supplier", "Created at", "Status", "Product", "SKU", "Unit", "Ordered", "Received", "Outstanding", "Unit cost ZAR"],
      ...reportOrders.flatMap((purchaseOrder) => purchaseOrder.lines.map((line) => [
        purchaseOrder.orderNumber,
        purchaseOrder.supplierName,
        purchaseOrder.createdAt,
        getPurchaseOrderStatus(purchaseOrder),
        line.productName,
        line.sku,
        line.stockUnit,
        line.orderedQuantity,
        line.receivedQuantity,
        Math.max(0, line.orderedQuantity - line.receivedQuantity),
        line.unitCostCents === undefined ? "" : toCurrencyDecimal(line.unitCostCents),
      ])),
    ]);
  }

  const rangeLabel = range === "today"
    ? "Today"
    : range === "seven-days"
      ? "Last 7 days"
      : range === "thirty-days"
        ? "Last 30 days"
        : "All session history";

  return (
    <div className="products-page reports-page">
      <div className="page-heading products-page__heading reports-page__heading">
        <div>
          <div className="section-eyebrow">BUSINESS PERFORMANCE</div>
          <h1>Reports</h1>
          <p>Understand store performance, cashier sales, product demand, stock flow, and supplier orders.</p>
        </div>
        <label className="reports-range">
          <span>Reporting period</span>
          <select value={range} onChange={(event) => setRange(event.target.value as ReportRange)}>
            <option value="today">Today</option>
            <option value="seven-days">Last 7 days</option>
            <option value="thirty-days">Last 30 days</option>
            <option value="all">All session history</option>
          </select>
        </label>
      </div>

      <div className="reports-preview-note" role="note">
        <Icon name="info" size={18} />
        <p><strong>Preview report · {rangeLabel}.</strong> Data is held in this browser session and resets on refresh. Cashier attribution uses the cashier assigned to the register when each sale is completed; payment and tax figures are illustrative, and gross profit, refunds, and voids are unavailable because their source records are not implemented.</p>
      </div>

      <section className="reports-export-actions" aria-label="Export report data">
        <span>Export filtered records</span>
        <button className="product-secondary-action" type="button" onClick={exportSales} disabled={reportSales.length === 0}>
          <Icon name="sales" size={16} />
          Sales CSV
        </button>
        <button className="product-secondary-action" type="button" onClick={exportCashierPerformance} disabled={cashierProductRows.length === 0}>
          <Icon name="sales" size={16} />
          Cashier CSV
        </button>
        <button className="product-secondary-action" type="button" onClick={exportInventory} disabled={reportMovements.length === 0}>
          <Icon name="inventory" size={16} />
          Stock CSV
        </button>
        <button className="product-secondary-action" type="button" onClick={exportOrders} disabled={reportOrders.length === 0}>
          <Icon name="bag" size={16} />
          Orders CSV
        </button>
      </section>

      <section className="product-metrics reports-metrics" aria-label={`${rangeLabel} report summary`}>
        <article className="product-metric">
          <span>Net sales</span>
          <strong>{formatMoney(salesTotalCents)}</strong>
          <small>After discounts · tax not configured</small>
        </article>
        <article className="product-metric">
          <span>Sales recorded</span>
          <strong>{reportSales.length}</strong>
          <small>Completed preview transactions</small>
        </article>
        <article className="product-metric">
          <span>Average sale</span>
          <strong>{formatMoney(averageSaleCents)}</strong>
          <small>Net sales ÷ transactions</small>
        </article>
        <article className="product-metric product-metric--attention">
          <span>Discounts applied</span>
          <strong>{formatMoney(discountTotalCents)}</strong>
          <small>Across the selected period</small>
        </article>
      </section>

      <div className="reports-grid">
        <section className="overview-panel reports-panel reports-panel--wide" aria-labelledby="reports-trend-title">
          <div className="overview-panel__heading">
            <div>
              <h2 id="reports-trend-title">Sales by day</h2>
              <p>{rangeLabel} · transaction count and net sales after discounts.</p>
            </div>
            <strong className="reports-panel__total">{formatMoney(salesTotalCents)}</strong>
          </div>
          {dailyTrend.length > 0 ? (
            <ol className="reports-trend-list">
              {dailyTrend.map((day) => (
                <li key={day.key}>
                  <time dateTime={day.key}>{day.date.toLocaleDateString("en-ZA", {
                    weekday: range === "thirty-days" ? undefined : "short",
                    day: "2-digit",
                    month: range === "today" ? undefined : "short",
                  })}</time>
                  <span className="reports-trend-list__track" aria-hidden="true">
                    <span style={{ width: `${maxDailySalesCents > 0 ? (day.totalCents / maxDailySalesCents) * 100 : 0}%` }} />
                  </span>
                  <small>{day.count} {day.count === 1 ? "sale" : "sales"}</small>
                  <strong>{formatMoney(day.totalCents)}</strong>
                </li>
              ))}
            </ol>
          ) : (
            <div className="overview-empty overview-empty--compact">
              <span className="overview-empty__icon"><Icon name="sales" size={20} /></span>
              <strong>No sales in this period</strong>
              <p>Completed sales will be included in this report.</p>
            </div>
          )}
        </section>

        <section className="overview-panel reports-panel" aria-labelledby="reports-tenders-title">
          <div className="overview-panel__heading">
            <div>
              <h2 id="reports-tenders-title">Sales by tender</h2>
              <p>Payment mix for {rangeLabel.toLowerCase()}.</p>
            </div>
          </div>
          {tenderRows.length > 0 ? (
            <ul className="overview-tender-list">
              {tenderRows.map((tender) => (
                <li key={tender.method}>
                  <span className="overview-tender-list__label">
                    <strong>{tenderMethodLabels[tender.method]}</strong>
                    <small>{tender.entries} tender {tender.entries === 1 ? "entry" : "entries"}</small>
                  </span>
                  <strong>{formatMoney(tender.amountCents)}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <div className="overview-empty overview-empty--compact">
              <strong>No tender records</strong>
              <p>Payment breakdown appears after a sale is completed.</p>
            </div>
          )}
          <p className="reports-caveat">This is recorded tender allocation; no provider settlement or bank reconciliation is connected.</p>
        </section>

        <section className="overview-panel reports-panel reports-panel--wide" aria-labelledby="reports-products-title">
          <div className="overview-panel__heading">
            <div>
              <h2 id="reports-products-title">Product performance</h2>
              <p>Net item sales after proportional discounts; cost and margin are not calculated.</p>
            </div>
          </div>
          {productRows.length > 0 ? (
            <div className="products-table-scroll">
              <table className="products-table reports-table">
                <thead>
                  <tr>
                    <th scope="col">Product</th>
                    <th scope="col">Quantity sold</th>
                    <th scope="col">Sales lines</th>
                    <th scope="col">Transactions</th>
                    <th scope="col">Net sales</th>
                  </tr>
                </thead>
                <tbody>
                  {productRows.map((product) => (
                    <tr key={product.productId}>
                      <td><strong>{product.name}</strong><small>{product.sku}</small></td>
                      <td>{formatQuantity(product.quantity)} {product.unit}</td>
                      <td>{product.salesLines}</td>
                      <td>{product.transactions}</td>
                      <td><strong>{formatMoney(product.netSalesCents)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overview-empty overview-empty--compact">
              <strong>No product sales in this period</strong>
              <p>Product performance is based on completed sale lines.</p>
            </div>
          )}
        </section>

        <section className="overview-panel reports-panel reports-panel--wide" aria-labelledby="reports-cashier-title">
          <div className="overview-panel__heading">
            <div>
              <h2 id="reports-cashier-title">Cashier performance</h2>
              <p>Completed sales attributed to the cashier and register saved on each transaction.</p>
            </div>
          </div>
          {cashierRows.length > 0 ? (
            <div className="products-table-scroll">
              <table className="products-table reports-table">
                <thead>
                  <tr>
                    <th scope="col">Cashier</th>
                    <th scope="col">Register</th>
                    <th scope="col">Sales</th>
                    <th scope="col">Net sales</th>
                  </tr>
                </thead>
                <tbody>
                  {cashierRows.map((cashier) => (
                    <tr key={`${cashier.cashierName}-${cashier.registerName}`}>
                      <td><strong>{cashier.cashierName}</strong></td>
                      <td>{cashier.registerName}</td>
                      <td>{cashier.sales}</td>
                      <td><strong>{formatMoney(cashier.netSalesCents)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overview-empty overview-empty--compact">
              <strong>No cashier sales in this period</strong>
              <p>Assign a cashier to the register in Settings; new sales will be attributed to that cashier.</p>
            </div>
          )}
        </section>

        <section className="overview-panel reports-panel reports-panel--wide" aria-labelledby="reports-cashier-products-title">
          <div className="overview-panel__heading">
            <div>
              <h2 id="reports-cashier-products-title">Products sold by cashier</h2>
              <p>Quantity and net item sales after allocated discounts, grouped by cashier, register, and product.</p>
            </div>
          </div>
          {cashierProductRows.length > 0 ? (
            <div className="products-table-scroll">
              <table className="products-table reports-table">
                <thead>
                  <tr>
                    <th scope="col">Cashier</th>
                    <th scope="col">Register</th>
                    <th scope="col">Product</th>
                    <th scope="col">Quantity sold</th>
                    <th scope="col">Transactions</th>
                    <th scope="col">Net item sales</th>
                  </tr>
                </thead>
                <tbody>
                  {cashierProductRows.map((product) => (
                    <tr key={`${product.cashierName}-${product.registerName}-${product.productId}`}>
                      <td>{product.cashierName}</td>
                      <td>{product.registerName}</td>
                      <td><strong>{product.productName}</strong><small>{product.sku}</small></td>
                      <td>{formatQuantity(product.quantity)} {product.unit}</td>
                      <td>{product.transactions}</td>
                      <td><strong>{formatMoney(product.netSalesCents)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overview-empty overview-empty--compact">
              <strong>No product sales to attribute</strong>
              <p>Product quantities and item revenue will be shown after a cashier completes a sale.</p>
            </div>
          )}
        </section>

        <section className="overview-panel reports-panel" aria-labelledby="reports-slow-title">
          <div className="overview-panel__heading">
            <div>
              <h2 id="reports-slow-title">No sales recorded</h2>
              <p>Active products with no sales in {rangeLabel.toLowerCase()}.</p>
            </div>
          </div>
          {reportSales.length === 0 ? (
            <div className="overview-empty overview-empty--compact">
              <strong>Not enough sales data</strong>
              <p>Run a sale in this preview to identify products with no recorded sales.</p>
            </div>
          ) : productsWithoutSales.length > 0 ? (
            <ul className="overview-slow-list">
              {productsWithoutSales.map((product) => (
                <li key={product.id}>
                  <span>
                    <strong>{product.name}</strong>
                    <small>{product.sku}</small>
                  </span>
                  <span className="overview-slow-list__stock">{formatQuantity(product.stock)} {product.stockUnit} on hand</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="overview-empty overview-empty--compact">
              <strong>Every active product has sold</strong>
              <p>All active products had at least one sale in this period.</p>
            </div>
          )}
        </section>

        <section className="overview-panel reports-panel reports-panel--wide" aria-labelledby="reports-stock-title">
          <div className="overview-panel__heading">
            <div>
              <h2 id="reports-stock-title">Stock movement by product and unit</h2>
              <p>{reportMovements.length} movement events · {receivedLines.length} receiving lines across {receivedProducts} products. Quantities are kept separate by product and stock unit.</p>
            </div>
          </div>
          {movementTotals.size > 0 ? (
            <div className="products-table-scroll">
              <table className="products-table reports-table">
                <thead>
                  <tr>
                    <th scope="col">Product</th>
                    <th scope="col">Stock unit</th>
                    <th scope="col">Sold</th>
                    <th scope="col">Ordered</th>
                    <th scope="col">Received</th>
                    <th scope="col">Returned</th>
                    <th scope="col">Waste</th>
                    <th scope="col">Count adjustment</th>
                    <th scope="col">Movement events</th>
                  </tr>
                </thead>
                <tbody>
                  {[...movementTotals.values()]
                    .sort((first, second) =>
                      first.productName.localeCompare(second.productName) ||
                      first.stockUnit.localeCompare(second.stockUnit),
                    )
                    .map((totals) => (
                    <tr key={`${totals.productId}-${totals.stockUnit}`}>
                      <td><strong>{totals.productName}</strong><small>{totals.sku}</small></td>
                      <td><strong>{totals.stockUnit}</strong></td>
                      <td>{formatQuantity(totals.sold)}</td>
                      <td>{formatQuantity(totals.ordered)}</td>
                      <td>{formatQuantity(totals.received)}</td>
                      <td>{formatQuantity(totals.returned)}</td>
                      <td>{formatQuantity(totals.waste)}</td>
                      <td>{totals.adjustment > 0 ? "+" : ""}{formatQuantity(totals.adjustment)}</td>
                      <td>{totals.events}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overview-empty overview-empty--compact">
              <strong>No stock movement in this period</strong>
              <p>Sales, receipts, returns, waste, and counts will be included when recorded.</p>
            </div>
          )}
          <p className="reports-caveat">Order quantities reflect orders created in this period; received quantities reflect stock receipt movements in the period.</p>
        </section>

        <section className="overview-panel reports-panel" aria-labelledby="reports-orders-title">
          <div className="overview-panel__heading">
            <div>
              <h2 id="reports-orders-title">Supplier orders</h2>
              <p>{reportOrders.length} orders placed · {openOrders.length} still open.</p>
            </div>
          </div>
          {reportOrders.length > 0 ? (
            <ul className="reports-order-list">
              {reportOrders.slice(0, 8).map((purchaseOrder) => (
                <li key={purchaseOrder.id}>
                  <span>
                    <strong>{purchaseOrder.orderNumber}</strong>
                    <small>{purchaseOrder.supplierName} · {purchaseOrder.lines.length} product lines</small>
                  </span>
                  <span className={`purchase-order-status purchase-order-status--${getPurchaseOrderStatus(purchaseOrder).toLowerCase().replace(" ", "-")}`}>
                    {getPurchaseOrderStatus(purchaseOrder)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="overview-empty overview-empty--compact">
              <strong>No supplier orders in this period</strong>
              <p>Purchase orders appear here after they are placed.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
