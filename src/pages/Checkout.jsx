// frontend/src/pages/Checkout.jsx
import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { CreditCard, Truck, Check } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { cn } from "../lib/cn";
import { formatPrice } from "../lib/formatPrice";
import api from "../api/axios";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { resolveMediaUrl } from "../lib/mediaUrl";

const ONLINE_PAYMENT_ENABLED = false;

function resolveProductId(item) {
  return (
    item.productId ||
    item._id ||
    item.id ||
    item.product?._id ||
    item.product?.id ||
    null
  );
}

function resolveQuantity(item) {
  const raw = item.qty ?? item.quantity ?? 1;
  const parsed = parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

export default function Checkout() {
  const { t, locale } = useLanguage();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const {
    items,
    subtotal,
    shipping,
    discount,
    total,
    appliedCoupon,
    serverPricing,
    clearCart,
    setGiftBox,
  } = useCart();
  const [formData, setFormData] = useState({ name: "", address: "", phone: "", whatsappNumber: "", city: "" });
  const shippingFormTouched = useRef(false);
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [orderResult, setOrderResult] = useState(null);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let cancelled = false;
    api.get("/auth/me").then(({ data }) => {
      const saved = data?.user?.shippingInfo;
      if (cancelled || !saved || shippingFormTouched.current) return;
      setFormData({
        name: saved.name || "",
        address: saved.address || "",
        phone: saved.phone || "",
        whatsappNumber: saved.whatsappNumber || saved.phone || "",
        city: saved.city || "",
      });
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [isAuthenticated]);

  useEffect(() => {
    if (items.length === 0 && !isSubmitting && !orderPlaced) {
      navigate("/cart");
    }
  }, [items, navigate, isSubmitting, orderPlaced, isAuthenticated]);
// frontend/src/pages/Checkout.jsx — only handleSubmit's payload-building changed
  const buildOrderItems = () => items.map((item) => ({
    productId: resolveProductId(item),
    quantity: resolveQuantity(item),
    volumeMl: item.volumeMl,
    giftBoxId: item.giftBox?._id || undefined,
  }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");

    const orderItems = buildOrderItems();
    const invalidItem = orderItems.find((item) => !item.productId || item.quantity < 1);
    if (invalidItem) {
      setErrorMessage(
        locale === "ar"
          ? "أحد المنتجات في سلتك غير صالح. برجاء إزالته وإضافته مرة أخرى."
          : "One of the items in your cart is invalid. Please remove and re-add it."
      );
      return;
    }

    setIsSubmitting(true);

    try {
      if (paymentMethod === "card") {
        // Step 3 of the Paymob flow: hand off to the backend, which runs
        // Auth Token -> Register Order -> Payment Key and returns an
        // iframe URL we redirect the customer into.
        const response = await api.post("/orders/pay/paymob", {
          items: orderItems,
          affiliateCode: appliedCoupon ? appliedCoupon.code : undefined,
          shippingDetails: formData,
        });

        const iframeUrl = response.data.iframeUrl;
        if (!iframeUrl) {
          throw new Error(
            locale === "ar" ? "فشل إنشاء رابط الدفع الإلكتروني" : "Failed to generate payment URL."
          );
        }

        if (Math.abs(Number(response.data.totalOrderPrice) - total) > 0.01) {
          window.alert(locale === "ar" ? `تم تحديث إجمالي الطلب إلى ${response.data.totalOrderPrice} ج.م قبل الدفع.` : `The order total changed to EGP ${response.data.totalOrderPrice} before payment.`);
        }

        // Cart is cleared once the customer reaches Paymob — the order
        // already exists server-side (Pending/Pending) and the webhook
        // will mark it Paid on success.
        clearCart();
        window.location.href = iframeUrl;
        return;
      }
      // Cash On Delivery
      const response = await api.post("/orders", {
        items: orderItems,
        affiliateCode: appliedCoupon ? appliedCoupon.code : undefined,
        // FIX: previously only sent to the Paymob endpoint, never to COD.
        shippingDetails: formData,
      });

      clearCart();
      setOrderResult(response.data.order);
      setOrderPlaced(true);

      setTimeout(() => {
        navigate("/order-success", {
          state: { total: response.data.order?.totalOrderPrice ?? total, totalChanged: Math.abs((response.data.order?.totalOrderPrice ?? total) - (serverPricing?.totalOrderPrice ?? total)) > 0.01, appliedPromotions: response.data.order?.appliedPromotions || [], paymentMethod, orderId: response.data.order?._id },
        });
      }, 1200);
    } catch (err) {
      console.error("Order Submission Error:", err);
      setErrorMessage(
        err.response?.data?.message ||
          err.message ||
          (locale === "ar"
            ? "حدث خطأ أثناء تنفيذ الطلب. يرجى المحاولة مرة أخرى."
            : "Error placing order. Please try again.")
      );
      setIsSubmitting(false);
    }
  };

  if (items.length === 0 && !orderPlaced) return null;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-6 sm:gap-7 sm:px-6 sm:py-10 lg:px-8" dir={locale === "ar" ? "rtl" : "ltr"}>
      {orderPlaced && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 px-4">
          <div className="network-layer flex flex-col items-center gap-3 px-8 py-10 text-center shadow-xl">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-ink">
              <Check size={28} strokeWidth={2.5} className="text-paper" />
            </div>
            <p className="font-display text-lg font-bold text-ink">
              {locale === "ar" ? "تم تقديم طلبك بنجاح!" : "Your order has been placed successfully!"}
            </p>
            <p className="text-xs text-slate">
              {locale === "ar" ? "جاري تحويلك..." : "Redirecting you now..."}
            </p>
            {orderResult?.appliedPromotions?.length > 0 && <p className="mt-2 max-w-sm text-xs text-slate">{locale === "ar" ? "العروض المطبقة" : "Applied offers"}: {orderResult.appliedPromotions.map((promotion) => promotion.name).join(" · ")} · {locale === "ar" ? "إجمالي الخصم" : "Total savings"}: EGP {orderResult.totalDiscount?.toFixed(2)}</p>}
          </div>
        </div>
      )}

      <h1 className="network-layer px-5 py-4 font-display text-2xl font-bold uppercase text-ink sm:px-7 sm:py-5">
        {locale === "ar" ? "إتمام الشراء" : "Checkout"}
      </h1>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2 lg:gap-6">

        <form onSubmit={handleSubmit} className="network-layer space-y-4 p-5 sm:p-7">
          <h3 className="text-sm font-bold uppercase tracking-wider text-ink mb-3">
            {locale === "ar" ? "تفاصيل الشحن" : "Shipping Details"}
          </h3>

          <div>
            <label className="block text-xs uppercase font-semibold text-slate mb-1">
              {locale === "ar" ? "الاسم بالكامل" : "Full Name"}
            </label>
            <input
              type="text"
              className="w-full rounded-lg border border-line bg-white/75 px-3 py-2.5 text-sm outline-none focus:border-ink"
              required
              value={formData.name}
              onChange={(e) => { shippingFormTouched.current = true; setFormData((prev) => ({ ...prev, name: e.target.value })); }}
            />
          </div>
          <div>
            <label className="block text-xs uppercase font-semibold text-slate mb-1">
              {locale === "ar" ? "العنوان بالتفصيل" : "Address"}
            </label>
            <input
              type="text"
              className="w-full rounded-lg border border-line bg-white/75 px-3 py-2.5 text-sm outline-none focus:border-ink"
              required
              value={formData.address}
              onChange={(e) => { shippingFormTouched.current = true; setFormData((prev) => ({ ...prev, address: e.target.value })); }}
            />
          </div>
          <div>
            <label className="block text-xs uppercase font-semibold text-slate mb-1">
              {locale === "ar" ? "رقم الهاتف" : "Phone Number"}
            </label>
            <input
              type="tel"
              className="w-full rounded-lg border border-line bg-white/75 px-3 py-2.5 text-sm outline-none focus:border-ink"
              required
              value={formData.phone}
              onChange={(e) => { shippingFormTouched.current = true; setFormData((prev) => ({ ...prev, phone: e.target.value })); }}
            />
          </div>
          <div>
            <label className="block text-xs uppercase font-semibold text-slate mb-1">
              {locale === "ar" ? "رقم واتساب للتواصل" : "WhatsApp Number"}
            </label>
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              className="w-full rounded-lg border border-line bg-white/75 px-3 py-2.5 text-sm outline-none focus:border-ink"
              required
              value={formData.whatsappNumber}
              onChange={(e) => { shippingFormTouched.current = true; setFormData((prev) => ({ ...prev, whatsappNumber: e.target.value })); }}
            />
          </div>
          <div>
            <label className="block text-xs uppercase font-semibold text-slate mb-1">{t("cart.city")}</label>
            <input
              type="text"
              className="w-full rounded-lg border border-line bg-white/75 px-3 py-2.5 text-sm outline-none focus:border-ink"
              required
              placeholder={t("cart.cityPlaceholder")}
              value={formData.city}
              onChange={(e) => { shippingFormTouched.current = true; setFormData((prev) => ({ ...prev, city: e.target.value })); }}
            />
          </div>

          <div className="mt-8 pt-4 border-t border-line">
            <h3 className="text-sm font-bold uppercase tracking-wider text-ink mb-3">
              {locale === "ar" ? "طريقة الدفع" : "Payment Method"}
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

              <button
                type="button"
                onClick={() => setPaymentMethod("cod")}
                className={cn(
                  "flex items-center justify-between rounded-xl border p-4 text-start transition-colors bg-white/65",
                  paymentMethod === "cod" ? "border-ink bg-paper-dim" : "border-line hover:border-slate"
                )}
              >
                <div className="flex items-center gap-3">
                  <Truck size={18} className="text-ink" />
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {locale === "ar" ? "الدفع عند الاستلام (COD)" : "Cash On Delivery (COD)"}
                    </p>
                    <p className="text-xs text-slate mt-0.5">
                      {locale === "ar" ? "الدفع نقداً عند استلام الشحنة." : "Pay in cash upon doorstep receipt."}
                    </p>
                  </div>
                </div>
                <div className={cn("h-3 w-3 rounded-full border-2 shrink-0", paymentMethod === "cod" ? "border-ink bg-ink" : "border-slate")} />
              </button>

              {ONLINE_PAYMENT_ENABLED && <button
                type="button"
                onClick={() => setPaymentMethod("card")}
                className={cn(
                  "flex items-center justify-between rounded-xl border p-4 text-start transition-colors bg-white/65",
                  paymentMethod === "card" ? "border-ink bg-paper-dim" : "border-line hover:border-slate"
                )}
              >
                <div className="flex items-center gap-3">
                  <CreditCard size={18} className="text-ink" />
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {locale === "ar" ? "بطاقة ائتمان / ميزة" : "Online Credit / Debit Card"}
                    </p>
                    <p className="text-xs text-slate mt-0.5">
                      {locale === "ar" ? "دفع آمن عبر فيزا أو ماستركارد." : "Secure payment via Visa or Mastercard."}
                    </p>
                  </div>
                </div>
                <div className={cn("h-3 w-3 rounded-full border-2 shrink-0", paymentMethod === "card" ? "border-ink bg-ink" : "border-slate")} />
              </button>}

            </div>
          </div>

          {errorMessage && (
            <p className="mt-4 rounded-lg border border-red-200 bg-red-50/85 p-3 text-center text-sm font-medium text-red-700">
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-6 w-full rounded-full bg-ink py-4 text-sm font-bold uppercase tracking-widest text-paper transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {isSubmitting
              ? (locale === "ar" ? "جاري معالجة طلبك..." : "Processing...")
              : (paymentMethod === "card"
                  ? (locale === "ar" ? "الانتقال للدفع الإلكتروني" : "Proceed to Payment")
                  : (locale === "ar" ? "تأكيد الطلب الآن" : "Place Order Now"))}
          </button>
        </form>

        <div className="network-layer h-fit p-5 sm:p-7 lg:sticky lg:top-24">
          <h3 className="text-sm font-bold uppercase tracking-wider text-ink mb-4">
            {locale === "ar" ? "ملخص الطلب" : "Order Summary"}
          </h3>

          <div className="divide-y divide-line max-h-60 overflow-y-auto mb-4 pr-1 space-y-3">
            {items.map((item, index) => (
              <div
                key={`${item._id || item.productId || index}-${index}`}
                className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
              >
                {item.image && (
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-14 w-11 rounded-md border border-line object-cover bg-white/70"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-semibold text-ink truncate">{item.name}</h4>
                  <p className="text-[11px] text-slate mt-0.5">
                    {item.volumeMl} ml
                  </p>
                  <p className="text-xs text-ink font-medium mt-1">
                    {item.qty} × EGP {item.price?.toFixed(2)}
                  </p>
                  {item.giftBox && <div className="mt-2 flex items-center gap-2 border-t border-line pt-2">
                    <img src={resolveMediaUrl(item.giftBox.imageUrl, api.defaults.baseURL)} alt={item.giftBox.name} className="h-10 w-10 rounded object-cover" />
                    <div className="min-w-0 flex-1"><p className="truncate text-[11px] font-semibold text-ink">بوكس + تيستر 5ML هدية</p><p className="truncate text-[11px] text-slate">{item.giftBox.name}</p><p className="text-[11px] text-slate">+{formatPrice(item.giftBox.price, locale, t("common.currency"))}</p></div>
                    <button type="button" onClick={() => setGiftBox(item.product._id || item.product.id, item.volumeMl, item.giftBox._id, null)} className="text-[11px] text-slate underline">{locale === "ar" ? "إزالة" : "Remove"}</button>
                  </div>}
                </div>
              </div>
            ))}
          </div>
          {(serverPricing?.appliedPromotions || []).map((promotion, index) => <div key={`${promotion.promotionId}-${index}`} className="network-layer-soft mb-3 border-accent/40 bg-accent/10 p-3 text-xs"><p className="font-semibold text-ink">{promotion.name} · {promotion.ruleDescription}</p><p className="mt-1 text-accent-deep">{locale === "ar" ? "وفرت" : "You save"} {formatPrice(promotion.discountAmount || 0, locale, t("common.currency"))}</p>{promotion.freeItems?.length > 0 && <p className="mt-1 text-slate">{locale === "ar" ? "القطع المجانية" : "Free items"}: {promotion.freeItems.map((freeItem) => `${freeItem.quantity}× ${freeItem.name} ${freeItem.volumeMl || ""} ml`).join(" · ")}</p>}</div>)}

          <div className="space-y-3 text-sm text-slate border-t border-line pt-4">
            <div className="flex justify-between">
              <span>{locale === "ar" ? "المجموع الفرعي" : "Subtotal"}</span>
              <span className="font-semibold text-ink">EGP {subtotal.toFixed(2)}</span>
            </div>

            {discount > 0 && (
              <div className="flex justify-between text-green-600">
                <span>{locale === "ar" ? "الخصم" : "Discount"}</span>
                <span>- EGP {discount.toFixed(2)}</span>
              </div>
            )}

            <div className="flex justify-between">
              <span>{locale === "ar" ? "الشحن" : "Shipping"}</span>
              <span className="font-semibold text-ink">
                {shipping === 0 ? (locale === "ar" ? "مجاني" : "Free") : `EGP ${shipping.toFixed(2)}`}
              </span>
            </div>

            <hr className="border-line my-4" />
            <div className="flex justify-between text-base text-ink font-bold">
              <span>{locale === "ar" ? "الإجمالي النهائي" : "Total"}</span>
              <span>EGP {total.toFixed(2)}</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
