import { useState } from "react";
import { Icon } from "../../components/Icon";
import type { SaleRecord, MerchantReceiptProfile } from "../sales/types";
import { formatMoney } from "../../utils/money";
import type { ReturnRecord } from "../returns/types";
import { getReturnsAttributedToCashier } from "../returns/returnUtils";
import { getDiscountAllocations } from "../reports/reportUtils";

type OperatorWorkspace = "pos" | "sales" | "inventory" | "settings";
type TrendPeriod = "daily" | "weekly" | "monthly";

type OperatorPageProps = {
  merchant: MerchantReceiptProfile;
  sales: SaleRecord[];
  returns: ReturnRecord[];
  onNavigate: (workspace: OperatorWorkspace) => void;
};

type CashierTrendBucket = {
  key: string;
  label: string;
  grossCents: number;
  returnCents: number;
  transactions: number;
};

function getLocalDayKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function createTrendBuckets(now: Date, period: TrendPeriod): CashierTrendBucket[] {
  if (period === "daily") {
    return Array.from({ length: 24 }, (_, hour) => ({
      key: String(hour),
      label: `${String(hour).padStart(2, "0")}:00`,
      grossCents: 0,
      returnCents: 0,
      transactions: 0,
    }));
  }
  const days = period === "weekly" ? 7 : new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return Array.from({ length: days }, (_, index) => {
    const date = period === "weekly"
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - days + index + 1)
      : new Date(now.getFullYear(), now.getMonth(), index + 1);
    return {
      key: getLocalDayKey(date),
      label: date.toLocaleDateString("en-ZA", period === "weekly"
        ? { weekday: "short", day: "numeric" }
        : { day: "numeric", month: "short" }),
      grossCents: 0,
      returnCents: 0,
      transactions: 0,
    };
  });
}

