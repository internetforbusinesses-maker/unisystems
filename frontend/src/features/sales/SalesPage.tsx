import { useEffect, useMemo, useState } from "react";
import { Icon } from "../../components/Icon";
import { SaleReceipt } from "./SaleReceipt";
import type { SaleRecord, TenderMethod } from "./types";
import { tenderMethodLabels } from "./types";
import { formatMoney } from "../../utils/money";

type SalesPageProps = {
  sales: SaleRecord[];
  onStartSale: () => void;
};

type DateFilter = "today" | "seven-days" | "all";

function formatSaleDate(value: string) {
  return new Date(value).toLocaleString("en-ZA", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function SalesPage({ sales, onStartSale }: SalesPageProps) {
  const [query, setQuery] = useState("");
  const [dateFilter, setDateFilter] = useState<DateFilter>("today");
  const [tenderFilter, setTenderFilter] = useState<"all" | TenderMethod>("all");
  const [selectedSale, setSelectedSale] = useState<SaleRecord | null>(null);

  useEffect(() => {
    if (!selectedSale) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedSale(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedSale]);

  const visibleSales = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const sevenDaysAgo = startOfToday - 6 * 24 * 60 * 60 * 1000;
    const term = query.trim().toLowerCase();

    return sales.filter((sale) => {
      const completedAt = new Date(sale.completedAt).getTime();
      const matchesDate =
        dateFilter === "all" ||
        (dateFilter === "today" && completedAt >= startOfToday) ||
        (dateFilter === "seven-days" && completedAt >= sevenDaysAgo);
      const matchesTender = tenderFilter === "all" || sale.tenders.some((tender) => tender.method === tenderFilter);
      const matchesQuery =
        !term ||
        sale.receiptNumber.toLowerCase().includes(term) ||
        sale.customerReference.toLowerCase().includes(term) ||
        sale.items.some((item) => item.name.toLowerCase().includes(term) || item.sku.toLowerCase().includes(term));
      return matchesDate && matchesTender && matchesQuery;
    });
  }, [dateFilter, query, sales, tenderFilter]);

  const totalSalesCents = visibleSales.reduce((sum, sale) => sum + sale.totalCents, 0);
  const salesLines = visibleSales.reduce((sum, sale) => sum + sale.items.length, 0);
  const averageSaleCents = visibleSales.length > 0
    ? Math.round(totalSalesCents / visibleSales.length)
    : 0;

  return (
    <div className="products-page sales-page">
      <div className="page-heading products-page__heading">
        <div>
          <div className="section-eyebrow">TRANSACTION MANAGEMENT</div>
          <h1>Sales</h1>
          <p>Review completed sales, tender details, and receipt totals for this register.</p>
        </div>
        <button className="product-primary-action" type="button" onClick={onStartSale}>
          <Icon name="plus" size={18} />
          Start a sale
        </button>
      </div>

      <div className="products-preview-note" role="note">
        <Icon name="info" size={17} />
        <span>Preview transactions are held in this browser session only. No live payment is processed and tax is not configured.</span>
      </div>

      <section className="product-metrics" aria-label="Sales summary">
        <article className="product-metric">
          <span>Sales total</span>
          <strong>{formatMoney(totalSalesCents)}</strong>
          <small>For the selected results</small>
        </article>
        <article className="product-metric">
          <span>Completed sales</span>
          <strong>{visibleSales.length}</strong>
          <small>Recorded in this preview</small>
        </article>
        <article className="product-metric">
          <span>Sale lines</span>
          <strong>{salesLines}</strong>
          <small>Product lines across transactions</small>
        </article>
        <article className="product-metric">
          <span>Average sale</span>
          <strong>{formatMoney(averageSaleCents)}</strong>
          <small>Sales total ÷ transactions</small>
        </article>
      </section>

      <section className="products-table-card" aria-label="Sales history">
        <div className="products-toolbar sales-toolbar">
          <label className="products-search">
            <Icon name="search" size={18} />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search receipt, product, or reference"
              aria-label="Search sales by receipt, product, or customer reference"
            />
          </label>
          <label className="products-filter">
            <span>Date range</span>
            <select value={dateFilter} onChange={(event) => setDateFilter(event.target.value as DateFilter)}>
              <option value="today">Today</option>
              <option value="seven-days">Last 7 days</option>
              <option value="all">All sales</option>
            </select>
          </label>
          <label className="products-filter">
            <span>Tender</span>
            <select value={tenderFilter} onChange={(event) => setTenderFilter(event.target.value as "all" | TenderMethod)}>
              <option value="all">All tenders</option>
              <option value="cash">Cash</option>
              <option value="card">Card / terminal</option>
              <option value="mobile">Mobile / QR</option>
              <option value="voucher">Voucher</option>
            </select>
          </label>
        </div>

        <div className="products-table-scroll">
          <table className="products-table sales-table">
            <thead>
              <tr>
                <th scope="col">Receipt</th>
                <th scope="col">Completed</th>
                <th scope="col">Items</th>
                <th scope="col">Tender</th>
                <th scope="col">Customer / reference</th>
                <th scope="col">Total</th>
                <th scope="col">Status</th>
                <th scope="col"><span className="visually-hidden">Details</span></th>
              </tr>
            </thead>
            <tbody>
              {visibleSales.map((sale) => (
                <tr key={sale.id}>
                  <td><div className="product-table-codes"><strong>{sale.receiptNumber}</strong></div></td>
                  <td><span className="sales-date">{formatSaleDate(sale.completedAt)}</span></td>
                  <td>{sale.items.length} {sale.items.length === 1 ? "line" : "lines"}</td>
                  <td>
                    <div className="sales-tender-list">
                      {sale.tenders.map((tender, index) => (
                        <span key={`${sale.id}-${tender.method}-${index}`}>{tenderMethodLabels[tender.method]}</span>
                      ))}
                    </div>
                  </td>
                  <td>{sale.customerReference || <span className="inventory-no-movement">Walk-in</span>}</td>
                  <td><strong className="sales-total">{formatMoney(sale.totalCents)}</strong></td>
                  <td><span className="product-status product-status--active">Completed</span></td>
                  <td>
                    <button className="sales-detail-action" type="button" onClick={() => setSelectedSale(sale)}>
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {visibleSales.length === 0 && (
            <div className="products-empty-state">
              <strong>{sales.length === 0 ? "No sales recorded yet" : "No sales match these filters"}</strong>
              <p>{sales.length === 0
                ? "Completed checkouts will appear here with their tender and inventory details."
                : "Try a wider date range or clear your search."}</p>
              {sales.length === 0 && (
                <button className="product-secondary-action" type="button" onClick={onStartSale}>
                  Start a sale
                </button>
              )}
            </div>
          )}
        </div>
        <div className="products-table-footer">
          <strong>{visibleSales.length} {visibleSales.length === 1 ? "sale" : "sales"}</strong>
          <span>Receipt details include item, tender, discount, and change breakdowns.</span>
        </div>
      </section>

      {selectedSale && (
        <div className="sale-detail-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelectedSale(null);
        }}>
          <section className="sale-detail-dialog" role="dialog" aria-modal="true" aria-labelledby="sale-detail-title">
            <div className="product-editor__header">
              <div>
                <div className="section-eyebrow">COMPLETED TRANSACTION</div>
                <h2 id="sale-detail-title">{selectedSale.receiptNumber}</h2>
                <p>{formatSaleDate(selectedSale.completedAt)} · {selectedSale.merchant.registerName}</p>
              </div>
              <button className="product-editor__close" type="button" aria-label="Close sale details" onClick={() => setSelectedSale(null)}>
                <Icon name="close" size={18} />
              </button>
            </div>

            <SaleReceipt sale={selectedSale} />
            <div className="sale-detail-actions">
              <button className="product-secondary-action" type="button" onClick={() => window.print()}>
                <Icon name="printer" size={17} /> Print customer receipt
              </button>
              <button className="product-primary-action" type="button" onClick={() => setSelectedSale(null)}>Close</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
