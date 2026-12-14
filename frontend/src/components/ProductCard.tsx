import type { Product } from "../features/pos/products";
import { formatMoney } from "../utils/money";
import { Icon } from "./Icon";

type ProductCardProps = {
  product: Product;
  onAdd: (product: Product) => void;
};

export function ProductCard({ product, onAdd }: ProductCardProps) {
  const lowStock = product.reorderLevel !== undefined && product.stock <= product.reorderLevel;

  return (
    <article className="product-card">
      <div
        className={`product-artwork${product.image ? " product-artwork--photo" : ` artwork-${product.art}`}`}
        aria-hidden="true"
      >
        {product.image ? (
          <img className="product-photo" src={product.image} alt="" loading="lazy" decoding="async" />
        ) : (
          <>
            <span className="artwork-orbit" />
            <span className="product-symbol">{product.symbol}</span>
          </>
        )}
        <span className={`stock-label${lowStock ? " stock-label--low" : ""}`}>
          {lowStock ? "Low stock" : `${product.stock} ${product.stockUnit}`}
        </span>
      </div>
      <div className="product-card__body">
        <div className="product-card__meta">
          <span>{product.category}</span>
          <span className="product-sku">{product.sku}</span>
        </div>
        <h3>{product.name}</h3>
        <div className="product-card__bottom">
          <div>
            <strong>{formatMoney(product.priceCents)}</strong>
            <span className="product-unit"> / {product.unit}</span>
          </div>
          <button
            className="add-product-button"
            type="button"
            aria-label={`Add ${product.name} to order`}
            onClick={() => onAdd(product)}
          >
            <Icon name="plus" size={17} />
          </button>
        </div>
      </div>
    </article>
  );
}