function getTrendBucketKey(value: string, period: TrendPeriod, now: Date) {
  const date = new Date(value);
  if (period === "daily") {
    return getLocalDayKey(date) === getLocalDayKey(now) ? String(date.getHours()) : "";
  }
  return getLocalDayKey(date);
}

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
  returns,
  onNavigate,
}: OperatorPageProps) {
  const [trendPeriod, setTrendPeriod] = useState<TrendPeriod>("weekly");
  const cashierName = merchant.cashierName?.trim();
  const cashierSales = cashierName
    ? sales.filter((sale) =>
        sale.merchant.cashierName?.trim() === cashierName &&
        sale.merchant.registerName === merchant.registerName,
      )
    : [];
  const attributedReturns = cashierName
    ? getReturnsAttributedToCashier(sales, returns, cashierName, merchant.registerName)
    : [];
  const processedReturns = cashierName
    ? returns.filter((record) =>
        record.cashierName === cashierName &&
        record.processorRegisterName === merchant.registerName,
      )
    : [];
  const salesBeforeReturnsCents = cashierSales.reduce((sum, sale) => sum + sale.totalCents, 0);
  const returnValueCents = attributedReturns.reduce((sum, record) => sum + record.valueCents, 0);
  const netSalesCents = salesBeforeReturnsCents - returnValueCents;
  const returnCount = attributedReturns.length;
  const productsSold = new Map<string, {
    productId: string;
    name: string;
    sku: string;
    unit: string;
    quantity: number;
    returnedQuantity: number;
    returnValueCents: number;
    salesCents: number;
    transactions: Set<string>;
  }>();
  for (const sale of cashierSales) {
    const discountAllocations = getDiscountAllocations(sale);
    sale.items.forEach((item, index) => {
      const current = productsSold.get(item.productId) ?? {
        productId: item.productId,
        name: item.name,
        sku: item.sku,
        unit: item.unit,
        quantity: 0,
        returnedQuantity: 0,
        returnValueCents: 0,
        salesCents: 0,
        transactions: new Set<string>(),
      };
      current.quantity += item.quantity;
      current.salesCents += Math.max(0, item.lineTotalCents - discountAllocations[index]);
      current.transactions.add(sale.id);
      productsSold.set(item.productId, current);
    });
  }
  for (const record of attributedReturns) {
    for (const line of record.lines) {
      const current = productsSold.get(line.productId) ?? {
        productId: line.productId,
        name: line.productName,
        sku: line.sku,
        unit: line.unit,
        quantity: 0,
        returnedQuantity: 0,
        returnValueCents: 0,
        salesCents: 0,
        transactions: new Set<string>(),
      };
      current.returnedQuantity += line.quantity;
      current.returnValueCents += line.valueCents;
      productsSold.set(line.productId, current);
    }
  }
  const productRows = [...productsSold.values()]
    .map((product) => ({
      ...product,
      netQuantity: product.quantity - product.returnedQuantity,
      netSalesCents: product.salesCents - product.returnValueCents,
    }))
    .sort((first, second) => second.netSalesCents - first.netSalesCents);
  const chartNow = new Date();
  const trendBuckets = createTrendBuckets(chartNow, trendPeriod);
  const trendIndex = new Map(trendBuckets.map((bucket, index) => [bucket.key, index]));
  for (const sale of cashierSales) {
    const key = getTrendBucketKey(sale.completedAt, trendPeriod, chartNow);
    if (!key) continue;
    const index = trendIndex.get(key);
    if (index === undefined) continue;
    trendBuckets[index].grossCents += sale.totalCents;
    trendBuckets[index].transactions += 1;
  }
  for (const record of attributedReturns) {
    const key = getTrendBucketKey(record.createdAt, trendPeriod, chartNow);
    if (!key) continue;
    const index = trendIndex.get(key);
    if (index === undefined) continue;
    trendBuckets[index].returnCents += record.valueCents;
  }
  const chartWidth = 760;
  const chartHeight = 250;
  const chartLeft = 58;
  const chartRight = 20;
  const chartTop = 18;
  const chartBottom = 38;
  const chartInnerWidth = chartWidth - chartLeft - chartRight;
  const chartInnerHeight = chartHeight - chartTop - chartBottom;
  const trendValues = trendBuckets.flatMap((bucket) => [
    bucket.grossCents,
    bucket.returnCents,
    bucket.grossCents - bucket.returnCents,
  ]);
  const chartMax = Math.max(...trendValues, 1);
  const chartMin = Math.min(...trendValues, 0);
  const chartRange = chartMax - chartMin || 1;
  const chartX = (index: number) => chartLeft + (trendBuckets.length <= 1
    ? chartInnerWidth / 2
    : (index / (trendBuckets.length - 1)) * chartInnerWidth);
  const chartY = (value: number) => chartTop + ((chartMax - value) / chartRange) * chartInnerHeight;
  const linePoints = (readValue: (bucket: CashierTrendBucket) => number) => trendBuckets
    .map((bucket, index) => `${chartX(index)},${chartY(readValue(bucket))}`)
    .join(" ");
  const labelIndexes = trendBuckets
    .map((_, index) => index)
    .filter((index) => trendPeriod === "daily"
      ? index % 4 === 0
      : trendPeriod === "weekly" || index % 5 === 0 || index === trendBuckets.length - 1);
  const cashierActivityReturns = [...new Map(
    [...processedReturns, ...attributedReturns].map((record) => [record.id, record]),
  ).values()];
  const recentActivity = [
    ...cashierSales.map((sale) => ({
      id: sale.id,
      date: sale.completedAt,
      title: "Cashier sale completed",
      detail: `${sale.receiptNumber} · ${sale.items.length} ${sale.items.length === 1 ? "line" : "lines"}`,
      amount: formatMoney(sale.totalCents),
      icon: "sales" as const,
    })),
    ...cashierActivityReturns.map((record) => ({
      id: record.id,
      date: record.createdAt,
      title: record.cashierName === cashierName ? "Return processed" : "Return against cashier sale",
      detail: `${record.returnNumber} · ${record.originalReceiptNumber}`,
      amount: `−${formatMoney(record.valueCents)}`,
      icon: "returns" as const,
    })),
  ]
    .sort((first, second) => new Date(second.date).getTime() - new Date(first.date).getTime())
    .slice(0, 8);

  return (
    <div className="products-page operator-page">
      <div className="page-heading products-page__heading">
        <div>
          <div className="section-eyebrow">ACCOUNT & SESSION</div>
          <h1>Cashier account</h1>
          <p>Sales, returns, and product performance for the cashier assigned to this register.</p>
        </div>
        <span className="operator-session-pill"><span />Local preview session</span>
      </div>

      <div className="products-preview-note" role="note">
        <Icon name="info" size={17} />
        <span>Cashier assignment is a preview setting, not a signed-in identity. Return value is attributed to the original sale cashier and register; refund settlement is not connected.</span>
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

      <section className="product-metrics operator-metrics" aria-label="Cashier financial performance">
        <article className="product-metric">
          <span>Transactions</span>
          <strong>{cashierSales.length}</strong>
          <small>Completed on this register</small>
        </article>
        <article className="product-metric">
          <span>Sales before returns</span>
          <strong>{formatMoney(salesBeforeReturnsCents)}</strong>
          <small>After discounts · before tax</small>
        </article>
        <article className="product-metric">
          <span>Returns attributed</span>
          <strong>{formatMoney(returnValueCents)}</strong>
          <small>{returnCount} returns against this cashier&apos;s sales</small>
        </article>
        <article className="product-metric product-metric--attention">
          <span>Net sales</span>
          <strong>{formatMoney(netSalesCents)}</strong>
          <small>Sales less return value · not profit</small>
        </article>
      </section>

      <section className="settings-card operator-sales-chart" aria-labelledby="operator-sales-chart-title">
        <header className="settings-card__header">
          <span className="settings-card__icon"><Icon name="sales" size={19} /></span>
          <div>
            <h2 id="operator-sales-chart-title">Cashier sales trend</h2>
            <p>Sales and return value are attributed to this cashier by the original sale.</p>
          </div>
          <label className="operator-chart-period">
            <span>Period</span>
            <select value={trendPeriod} onChange={(event) => setTrendPeriod(event.target.value as TrendPeriod)}>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </label>
        </header>
        <div className="operator-chart-legend" aria-label="Chart series">
          <span><i className="operator-chart-legend__sales" />Sales before returns</span>
          <span><i className="operator-chart-legend__returns" />Return value</span>
          <span><i className="operator-chart-legend__net" />Net sales</span>
        </div>
        <div className="operator-chart-scroll">
          <svg
            className="operator-sales-chart__svg"
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            role="img"
            aria-label={`${trendPeriod} cashier sales, return value, and net sales trend`}
          >
            {[0, 1, 2, 3].map((step) => {
              const value = chartMax - (chartRange * step) / 3;
              const y = chartY(value);
              return (
                <g key={step}>
                  <line x1={chartLeft} x2={chartWidth - chartRight} y1={y} y2={y} className="operator-chart-gridline" />
                  <text x={chartLeft - 8} y={y + 4} textAnchor="end" className="operator-chart-axis-label">
                    {formatMoney(Math.round(value))}
                  </text>
                </g>
              );
            })}
            <polyline points={linePoints((bucket) => bucket.grossCents)} className="operator-chart-line operator-chart-line--sales" />
            <polyline points={linePoints((bucket) => bucket.returnCents)} className="operator-chart-line operator-chart-line--returns" />
            <polyline points={linePoints((bucket) => bucket.grossCents - bucket.returnCents)} className="operator-chart-line operator-chart-line--net" />
            {trendBuckets.map((bucket, index) => (
              <g key={bucket.key}>
                <circle cx={chartX(index)} cy={chartY(bucket.grossCents)} r="3" className="operator-chart-point operator-chart-point--sales">
                  <title>{bucket.label}: sales {formatMoney(bucket.grossCents)}, {bucket.transactions} transactions</title>
                </circle>
                <circle cx={chartX(index)} cy={chartY(bucket.returnCents)} r="3" className="operator-chart-point operator-chart-point--returns">
                  <title>{bucket.label}: return value {formatMoney(bucket.returnCents)}</title>
                </circle>
                <circle cx={chartX(index)} cy={chartY(bucket.grossCents - bucket.returnCents)} r="3" className="operator-chart-point operator-chart-point--net">
                  <title>{bucket.label}: net sales {formatMoney(bucket.grossCents - bucket.returnCents)}</title>
                </circle>
              </g>
            ))}
            {labelIndexes.map((index) => (
              <text
                key={trendBuckets[index].key}
                x={chartX(index)}
                y={chartHeight - 10}
                textAnchor="middle"
                className="operator-chart-axis-label"
              >
                {trendBuckets[index].label}
              </text>
            ))}
          </svg>
        </div>
        {!cashierName && <p className="operator-chart-note">Assign a cashier to this register to show cashier-specific performance.</p>}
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
              <p>Sales follow this cashier and register; returns are shown when processed by this cashier or linked to their sale.</p>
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
              <strong>No cashier activity yet</strong>
              <p>Sales and returns attributed to this cashier will appear here.</p>
            </div>
          )}
        </section>

        <section className="settings-card operator-activity-card" aria-labelledby="operator-products-title">
          <header className="settings-card__header">
            <span className="settings-card__icon"><Icon name="products" size={19} /></span>
            <div>
              <h2 id="operator-products-title">Products sold by this cashier</h2>
              <p>Sold and returned quantities are reconciled per product; return values reduce item sales.</p>
            </div>
          </header>
          {productRows.length > 0 ? (
            <div className="products-table-scroll">
              <table className="products-table reports-table">
                <thead>
                  <tr>
                    <th scope="col">Product</th>
                    <th scope="col">Sold</th>
                    <th scope="col">Returned</th>
                    <th scope="col">Net quantity</th>
                    <th scope="col">Transactions</th>
                    <th scope="col">Sales before returns</th>
                    <th scope="col">Return value</th>
                    <th scope="col">Net sales</th>
                  </tr>
                </thead>
                <tbody>
                  {productRows.map((product) => (
                    <tr key={product.productId}>
                      <td><strong>{product.name}</strong><small>{product.sku}</small></td>
                      <td>{new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 3 }).format(product.quantity)} {product.unit}</td>
                      <td>{new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 3 }).format(product.returnedQuantity)} {product.unit}</td>
                      <td>{new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 3 }).format(product.netQuantity)} {product.unit}</td>
                      <td>{product.transactions.size}</td>
                      <td>{formatMoney(product.salesCents)}</td>
                      <td>{formatMoney(product.returnValueCents)}</td>
                      <td><strong>{formatMoney(product.netSalesCents)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overview-empty overview-empty--compact">
              <strong>{cashierName ? "No sales attributed to this cashier" : "Assign a cashier to this register"}</strong>
              <p>{cashierName ? "Completed sales and linked returns will appear here." : "Set the register's cashier in Store settings before recording sales."}</p>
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
