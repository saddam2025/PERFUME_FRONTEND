// ProductCard.jsx — FIXED
// Fix: Bug 3 — broken image URL when VITE_API_BASE_URL is undefined.
//   `env?.replace(...) + path` evaluates to "undefined/uploads/..." when the env var
//   is not set (optional chaining returns undefined, and undefined + string = "undefined...").
//   The `|| primaryImage` fallback never fires because "undefined/..." is truthy.
//   Fix: resolve BASE_URL once with a safe fallback to empty string.
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Check, Image as ImageIcon, Star } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { useCart } from "../../context/CartContext";
import { formatPrice } from "../../lib/formatPrice";
import { getTotalStock, getStockForVolume } from "../../lib/productHelpers";
import { getPromotionHint } from "../../lib/productHelpers";

// FIX Bug 3: compute once, fallback to '' so concatenation never yields "undefined/...".
const BASE_URL = (import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? "http://localhost:5000/api" : "")).replace(/\/api\/?$/, '');

export default function ProductCard({ product }) {
  const { t, locale } = useLanguage();
  const { addItem } = useCart();
  const navigate = useNavigate();
  const [selectedVolumeMl, setSelectedVolumeMl] = useState(product.variants?.find((variant) => variant.stock > 0)?.volumeMl ?? product.variants?.[0]?.volumeMl);
  const [justAdded, setJustAdded] = useState(false);

  const name = locale === "ar" ? (product.nameAr || product.nameKey) : (product.nameEn || product.nameKey);
  const totalStock = getTotalStock(product);
  const isSoldOut = totalStock <= 0;
  const isLowStock = totalStock > 0 && totalStock <= 10;
  const selectedVariant = product.variants?.find((variant) => Number(variant.volumeMl) === Number(selectedVolumeMl));
  const selectedPrice = Number(selectedVariant?.price ?? product.price);
  const originalPrice = selectedVariant?.compareAtPrice ?? product.compareAtPrice;
  const onSale = Number(originalPrice) > selectedPrice;
  const discountedVariants = (product.variants || []).filter((variant) => {
    const original = Number(variant.compareAtPrice ?? product.compareAtPrice);
    return Number.isFinite(original) && original > Number(variant.price);
  });
  const hasVariantDiscount = discountedVariants.length > 0;
  const hasOffer = Boolean(product.hasActivePromotion || product.promotions?.length || hasVariantDiscount || onSale);
  const bestDiscountPercent = hasVariantDiscount
    ? Math.max(...discountedVariants.map((variant) => Math.round((1 - Number(variant.price) / Number(variant.compareAtPrice ?? product.compareAtPrice)) * 100)))
    : 0;
  const offerLabel = product.promotions?.[0]
    ? getPromotionHint(product.promotions[0], locale)
    : product.promotionHint || (bestDiscountPercent > 0
      ? (locale === "ar" ? `خصم ${bestDiscountPercent}%` : `${bestDiscountPercent}% OFF`)
      : (locale === "ar" ? "عرض" : "Sale"));
  const variantStock = getStockForVolume(product, selectedVolumeMl);
  const rating = Number(product.averageRating ?? product.rating ?? 0);
  const reviewCount = Number(product.reviewCount ?? product.reviewsCount ?? 0);

  const primaryImage = product.imageUrls?.[0] || null;  
  const handleAddToCart = () => {
    if (!selectedVariant) {
      navigate(`/product/${product._id || product.id}`);
      return;
    }
    if (variantStock <= 0) return;
    addItem(product, selectedVolumeMl);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1800);
  };

  return (
    <article className={`group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line shadow-[0_8px_24px_rgba(20,18,15,0.06)] transition-shadow hover:shadow-[0_14px_34px_rgba(20,18,15,0.12)] ${isSoldOut ? "bg-[#e8e7e5]" : "bg-white/80"}`} data-motion-card>
      <div className="relative">
      <Link to={`/product/${product._id || product.id}`} className={`relative flex aspect-[4/5] w-full items-center justify-center overflow-hidden bg-[#f2f0ec] ${isSoldOut ? "bg-[#e4e3e1]" : ""}`}>
        {primaryImage ? (
          <img
            src={BASE_URL + primaryImage}
            alt={name}
            data-motion-image
            className={`h-full w-full object-cover p-0 transition-[filter,transform] duration-500 group-hover:scale-[1.035] ${isSoldOut ? "grayscale opacity-75" : ""}`}
          />
        ) : (
          <ImageIcon className="text-line w-12 h-12" />
        )}
        {product.isNew && (
          <div className="absolute top-3 start-3 flex flex-col gap-1.5">
            <span className="label-tracked bg-paper px-2 py-1 text-ink">
              {t("product.new")}
            </span>
          </div>
        )}
        {hasOffer && (
          <span className={`absolute start-3 inline-flex max-w-[calc(100%-5rem)] items-center rounded-full bg-red-600 px-3 py-1.5 text-[10px] font-bold leading-tight text-white shadow-lg shadow-red-950/20 ring-1 ring-white/30 sm:text-[11px] ${product.isNew ? "top-12" : "top-3"}`}>
            {offerLabel}
          </span>
        )}

        {isSoldOut && (
          <span className="absolute bottom-3 start-3 rounded-full border border-white/70 bg-[#555452]/90 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm">
            {t("product.soldOut")}
          </span>
        )}

        {!isSoldOut && isLowStock && (
          <span className="label-tracked absolute bottom-3 start-3 bg-paper/90 px-2 py-1 text-accent-deep">
            {t("product.lowStock")}
          </span>
        )}
      </Link>

      <button
        type="button"
        data-motion-interactive
        onClick={handleAddToCart}
        disabled={isSoldOut || variantStock <= 0}
        aria-label={justAdded ? t("product.addedToCart") : isSoldOut ? t("product.soldOut") : t("product.addToCart")}
        title={isSoldOut ? t("product.soldOut") : justAdded ? t("product.addedToCart") : t("product.addToCart")}
        className="absolute end-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/80 bg-white/95 text-ink shadow-md transition-all hover:scale-105 hover:bg-ink hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
      >
        {justAdded ? <Check size={17} strokeWidth={2.5} /> : <Plus size={18} strokeWidth={2} />}
      </button>
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <Link to={`/product/${product._id || product.id}`}>
          <h3 className="line-clamp-1 text-sm font-semibold text-ink hover:text-slate">{name}</h3>
        </Link>
        {product.promotions?.[0] && <p className="mt-1 text-xs font-semibold text-accent-deep">{getPromotionHint(product.promotions[0], locale)}</p>}
        {(locale === "ar" ? product.descriptionAr : product.descriptionEn) && <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate">{locale === "ar" ? product.descriptionAr : product.descriptionEn}</p>}

        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="text-lg font-bold text-ink">
            {formatPrice(selectedPrice, locale, t("common.currency"))}
          </span>
          {onSale && (
            <span className="text-xs text-slate-light line-through">
              {formatPrice(originalPrice, locale, t("common.currency"))}
            </span>
          )}
        </div>

        {rating > 0 && <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate"><Star size={14} fill="currentColor" className="text-amber-500" /><span className="font-semibold text-ink">{rating.toFixed(1)}</span>{reviewCount > 0 && <span>({reviewCount})</span>}</div>}

        <div className="mt-3 flex flex-wrap gap-1.5">
          {product.variants?.map((variant) => (
            <button
              key={variant.volumeMl}
              type="button"
              data-motion-interactive
              disabled={Number(variant.stock) <= 0}
              onClick={() => setSelectedVolumeMl(variant.volumeMl)}
              className={`flex h-7 items-center justify-center border px-2 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:line-through disabled:text-slate-light ${
                Number(selectedVolumeMl) === Number(variant.volumeMl)
                  ? "border-ink bg-ink text-paper"
                  : "border-line text-slate hover:border-ink hover:text-ink"
              }`}
              aria-pressed={Number(selectedVolumeMl) === Number(variant.volumeMl)}
            >
              {variant.volumeMl} ml
            </button>
          ))}
        </div>

      </div>
    </article>
  );
}
