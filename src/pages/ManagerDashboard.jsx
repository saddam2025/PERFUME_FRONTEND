// ManagerDashboard.jsx
import { Package, Users, Boxes, Check, X, Pencil, Tag, Plus, Trash2, Lock, ChevronDown, ChevronUp, BarChart3, Save, Download } from "lucide-react";
import { Link } from "react-router-dom";
import React from "react"; 
import { useState, useEffect, useRef } from "react";
import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../context/AuthContext";
import { formatPrice } from "../lib/formatPrice";
import { cn } from "../lib/cn";
import api from "../api/axios";
import { CLOTHING_COLORS, getColorKey, normalizeColorOption } from "../constants/clothingColors";
import { resolveMediaUrl } from "../lib/mediaUrl";

const whatsappHref = (value) => {
  const digits = String(value || "").replace(/\D/g, "");
  return `https://wa.me/${digits.startsWith("0") ? `20${digits.slice(1)}` : digits}`;
};
const ROLES = {
  OWNER: "Manager",
  ADMIN: "Admin",
};

const TABS = {
  ORDERS: "orders",
  AFFILIATES: "affiliates",
  USERS: "users",
  AFFILIATE_LEDGER: "affiliate_ledger",
  PRODUCTS: "products",
  GIFT_BOXES: "gift_boxes",
};

const PERMITTED_TABS = {
  [ROLES.OWNER]: [TABS.ORDERS, TABS.AFFILIATES, TABS.PRODUCTS, TABS.GIFT_BOXES, TABS.USERS, TABS.AFFILIATE_LEDGER],
  [ROLES.ADMIN]: [TABS.ORDERS, TABS.PRODUCTS, TABS.GIFT_BOXES],
};

function RestrictedNotice() {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col items-center border border-dashed border-line p-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-paper-dim">
        <Lock size={18} strokeWidth={1.75} className="text-slate" />
      </div>
      <h3 className="font-display mt-4 text-lg font-bold tracking-tightest">{t("admin.restrictedTitle")}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-slate">{t("admin.restrictedBody")}</p>
    </div>
  );
}

function TabButton({ active, onClick, icon: Icon, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex items-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold transition-colors whitespace-nowrap",
        active ? "border-ink bg-ink text-white" : "network-layer-soft text-slate hover:bg-white/90 hover:text-ink"
      )}
    >
      <Icon size={16} strokeWidth={1.75} />
      {label}
    </button>
  );
}

const ORDER_STATUSES = ['Pending', 'Shipped', 'Delivered', 'Cancelled'];
const csvCell = (value) => {
  const text = String(value ?? "").replace(/[\r\n]+/g, " ");
  const safeText = /^[=+\-@\t]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
};

function OrderStatusBadge({ status, t }) {
  const styles = {
    Pending: "border-slate-light text-slate",
    Shipped: "border-accent-deep text-accent-deep",
    Delivered: "border-ink bg-ink text-paper",
    Cancelled: "border-red-700 text-red-700",
  };
  return (
    <span className={cn("label-tracked inline-flex border px-2 py-1", styles[status] || styles.Pending)}>
      {t(`admin.status${status}`)}
    </span>
  );
}

function OrdersTab() {
  const { t, locale } = useLanguage();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const [withPromotions, setWithPromotions] = useState(false);
  const [pendingStatusChange, setPendingStatusChange] = useState(null);
  const [statusChangeError, setStatusChangeError] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");

  const fetchOrders = React.useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const { data } = await api.get("/orders", { params: withPromotions ? { withPromotions: true } : {} });
      setOrders(data.orders || []);
    } catch (err) {
      console.error("Error fetching orders:", err);
      setError(locale === "ar" ? "فشل تحميل الطلبات" : "Failed to load orders.");
    } finally {
      setLoading(false);
    }
  }, [locale, withPromotions]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const updateStatus = (order, status) => {
    if (status === order.status) return;
    setStatusChangeError("");
    setPendingStatusChange({ order, status });
  };

  const confirmStatusChange = async () => {
    if (!pendingStatusChange) return;
    const { order, status } = pendingStatusChange;
    try {
      setUpdatingId(order._id);
      const { data } = await api.put(`/admin/orders/${order._id}/status`, { status });
      setOrders((prev) => prev.map((o) => (o._id === order._id ? { ...o, ...data.order, status } : o)));
      setPendingStatusChange(null);
    } catch (err) {
      console.error("Error updating order status:", err);
      setStatusChangeError(err.response?.data?.message || (locale === "ar" ? "فشل تحديث حالة الطلب" : "Failed to update order status."));
    } finally {
      setUpdatingId(null);
    }
  };

  const toggleExpand = (orderId) => {
    setExpandedOrderId((prev) => (prev === orderId ? null : orderId));
  };

  const downloadUndeliveredOrders = async () => {
    setDownloading(true);
    setDownloadError("");
    try {
      // Fetch without the current promotions-only filter so the export always includes every order.
      const { data } = await api.get("/orders");
      const undeliveredOrders = (data.orders || []).filter((order) => order.status !== "Delivered");
      const headers = locale === "ar"
        ? ["رقم الطلب", "تاريخ الطلب", "الحالة", "اسم العميل", "البريد الإلكتروني", "رقم الهاتف", "رقم واتساب", "المدينة", "العنوان", "المنتجات", "عدد القطع", "قيمة المنتجات", "الخصم", "الشحن", "الإجمالي", "طريقة الدفع", "حالة الدفع", "المسوق", "العروض المطبقة"]
        : ["Order ID", "Order date", "Status", "Customer name", "Email", "Phone", "WhatsApp", "City", "Address", "Products", "Item count", "Subtotal", "Discount", "Shipping", "Order total", "Payment method", "Payment status", "Marketer", "Applied offers"];
      const rows = undeliveredOrders.map((order) => {
        const products = (order.items || []).map((item) => {
          const freeItems = (item.freeItems || []).map((freeItem) => `${freeItem.quantity}x ${freeItem.name}${freeItem.volumeMl ? ` ${freeItem.volumeMl}ml` : ""} (${locale === "ar" ? "مجاني" : "free"})`);
          return [`${item.quantity}x ${item.name}${item.volumeMl ? ` ${item.volumeMl}ml` : ""}`, ...freeItems].join(" + ");
        }).join(" | ");
        const itemCount = (order.items || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0);
        const statusLabel = t(`admin.status${order.status}`) || order.status;
        const paymentMethod = order.paymentMethod === "COD" ? (locale === "ar" ? "الدفع عند الاستلام" : "Cash on delivery") : order.paymentMethod;
        const paymentStatus = t(`admin.status${order.paymentStatus}`) || order.paymentStatus;
        const marketer = order.affiliateId?.name || order.affiliateId?.email || (locale === "ar" ? "عميل مباشر" : "Direct customer");
        const appliedOffers = (order.appliedPromotions || []).map((promotion) => `${promotion.name}: ${promotion.ruleDescription}`).join(" | ");
        return [
          String(order._id || "").slice(-8),
          order.createdAt ? new Date(order.createdAt).toLocaleString(locale === "ar" ? "ar-EG" : "en-GB") : "",
          statusLabel,
          order.shippingDetails?.name || order.customerId?.name || "",
          order.customerId?.email || "",
          order.shippingDetails?.phone || "",
          order.shippingDetails?.whatsappNumber || "",
          order.shippingDetails?.city || "",
          order.shippingDetails?.address || "",
          products,
          itemCount,
          Number(order.subtotal || 0).toFixed(2),
          Number(order.totalDiscount || 0).toFixed(2),
          Number(order.shippingCost || 0).toFixed(2),
          Number(order.totalOrderPrice || 0).toFixed(2),
          paymentMethod,
          paymentStatus,
          marketer,
          appliedOffers,
        ];
      });
      const csv = `\uFEFF${[headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `serb-undelivered-orders-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Error downloading undelivered orders:", err);
      setDownloadError(err.response?.data?.message || (locale === "ar" ? "تعذر تحميل الطلبات. حاول مرة أخرى." : "Could not download orders. Please try again."));
    } finally {
      setDownloading(false);
    }
  };

  const downloadOrdersButton = (
    <button type="button" onClick={downloadUndeliveredOrders} disabled={downloading} className="inline-flex items-center justify-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-paper transition hover:bg-ink/85 disabled:cursor-wait disabled:opacity-60">
      <Download size={16} />
      {downloading ? (locale === "ar" ? "جارٍ تجهيز الملف..." : "Preparing file...") : (locale === "ar" ? "تحميل الطلبات" : "Download orders")}
    </button>
  );

  if (loading) {
    return (
      <div className="network-layer py-8 text-center text-sm text-slate animate-pulse">
        {locale === "ar" ? "جاري تحميل الطلبات..." : "Loading orders..."}
      </div>
    );
  }

  if (error) {
    return (
      <div className="network-layer border-red-200 bg-red-50/85 py-8 p-4 text-center text-sm font-medium text-red-700">
        {error}
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:items-end">{downloadOrdersButton}{downloadError && <p role="alert" className="text-sm text-red-700">{downloadError}</p>}</div>
      <label className="network-layer-soft flex items-center gap-2 p-4 text-sm text-slate">
        <input type="checkbox" checked={withPromotions} onChange={(event) => setWithPromotions(event.target.checked)} />
        {locale === "ar" ? "الطلبات التي تحتوي على عروض فقط" : "Orders with promotions"}
      </label>
      <p className="network-layer p-8 text-center text-sm text-slate">
        {locale === "ar" ? "لا توجد طلبات مطابقة." : "No matching orders."}
      </p>
      </div>
    );
  }

  return (
    <>
    <div className="mb-4 flex flex-col gap-2 sm:items-end">{downloadOrdersButton}{downloadError && <p role="alert" className="text-sm text-red-700">{downloadError}</p>}</div>
    <label className="network-layer-soft mb-4 flex items-center gap-2 p-4 text-sm text-slate">
      <input type="checkbox" checked={withPromotions} onChange={(event) => setWithPromotions(event.target.checked)} />
      {locale === "ar" ? "الطلبات التي تحتوي على عروض فقط" : "Orders with promotions"}
    </label>
    <div className="network-layer overflow-hidden">
    <div className="overflow-x-auto">
      <table className="w-full min-w-[880px] text-start">
        <thead>
          <tr className="border-b border-line bg-[#f1efeb]/80">
            <th className="w-10 px-4 py-3"></th>
            <th className="label-tracked px-4 py-3 text-start text-slate">{t("admin.orderId")}</th>
            <th className="label-tracked px-4 py-3 text-start text-slate">{t("admin.customer")}</th>
            <th className="label-tracked px-4 py-3 text-start text-slate">{t("admin.date")}</th>
            <th className="label-tracked px-4 py-3 text-start text-slate">{t("admin.items")}</th>
            <th className="label-tracked px-4 py-3 text-start text-slate">{t("admin.total")}</th>
            <th className="label-tracked px-4 py-3 text-start text-slate">{t("admin.status")}</th>
            <th className="label-tracked px-4 py-3 text-start text-slate">{t("admin.updateStatus")}</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => {
            const isExpanded = expandedOrderId === order._id;
            const itemCount = (order.items || []).reduce((sum, i) => sum + i.quantity, 0);

            return (
              <React.Fragment key={order._id}>
                <tr className="border-b border-line bg-white/45 last:border-0 hover:bg-white/80 transition-colors">
                  <td className="px-4 py-3">
                    <button onClick={() => toggleExpand(order._id)} className="text-slate hover:text-ink">
                      {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-sm font-medium text-ink">
                    #{String(order._id).slice(-8)}
                    {order.appliedPromotions?.length > 0 && <span className="ms-2 bg-accent px-1.5 py-0.5 text-[10px] font-bold text-ink">{locale === "ar" ? "عرض" : "OFFER"}</span>}
                  </td>
                  <td className="px-4 py-3 text-sm text-ink">
                    {order.customerId?.name || order.customerId?.email || order.shippingDetails?.name || (locale === "ar" ? "طلب زائر" : "Guest order")}
                  </td>
                  <td className="px-4 py-3 text-sm text-slate">
                    {new Date(order.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-sm text-slate">{itemCount}</td>
                  <td className="px-4 py-3 text-sm font-semibold text-ink">
                    {formatPrice(order.totalOrderPrice, locale, t("common.currency"))}
                  </td>
                  <td className="px-4 py-3">
                    <OrderStatusBadge status={order.status} t={t} />
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={order.status}
                      disabled={updatingId === order._id}
                      onChange={(e) => updateStatus(order, e.target.value)}
                      className="border border-line bg-paper px-2.5 py-1.5 text-xs text-ink focus:border-ink disabled:opacity-50"
                    >
                      {ORDER_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {t(`admin.status${status}`)}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>

                {isExpanded && (
                  <tr className="bg-paper-dim/30 border-b border-line">
                    <td colSpan="8" className="px-14 py-4">
                      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 text-sm">
                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                          {[
                            [locale === "ar" ? "مصدر الطلب" : "Order source", order.affiliateId ? (locale === "ar" ? `مسوق · ${order.affiliateId.name || order.affiliateId.email}` : `Affiliate · ${order.affiliateId.name || order.affiliateId.email}`) : (locale === "ar" ? "عميل مباشر" : "Direct customer")],
                            [locale === "ar" ? "خصم العميل" : "Customer discount", formatPrice(order.totalDiscount || 0, locale, t("common.currency"))],
                            [locale === "ar" ? "عمولة المسوق" : "Affiliate commission", formatPrice(order.totalAffiliateCommission || 0, locale, t("common.currency"))],
                            [locale === "ar" ? "الدفع" : "Payment", `${order.paymentMethod} · ${order.paymentStatus}`],
                          ].map(([label, value]) => <div key={label} className="rounded-xl border border-line bg-white/70 p-3 sm:p-4">
                            <p className="text-[11px] font-semibold text-slate">{label}</p><p className="mt-1 break-words text-sm font-semibold text-ink">{value}</p>
                          </div>)}
                        </div>
                        <div className="rounded-xl border border-line bg-white/70 p-4">
                          <h3 className="text-xs font-bold text-ink">{locale === "ar" ? "بيانات الشحن" : "Shipping details"}</h3>
                          <div className="mt-2 grid gap-x-5 gap-y-1 text-xs leading-6 text-slate sm:grid-cols-2">
                            <p>{locale === "ar" ? "الاسم" : "Name"}: <span className="font-medium text-ink">{order.shippingDetails?.name || "—"}</span></p>
                            <p>{locale === "ar" ? "الهاتف" : "Phone"}: <span className="font-medium text-ink">{order.shippingDetails?.phone || "—"}</span></p>
                            {order.shippingDetails?.whatsappNumber && <p>{locale === "ar" ? "واتساب" : "WhatsApp"}: <a className="font-medium text-ink underline underline-offset-2" href={whatsappHref(order.shippingDetails.whatsappNumber)} target="_blank" rel="noreferrer">{order.shippingDetails.whatsappNumber}</a></p>}
                            <p className="sm:col-span-2">{locale === "ar" ? "العنوان" : "Address"}: <span className="font-medium text-ink">{[order.shippingDetails?.address, order.shippingDetails?.city].filter(Boolean).join(" · ") || "—"}</span></p>
                          </div>
                        </div>
                        <section>
                          <h3 className="mb-2 text-xs font-bold text-ink">{locale === "ar" ? "المنتجات" : "Products"} <span className="font-normal text-slate">({itemCount})</span></h3>
                          <ul className="grid gap-3">
                            {(order.items || []).map((item, idx) => (
                              <li key={idx} className="rounded-xl border border-line bg-white/75 p-3 sm:p-4">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <p className="break-words text-sm font-semibold leading-6 text-ink">{item.name}</p>
                                    <p className="mt-0.5 text-xs text-slate">{item.volumeMl ? `${item.volumeMl} ml · ` : ""}{locale === "ar" ? "الكمية" : "Quantity"}: {item.quantity}</p>
                                  </div>
                                  <p className="shrink-0 text-xs font-semibold text-ink">{locale === "ar" ? "سعر العطر" : "Perfume"} · {formatPrice(item.price, locale, t("common.currency"))}</p>
                                </div>
                                {item.giftBox?.giftBoxId && <div className="mt-3 flex items-center gap-3 rounded-lg border border-accent/30 bg-accent/5 p-2.5">
                                  {item.giftBox.imageUrl && <img src={resolveMediaUrl(item.giftBox.imageUrl, api.defaults.baseURL)} alt={item.giftBox.name} className="h-14 w-14 shrink-0 rounded-md object-cover" />}
                                  <div className="min-w-0"><p className="text-[11px] font-semibold text-slate">{locale === "ar" ? "إضافة اختيارية · علبة هدية" : "Optional addition · Gift box"}</p><p className="mt-0.5 break-words text-sm font-semibold text-ink">{item.giftBox.name}</p></div>
                                  <p className="ms-auto shrink-0 text-xs font-semibold text-ink">{formatPrice(item.giftBox.price, locale, t("common.currency"))}</p>
                                </div>}
                              </li>
                            ))}
                          </ul>
                        </section>
                        {order.appliedPromotions?.length > 0 && <section className="rounded-xl border border-accent/40 bg-accent/10 p-4"><h3 className="mb-2 text-xs font-bold text-ink">{locale === "ar" ? "العروض المطبقة" : "Applied offers"}</h3><ul className="space-y-2">{order.appliedPromotions.map((promotion, promotionIndex) => <li key={`${promotion.promotionId || promotion.name}-${promotionIndex}`} className="rounded-lg bg-white/60 p-3 text-xs leading-5"><p className="font-semibold text-ink">{promotion.name}</p><p className="text-slate">{promotion.ruleDescription}</p><p className="mt-1 font-semibold text-accent-deep">−{formatPrice(promotion.discountAmount || 0, locale, t("common.currency"))}</p>{promotion.freeItems?.length > 0 && <p className="mt-1 text-slate">{locale === "ar" ? "قطع مجانية" : "Free items"}: {promotion.freeItems.map((entry) => `${entry.quantity}× ${entry.name} ${entry.volumeMl || ""} ml`).join(" · ")}</p>}</li>)}</ul></section>}
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
    </div>
    {pendingStatusChange && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/55 px-4 py-6 backdrop-blur-[2px]" onClick={() => { if (!updatingId) setPendingStatusChange(null); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="order-status-dialog-title" dir={locale === "ar" ? "rtl" : "ltr"} onClick={(event) => event.stopPropagation()} className="network-layer-soft w-full max-w-md border border-line bg-paper p-5 shadow-2xl sm:p-7">
        <div className="mb-5 flex items-start gap-3 border-b border-line pb-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent/20 text-accent-deep"><Package size={20} /></span>
          <div className="min-w-0 flex-1">
            <h2 id="order-status-dialog-title" className="font-display text-lg font-bold text-ink">{locale === "ar" ? "تأكيد تحديث حالة الطلب" : "Confirm order status update"}</h2>
            <p className="mt-1 text-xs text-slate">{locale === "ar" ? `الطلب #${String(pendingStatusChange.order._id).slice(-8)}` : `Order #${String(pendingStatusChange.order._id).slice(-8)}`}</p>
          </div>
          <button type="button" aria-label={locale === "ar" ? "إغلاق" : "Close"} disabled={Boolean(updatingId)} onClick={() => setPendingStatusChange(null)} className="rounded-full p-2 text-slate transition hover:bg-paper-dim hover:text-ink disabled:opacity-50"><X size={18} /></button>
        </div>
        <p className="text-sm leading-7 text-ink">
          {locale === "ar" ? "هل تريد تغيير حالة الطلب من" : "Change this order from"}{" "}
          <span className="font-semibold">{t(`admin.status${pendingStatusChange.order.status}`)}</span>{" "}
          {locale === "ar" ? "إلى" : "to"}{" "}
          <span className="font-semibold">{t(`admin.status${pendingStatusChange.status}`)}</span>؟
        </p>
        {pendingStatusChange.status === "Cancelled" && <p className="mt-3 border-s-2 border-accent bg-paper-dim/70 px-3 py-2 text-xs leading-6 text-slate">{locale === "ar" ? "سيتم إلغاء الطلب وإعادة الكميات إلى المخزون." : "The order will be cancelled and its quantities returned to stock."}</p>}
        {statusChangeError && <p role="alert" className="mt-4 border border-red-200 bg-red-50 px-3 py-2 text-sm leading-6 text-red-700">{statusChangeError}</p>}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" disabled={Boolean(updatingId)} onClick={() => setPendingStatusChange(null)} className="border border-line px-5 py-3 text-sm font-semibold text-ink transition hover:bg-paper-dim disabled:opacity-50">{locale === "ar" ? "رجوع" : "Keep current status"}</button>
          <button type="button" disabled={Boolean(updatingId)} onClick={confirmStatusChange} className="inline-flex items-center justify-center gap-2 bg-ink px-5 py-3 text-sm font-semibold text-paper transition hover:bg-ink/85 disabled:opacity-50">
            {updatingId ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-paper/40 border-t-paper" /> : <Check size={17} />}
            {updatingId ? (locale === "ar" ? "جارٍ الحفظ..." : "Saving...") : (locale === "ar" ? "تأكيد التغيير" : "Confirm change")}
          </button>
        </div>
      </section>
    </div>}
    </>
  );
}
function AffiliateRequestsTab() {
  const { t, locale } = useLanguage();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [decisions, setDecisions] = useState({});
  const [expandedId, setExpandedId] = useState(null);

  const fetchApplications = async () => {
    try {
      setLoading(true);
      setError("");
      // status=Pending is the fix: without it, the backend returns every
      // application ever submitted (Approved + Rejected included), which
      // is why decided applications kept reappearing after a refresh —
      // they were never actually gone, just filtered out of local state
      // until the next fetch pulled them back in.
      const response = await api.get("/admin/applications", { params: { status: "Pending" } });
      setApplications(response.data.applications || response.data || []);
    } catch (err) {
      console.error("Error fetching applications:", err);
      setError(locale === "ar" ? "فشل في تحميل طلبات المسوقين" : "Failed to load affiliate applications.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
  }, []);

  const handleDecision = async (id, decision) => {
  try {
    setDecisions((prev) => ({ ...prev, [id]: decision }));
    await api.put(`/admin/applications/${id}/${decision === "approved" ? "approve" : "reject"}`);
    setTimeout(() => {
      setApplications((prev) => prev.filter((app) => app._id !== id && app.id !== id));
      setExpandedId((prev) => (prev === id ? null : prev));
    }, 900);
  } catch (err) {
    console.error("Error saving decision:", err);
    // FIX: surface the real backend message instead of a generic alert —
    // this is the only way to actually diagnose why approve is failing.
    const realMessage = err.response?.data?.message || err.message || "Unknown error";
    alert(locale === "ar" ? `فشل حفظ القرار: ${realMessage}` : `Error saving decision: ${realMessage}`);
    setDecisions((prev) => ({ ...prev, [id]: null }));
  }
};

  const toggleExpand = (id) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  if (loading) {
    return (
      <div className="py-8 text-center text-sm text-slate animate-pulse">
        {locale === "ar" ? "جاري تحميل الطلبات..." : "Loading applications..."}
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-8 text-center text-sm font-medium text-red-700 bg-red-50 border border-red-200 p-4">
        {error}
      </div>
    );
  }

  if (applications.length === 0) {
    return (
      <p className="border border-dashed border-line p-8 text-center text-sm text-slate">
        {t("admin.noApplicants")}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {applications.map((app) => {
        const appId = app._id || app.id;
        const decision = decisions[appId];
        const isExpanded = expandedId === appId;

        // userId comes back populated from the backend as an object
        // ({ name, email, role }), not flat fields on the application
        // itself — this is what was making the name/email show blank.
        const applicantName = app.userId?.name || app.name || (locale === "ar" ? "بدون اسم" : "No name on file");
        const applicantEmail = app.userId?.email || app.email || "-";

        return (
          <div
            key={appId}
            className={cn(
              "border border-line transition-opacity",
              decision && "opacity-50"
            )}
          >
            <div
              role="button"
              tabIndex={0}
              onClick={() => toggleExpand(appId)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") toggleExpand(appId);
              }}
              className="flex w-full cursor-pointer flex-col gap-4 p-5 text-start sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-ink">{applicantName}</h3>
                  <span className="label-tracked border border-line px-2 py-0.5 text-slate">
                    {app.customCodeRequested || app.proposedCode}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate">{applicantEmail}</p>
                <p className="mt-1 text-xs text-slate-light">
                  {t("admin.appliedOn")}: {new Date(app.createdAt).toLocaleDateString()}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2" onClick={(e) => e.stopPropagation()}>
                {decision ? (
                  <span
                    className={cn(
                      "label-tracked flex items-center gap-1.5 px-2 py-1",
                      decision === "approved" ? "text-ink" : "text-red-700"
                    )}
                  >
                    {decision === "approved" ? (
                      <>
                        <Check size={13} strokeWidth={2.5} /> {t("admin.approved")}
                      </>
                    ) : (
                      <>
                        <X size={13} strokeWidth={2.5} /> {t("admin.rejected")}
                      </>
                    )}
                  </span>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleDecision(appId, "rejected")}
                      className="flex items-center gap-1.5 border border-line px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-red-700 hover:text-red-700"
                    >
                      <X size={14} strokeWidth={2} /> {t("admin.reject")}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision(appId, "approved")}
                      className="flex items-center gap-1.5 bg-ink px-3.5 py-2 text-xs font-semibold text-paper transition-opacity hover:opacity-85"
                    >
                      <Check size={14} strokeWidth={2} /> {t("admin.approve")}
                    </button>
                  </>
                )}
                {isExpanded ? (
                  <ChevronUp size={18} className="text-slate" />
                ) : (
                  <ChevronDown size={18} className="text-slate" />
                )}
              </div>
            </div>

            {isExpanded && (
              <div className="border-t border-line bg-paper-dim/40 px-5 py-4">
                <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                  <div>
                    <span className="text-slate text-xs font-bold uppercase tracking-wider block mb-1">
                      {locale === "ar" ? "الاسم الكامل" : "Full Name"}
                    </span>
                    <span className="font-medium text-ink">{applicantName}</span>
                  </div>
                  <div>
                    <span className="text-slate text-xs font-bold uppercase tracking-wider block mb-1">
                      {locale === "ar" ? "البريد الإلكتروني" : "Email"}
                    </span>
                    <span className="font-medium text-ink">{applicantEmail}</span>
                  </div>
                  <div>
                    <span className="text-slate text-xs font-bold uppercase tracking-wider block mb-1">
                      {t("affiliate.phone")}
                    </span>
                    <span className="font-medium text-ink">{app.phoneNumber || "-"}</span>
                  </div>
                  <div>
                    <span className="text-slate text-xs font-bold uppercase tracking-wider block mb-1">
                      {t("affiliate.proposedCode")}
                    </span>
                    <span className="font-medium text-ink">{app.customCodeRequested || "-"}</span>
                  </div>
                  <div>
                    <span className="text-slate text-xs font-bold uppercase tracking-wider block mb-1">
                      {t("affiliate.paymentInfo")}
                    </span>
                    <span className="font-medium text-ink">{app.preferredPaymentMethod || "-"}</span>
                  </div>
                  <div>
                    <span className="text-slate text-xs font-bold uppercase tracking-wider block mb-1">
                      {locale === "ar" ? "رقم الحساب / المحفظة" : "Payment Account Number"}
                    </span>
                    <span className="font-medium text-ink">{app.paymentAccountNumber || "-"}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-slate text-xs font-bold uppercase tracking-wider block mb-1">
                      {locale === "ar" ? "روابط التواصل الاجتماعي" : "Social / Audience Links"}
                    </span>
                    {Array.isArray(app.socialMediaLinks) && app.socialMediaLinks.length > 0 ? (
                      <ul className="mt-1 flex flex-col gap-1">
                        {app.socialMediaLinks.map((link, idx) => (
                          <li key={idx} className="font-medium text-ink break-all">
                            {link}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span className="font-medium text-ink">-</span>
                    )}
                  </div>
                  <div>
                    <span className="text-slate text-xs font-bold uppercase tracking-wider block mb-1">
                      {locale === "ar" ? "حالة الطلب" : "Status"}
                    </span>
                    <span className="font-medium text-ink">{app.status || "-"}</span>
                  </div>
                  <div>
                    <span className="text-slate text-xs font-bold uppercase tracking-wider block mb-1">
                      {t("admin.appliedOn")}
                    </span>
                    <span className="font-medium text-ink">
                      {new Date(app.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function UserDetailModal({ userId, onClose }) {
  const { t, locale } = useLanguage();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const fetchDetail = async () => {
      try {
        setLoading(true);
        setError("");
        const { data } = await api.get(`/admin/users/${userId}`);
        if (!cancelled) setDetail(data);
      } catch (err) {
        console.error("Error fetching user detail:", err);
        if (!cancelled) setError(locale === "ar" ? "فشل تحميل بيانات المستخدم" : "Failed to load user details.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchDetail();
    return () => {
      cancelled = true;
    };
  }, [userId, locale]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 px-4" onClick={onClose}>
      <div
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto border border-line bg-paper p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line pb-3">
          <h3 className="font-display text-lg font-bold tracking-tightest text-ink">
            {locale === "ar" ? "بيانات المستخدم" : "User Details"}
          </h3>
          <button onClick={onClose} className="text-slate hover:text-ink">
            <X size={20} />
          </button>
        </div>

        {loading && (
          <div className="py-10 text-center text-sm text-slate animate-pulse">
            {locale === "ar" ? "جاري التحميل..." : "Loading..."}
          </div>
        )}

        {error && (
          <div className="mt-4 border border-red-700 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {error}
          </div>
        )}

        {!loading && !error && detail && (
          <div className="mt-4 flex flex-col gap-4 text-sm">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <span className="text-slate text-xs font-bold uppercase tracking-wider block mb-1">
                  {t("managerDashboard.fullName")}
                </span>
                <span className="font-medium text-ink">{detail.user.name}</span>
              </div>
              <div>
                <span className="text-slate text-xs font-bold uppercase tracking-wider block mb-1">
                  {t("managerDashboard.email")}
                </span>
                <span className="font-medium text-ink">{detail.user.email}</span>
              </div>
              <div>
                <span className="text-slate text-xs font-bold uppercase tracking-wider block mb-1">
                  {t("managerDashboard.role")}
                </span>
                <span className="font-medium text-ink">{detail.user.role}</span>
              </div>
              <div>
                <span className="text-slate text-xs font-bold uppercase tracking-wider block mb-1">
                  {t("managerDashboard.status")}
                </span>
                <span className="font-medium text-ink">{detail.user.status}</span>
              </div>
              <div>
                <span className="text-slate text-xs font-bold uppercase tracking-wider block mb-1">
                  {locale === "ar" ? "تاريخ الانضمام" : "Joined"}
                </span>
                <span className="font-medium text-ink">
                  {new Date(detail.user.createdAt).toLocaleDateString()}
                </span>
              </div>
              <div>
                <span className="text-slate text-xs font-bold uppercase tracking-wider block mb-1">
                  {locale === "ar" ? "عدد الطلبات" : "Order Count"}
                </span>
                <span className="font-medium text-ink">{detail.orderCount}</span>
              </div>
            </div>

            {detail.affiliateProfile && (
              <div className="border-t border-line pt-4">
                <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-accent-deep">
                  {locale === "ar" ? "بيانات المسوق" : "Affiliate Details"}
                </h4>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <span className="text-slate text-xs font-bold uppercase tracking-wider block mb-1">
                      {t("affiliate.proposedCode")}
                    </span>
                    <span className="font-medium text-ink">{detail.affiliateProfile.customCode}</span>
                  </div>
                  <div>
                    <span className="text-slate text-xs font-bold uppercase tracking-wider block mb-1">
                      {t("affiliate.phone")}
                    </span>
                    <span className="font-medium text-ink">{detail.affiliateProfile.phoneNumber}</span>
                  </div>
                  <div>
                    <span className="text-slate text-xs font-bold uppercase tracking-wider block mb-1">
                      {t("affiliate.paymentInfo")}
                    </span>
                    <span className="font-medium text-ink">{detail.affiliateProfile.preferredPaymentMethod}</span>
                  </div>
                  <div>
                    <span className="text-slate text-xs font-bold uppercase tracking-wider block mb-1">
                      {locale === "ar" ? "رقم الحساب / المحفظة" : "Payment Account Number"}
                    </span>
                    <span className="font-medium text-ink">{detail.affiliateProfile.paymentAccountNumber}</span>
                  </div>
                  <div>
                    <span className="text-slate text-xs font-bold uppercase tracking-wider block mb-1">
                      {locale === "ar" ? "الرصيد قيد الانتظار" : "Pending Balance"}
                    </span>
                    <span className="font-medium text-ink">
                      {formatPrice(detail.affiliateProfile.pendingBalance, locale, t("common.currency"))}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate text-xs font-bold uppercase tracking-wider block mb-1">
                      {t("affiliateDashboard.withdrawableBalance")}
                    </span>
                    <span className="font-medium text-ink">
                      {formatPrice(detail.affiliateProfile.withdrawableBalance, locale, t("common.currency"))}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {detail.orders && detail.orders.length > 0 && (
              <div className="border-t border-line pt-4">
                <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate">
                  {locale === "ar" ? "آخر الطلبات" : "Recent Orders"}
                </h4>
                <ul className="flex flex-col gap-2">
                  {detail.orders.slice(0, 5).map((order) => (
                    <li
                      key={order._id}
                      className="flex items-center justify-between border border-line px-3 py-2"
                    >
                      <span className="text-xs text-slate">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </span>
                      <span className="text-xs font-semibold text-ink">
                        {formatPrice(order.totalOrderPrice, locale, t("common.currency"))}
                      </span>
                      <span className="text-xs text-slate">{order.status}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function UsersManagementTab() {
  const { t } = useLanguage();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState(null);
  const [selectedUserId, setSelectedUserId] = useState(null);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError("");
      const response = await api.get("/admin/users");
      if (response.data && response.data.users) {
        setUsers(response.data.users);
      }
    } catch (err) {
      console.error("Error fetching users:", err);
      setError(t("managerDashboard.errorUsers"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleToggleStatus = async (userId, currentStatus) => {
    const nextStatus = currentStatus === "suspended" ? "active" : "suspended";
    try {
      setActionLoading(userId);
      await api.put(`/admin/users/${userId}/status`, { status: nextStatus });
      setUsers((prevUsers) =>
        prevUsers.map((user) => (user._id === userId ? { ...user, status: nextStatus } : user))
      );
    } catch (err) {
      console.error("Error updating user status:", err);
      alert(t("managerDashboard.statusError"));
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="py-8 text-center text-sm text-slate animate-pulse">
        {t("managerDashboard.loadingUsers")}
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-8 text-center text-sm font-medium text-red-700 bg-red-50 border border-red-200 p-4">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="overflow-x-auto border border-line bg-paper">
        <table className="w-full text-start text-sm">
          <thead>
            <tr className="border-b border-line bg-paper-dim text-xs font-semibold uppercase tracking-wider text-slate">
              <th className="px-4 py-3 text-start">{t("managerDashboard.fullName")}</th>
              <th className="px-4 py-3 text-start">{t("managerDashboard.email")}</th>
              <th className="px-4 py-3 text-start">{t("managerDashboard.role")}</th>
              <th className="px-4 py-3 text-start">{t("managerDashboard.affiliateCode")}</th>
              <th className="px-4 py-3 text-start">{t("managerDashboard.totalSales")}</th>
              <th className="px-4 py-3 text-start">{t("managerDashboard.status")}</th>
              <th className="px-4 py-3 text-center">{t("managerDashboard.actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((user) => (
              <tr key={user._id} className="hover:bg-paper-dim/40 transition-colors">
                <td className="whitespace-nowrap px-4 py-3.5 font-medium text-ink">
                  <button
                    type="button"
                    onClick={() => setSelectedUserId(user._id)}
                    className="underline decoration-dotted underline-offset-2 hover:text-accent-deep"
                  >
                    {user.name}
                  </button>
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-slate">{user.email}</td>
                <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                  <span className="inline-flex rounded-full bg-slate/10 px-2.5 py-0.5 font-semibold text-slate">
                    {user.role}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-sm font-mono text-ink">
                  {user.code || "—"}
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-slate">
                  {user.role === "Affiliate" ? `${user.totalSales || 0} EGP` : "—"}
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 font-semibold ${
                      user.status === "suspended" ? "bg-red-100 text-red-800" : "bg-green-100 text-green-800"
                    }`}
                  >
                    {user.status === "suspended" ? t("managerDashboard.suspended") : t("managerDashboard.active")}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-center text-xs">
                  {user.role === "Manager" ? (
                    <span className="text-slate-light italic">🔒 {t("managerDashboard.active")}</span>
                  ) : (
                    <button
                      onClick={() => handleToggleStatus(user._id, user.status)}
                      disabled={actionLoading === user._id}
                      className={`min-w-[90px] border px-2.5 py-1 font-semibold transition-colors disabled:opacity-50 ${
                        user.status === "suspended"
                          ? "border-green-700 bg-paper text-green-700 hover:bg-green-50"
                          : "border-red-700 bg-paper text-red-700 hover:bg-red-50"
                      }`}
                    >
                      {actionLoading === user._id
                        ? "..."
                        : user.status === "suspended"
                        ? t("managerDashboard.activate")
                        : t("managerDashboard.suspend")}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedUserId && (
        <UserDetailModal userId={selectedUserId} onClose={() => setSelectedUserId(null)} />
      )}
    </div>
  );
}
const TOPS_SIZE_GUIDE_URL = "/The-Upper-Body.jpg";
const PANTS_SIZE_GUIDE_URL = "/The-Lower-Body.jpg";

const PRODUCT_TYPE_OPTIONS = [
  { value: "men", labelEn: "Men", labelAr: "رجالي" },
  { value: "women", labelEn: "Women", labelAr: "نسائي" },
  { value: "unisex", labelEn: "Unisex", labelAr: "للجنسين" },
];

const TOPS_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const PANTS_SIZES = ["32", "34", "36", "38", "40", "42"];

function getSizeScaleForType(productType) {
  return productType === "pants" ? PANTS_SIZES : TOPS_SIZES;
}

function getSizeGuideUrlForType(productType) {
  return productType === "pants" ? PANTS_SIZE_GUIDE_URL : TOPS_SIZE_GUIDE_URL;
}

function buildEmptyStockState(sizeScale) {
  return sizeScale.reduce((acc, size) => {
    acc[size] = "";
    return acc;
  }, {});
}

function ProductForm({ initialData = null, onSave, onCancel }) {
  const { locale, t } = useLanguage();
  const [allCollections, setAllCollections] = useState([]);
  const [giftBoxes, setGiftBoxes] = useState([]);

  useEffect(() => {
    async function fetchCollections() {
      try {
        const { data } = await api.get("/collections");
        setAllCollections(data?.data?.collections || []);
      } catch (e) {
        console.error("Failed to fetch collections", e);
      }
    }
    fetchCollections();
    api.get("/gift-boxes").then(({ data }) => setGiftBoxes(data.giftBoxes || [])).catch((error) => console.error("Failed to fetch gift boxes", error));
  }, []);

  const [form, setForm] = useState({
    nameEn: initialData?.nameEn || "",
    nameAr: initialData?.nameAr || "",
    brand: initialData?.brand || "",
    gender: initialData?.gender || "unisex",
    concentration: initialData?.concentration || "EDP",
    descriptionEn: initialData?.descEn || "",
    descriptionAr: initialData?.descAr || "",
    productType: initialData?.category || "t-shirt",
    price: initialData?.price || "",
    compareAtPrice: initialData?.compareAtPrice || "",
    shippingCost: initialData?.shippingCost ?? "",
    baseProfitPerPiece: initialData?.baseProfitPerPiece || "",
    affiliateCommission: initialData?.affiliateCommission || "",
    productDiscount: initialData?.productDiscount || "",
    longevity: initialData?.longevity || "",
    sillage: initialData?.sillage || "",
    collections: initialData?.collections || [],
  });

  const [imageFiles, setImageFiles] = useState([]);
  const [fragranceFamily, setFragranceFamily] = useState(initialData?.fragranceFamily || []);
  const [notes, setNotes] = useState(initialData?.notes || { top: [], middle: [], base: [] });
  const [noteDrafts, setNoteDrafts] = useState({ top: "", middle: "", base: "" });
  const [season, setSeason] = useState(initialData?.season || []);
  const [variants, setVariants] = useState(initialData?.variants?.length ? initialData.variants.map((variant) => ({
    ...variant,
    giftBox: variant.giftBox?._id || variant.giftBox || initialData.giftBox?._id || initialData.giftBox || "",
    price: variant.compareAtPrice ?? (initialData.compareAtPrice > variant.price ? initialData.compareAtPrice : variant.price),
    salePrice: variant.compareAtPrice != null || initialData.compareAtPrice > variant.price ? variant.price : "",
  })) : [{ volumeMl: "", price: "", salePrice: "", giftBox: "", stock: 0 }]);
  const [sizeScale, setSizeScale] = useState(getSizeScaleForType(form.productType));
  const [bulkMode, setBulkMode] = useState(true);
  const [bulkQuantity, setBulkQuantity] = useState("");
  const [stockBySize, setStockBySize] = useState(() => {
    if (initialData?.stockBySize) {
      return { ...buildEmptyStockState(getSizeScaleForType(initialData.category || "t-shirt")), ...initialData.stockBySize };
    }
    return buildEmptyStockState(getSizeScaleForType("t-shirt"));
  });
  const [trackStockByColor, setTrackStockByColor] = useState(Boolean(initialData?.stockByVariant && Object.keys(initialData.stockByVariant).length));
  const [stockByVariant, setStockByVariant] = useState(() => ({ ...(initialData?.stockByVariant || {}) }));
  const [selectedColors, setSelectedColors] = useState(() => (initialData?.colors || []).map(normalizeColorOption));
  const [colorSearch, setColorSearch] = useState("");
  const [customColorName, setCustomColorName] = useState("");
  const [customColorHex, setCustomColorHex] = useState("#9CA3AF");
  const colorOptions = selectedColors.map(getColorKey);
  const filteredColors = CLOTHING_COLORS.filter((color) =>
    `${color.nameEn} ${color.nameAr} ${(color.aliases || []).join(" ")}`.toLocaleLowerCase().includes(colorSearch.trim().toLocaleLowerCase())
  );

  const [submitting, setSubmitting] = useState(false);
  const submitInFlight = useRef(false);
  const [submitError, setSubmitError] = useState(null);

  const handleProductTypeChange = (nextType) => {
    const nextScale = getSizeScaleForType(nextType);
    setSizeScale(nextScale);
    setStockBySize(buildEmptyStockState(nextScale));
    setStockByVariant({});
    setBulkQuantity("");
    setForm((prev) => ({ ...prev, productType: nextType }));
  };

  const handleFieldChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const toggleColor = (color) => {
    const normalized = normalizeColorOption(color);
    setSelectedColors((previous) => previous.some((selected) => getColorKey(selected) === getColorKey(normalized))
      ? previous.filter((selected) => getColorKey(selected) !== getColorKey(normalized))
      : [...previous, normalized]);
  };

  const addCustomColor = () => {
    const name = customColorName.trim() || colorSearch.trim();
    if (!name) return;
    const customColor = normalizeColorOption({ name, hex: customColorHex });
    setSelectedColors((previous) => previous.some((selected) => getColorKey(selected) === getColorKey(customColor))
      ? previous
      : [...previous, customColor]);
    setCustomColorName("");
    setColorSearch("");
  };

  const toggleCollection = (collectionId) => {
    setForm((prev) => {
      const nextCollections = prev.collections.includes(collectionId)
        ? prev.collections.filter(id => id !== collectionId)
        : [...prev.collections, collectionId];
      return { ...prev, collections: nextCollections };
    });
  };

  const handleBulkQuantityChange = (e) => {
    const value = e.target.value;
    setBulkQuantity(value);
    setStockBySize((prev) => {
      const next = { ...prev };
      sizeScale.forEach((size) => {
        next[size] = value;
      });
      return next;
    });
  };

  const handlePerSizeChange = (size) => (e) => {
    setStockBySize((prev) => ({ ...prev, [size]: e.target.value }));
  };

  const handleVariantStockChange = (size, color) => (event) => {
    setStockByVariant((previous) => ({ ...previous, [`${size}::${color}`]: event.target.value }));
  };

  const handleBulkModeToggle = (isBulk) => {
    setBulkMode(isBulk);
    if (isBulk) {
      setStockBySize((prev) => {
        const next = { ...prev };
        sizeScale.forEach((size) => {
          next[size] = bulkQuantity;
        });
        return next;
      });
    }
  };

  const resetForm = () => {
    const nextScale = getSizeScaleForType("t-shirt");
    setForm({
      nameEn: "", nameAr: "", descriptionEn: "", descriptionAr: "",
      productType: "t-shirt", price: "", compareAtPrice: "",
      shippingCost: "",
      baseProfitPerPiece: "", affiliateCommission: "", productDiscount: "", collections: []
    });
    setSelectedColors([]);
    setColorSearch("");
    setImageFiles([]);
    setSizeScale(nextScale);
    setStockBySize(buildEmptyStockState(nextScale));
    setStockByVariant({});
    setTrackStockByColor(false);
    setBulkMode(true);
    setBulkQuantity("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitInFlight.current) return;
    setSubmitError(null);

    if (!form.nameEn.trim() || !form.brand.trim() || !form.gender || !variants.length || variants.some((variant) => Number(variant.volumeMl) <= 0 || Number(variant.price) < 0 || Number(variant.stock) < 0 || (variant.salePrice !== "" && variant.salePrice != null && (Number(variant.salePrice) < 0 || Number(variant.salePrice) >= Number(variant.price))))) {
      setSubmitError(locale === "ar" ? "أدخل العلامة التجارية والاسم والجنس ومتغيرًا صالحًا واحدًا على الأقل." : "Enter a brand, name, gender, and at least one valid volume variant.");
      return;
    }

    if (!initialData && imageFiles.length === 0) {
      setSubmitError(locale === "ar" ? "يرجى اختيار صورة واحدة على الأقل للمنتج." : "Please choose at least one product image.");
      return;
    }



    const colorsPayload = selectedColors.map((color) => ({ name: color.nameEn, nameEn: color.nameEn, nameAr: color.nameAr, hex: color.hex || color.swatch }));
    if (trackStockByColor && (!colorsPayload.length || !sizeScale.length)) {
      setSubmitError(locale === "ar" ? "أضف أحجامًا عطرية صالحة لتحديد المخزون." : "Add valid perfume volumes to track stock.");
      return;
    }
    const stockByVariantPayload = trackStockByColor ? Object.fromEntries(sizeScale.flatMap((size) => colorOptions.map((color) => [`${size}::${color}`, Number(stockByVariant[`${size}::${color}`]) || 0])).filter(([, quantity]) => quantity > 0)) : {};
    const stockBySizePayload = trackStockByColor
      ? sizeScale.reduce((acc, size) => { const sum = colorOptions.reduce((value, color) => value + (Number(stockByVariant[`${size}::${color}`]) || 0), 0); if (sum > 0) acc[size] = sum; return acc; }, {})
      : sizeScale.filter((size) => Number(stockBySize[size]) > 0).reduce((acc, size) => { acc[size] = Number(stockBySize[size]) || 0; return acc; }, {});
    const totalStock = Object.values(trackStockByColor ? stockByVariantPayload : stockBySizePayload).reduce((sum, quantity) => sum + quantity, 0);
    const activeSizes = sizeScale.filter((size) => Number(stockBySizePayload[size]) > 0);

    const formData = new FormData();
    formData.append("name", form.nameEn.trim());
    formData.append("description", form.descriptionEn.trim() || form.nameEn.trim());
    formData.append("nameEn", form.nameEn.trim());
    formData.append("nameAr", form.nameAr.trim());
    formData.append("descEn", form.descriptionEn.trim() || form.nameEn.trim());
    formData.append("descAr", form.descriptionAr.trim() || form.nameAr.trim());
    formData.append("brand", form.brand.trim());
    formData.append("gender", form.gender);
    formData.append("concentration", form.concentration);
    formData.append("fragranceFamily", JSON.stringify(fragranceFamily));
    formData.append("notes", JSON.stringify(notes));
    formData.append("season", JSON.stringify(season));
    if (form.longevity) formData.append("longevity", String(Number(form.longevity)));
    if (form.sillage) formData.append("sillage", String(Number(form.sillage)));
    const pricedVariants = variants.map((variant) => {
      const hasSale = variant.salePrice !== "" && variant.salePrice != null;
      return { volumeMl: Number(variant.volumeMl), price: Number(hasSale ? variant.salePrice : variant.price), compareAtPrice: hasSale ? Number(variant.price) : null, giftBox: variant.giftBox || null, stock: Number(variant.stock) || 0 };
    });
    formData.append("variants", JSON.stringify(pricedVariants));
    formData.append("price", String(Math.min(...pricedVariants.map((variant) => variant.price))));
    formData.append("compareAtPrice", "");
    formData.append("shippingCost", String(Number(form.shippingCost) || 0));
    formData.append("stock", String(variants.reduce((sum, variant) => sum + (Number(variant.stock) || 0), 0)));
    formData.append("isLatestArrival", "true");
    formData.append("baseProfitPerPiece", String(Number(form.baseProfitPerPiece) || 0));
    formData.append("affiliateCommission", String(Number(form.affiliateCommission) || 0));
    formData.append("productDiscount", String(Number(form.productDiscount) || 0));
    formData.append("collections", JSON.stringify(form.collections));

    imageFiles.forEach(file => {
      formData.append("images", file);
    });

    submitInFlight.current = true;
    setSubmitting(true);
    try {
      if (initialData) {
        const { data } = await api.put(`/products/${initialData._id}`, formData, { headers: { "Content-Type": "multipart/form-data" }});
        onSave(data?.data?.product || data?.product);
      } else {
        const { data } = await api.post("/products", formData, { headers: { "Content-Type": "multipart/form-data" }});
        onSave(data?.data?.product || data?.product);
        resetForm();
      }
    } catch (err) {
      setSubmitError(err.response?.data?.message || err.message || (locale === "ar" ? "حدث خطأ أثناء الحفظ." : "Something went wrong saving."));
    } finally {
      submitInFlight.current = false;
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 border border-line bg-paper p-4 sm:p-5 relative">
      {initialData && (
        <button type="button" onClick={onCancel} className="absolute top-4 right-4 text-slate hover:text-ink">
          <X size={20} />
        </button>
      )}
      <h3 className="font-semibold text-lg">{initialData ? (locale === 'ar' ? 'تعديل منتج' : 'Edit Product') : (locale === 'ar' ? 'إضافة منتج' : 'Add Product')}</h3>
      {submitError && (
        <p className="border border-red-700 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700">
          {submitError}
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input type="text" placeholder={locale === "ar" ? "اسم المنتج (إنجليزي)" : "Product Name (English)"} value={form.nameEn} onChange={handleFieldChange("nameEn")} className="border border-line bg-paper px-3 py-2 text-sm text-ink focus:border-ink" />
        <input type="text" placeholder={locale === "ar" ? "اسم المنتج (عربي)" : "Product Name (Arabic)"} value={form.nameAr} onChange={handleFieldChange("nameAr")} dir="rtl" className="border border-line bg-paper px-3 py-2 text-sm text-ink focus:border-ink" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <input required placeholder={locale === "ar" ? "العلامة التجارية" : "Brand"} value={form.brand} onChange={handleFieldChange("brand")} className="border border-line bg-paper px-3 py-2 text-sm" />
        <select value={form.gender} onChange={handleFieldChange("gender")} className="border border-line bg-paper px-3 py-2 text-sm"><option value="men">{locale === "ar" ? "رجالي" : "Men"}</option><option value="women">{locale === "ar" ? "نسائي" : "Women"}</option><option value="unisex">{locale === "ar" ? "للجنسين" : "Unisex"}</option></select>
        <select value={form.concentration} onChange={handleFieldChange("concentration")} className="border border-line bg-paper px-3 py-2 text-sm">{["Parfum", "EDP", "EDT", "EDC", "Oil"].map((value) => <option key={value}>{value}</option>)}</select>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <textarea rows={2} placeholder={locale === "ar" ? "الوصف (إنجليزي)" : "Description (English)"} value={form.descriptionEn} onChange={handleFieldChange("descriptionEn")} className="resize-none border border-line bg-paper px-3 py-2 text-sm text-ink focus:border-ink" />
        <textarea rows={2} placeholder={locale === "ar" ? "الوصف (عربي)" : "Description (Arabic)"} value={form.descriptionAr} onChange={handleFieldChange("descriptionAr")} dir="rtl" className="resize-none border border-line bg-paper px-3 py-2 text-sm text-ink focus:border-ink" />
      </div>



      <label className="flex flex-col gap-1 text-xs font-medium text-slate sm:max-w-xs">
        {locale === "ar" ? "تكلفة شحن المنتج (مرة واحدة لكل طلب) بالجنيه" : "Product shipping fee (once per order, EGP)"}
        <input required type="number" min="0" step="0.01" value={form.shippingCost} onChange={handleFieldChange("shippingCost")} className="border border-line bg-paper px-3 py-2 text-sm text-ink focus:border-ink" />
      </label>

      <div className="space-y-3 border border-line p-3">
        <p className="text-xs font-semibold text-slate">{locale === "ar" ? "العائلات العطرية" : "Fragrance families"}</p>
        <div className="flex flex-wrap gap-3">{["woody", "floral", "oriental", "fresh", "citrus", "gourmand", "musky", "aromatic"].map((family) => <label key={family} className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={fragranceFamily.includes(family)} onChange={() => setFragranceFamily((old) => old.includes(family) ? old.filter((entry) => entry !== family) : [...old, family])} />{family}</label>)}</div>
        {(["top", "middle", "base"]).map((level) => <div key={level}><label className="text-xs font-semibold">{locale === "ar" ? ({ top: "مقدمة العطر", middle: "قلب العطر", base: "قاعدة العطر" }[level]) : `${level} notes`}</label><div className="flex gap-2"><input value={noteDrafts[level]} onChange={(event) => setNoteDrafts((old) => ({ ...old, [level]: event.target.value }))} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); const note = noteDrafts[level].trim().toLowerCase(); if (note) setNotes((old) => ({ ...old, [level]: Array.from(new Set([...old[level], note])) })); setNoteDrafts((old) => ({ ...old, [level]: "" })); } }} className="min-w-0 flex-1 border border-line px-3 py-2 text-sm" placeholder={locale === "ar" ? "أضف ملاحظة واضغط Enter" : "Add a note and press Enter"} />{notes[level].map((note) => <button key={note} type="button" onClick={() => setNotes((old) => ({ ...old, [level]: old[level].filter((entry) => entry !== note) }))} className="border px-2 text-xs">{note} ×</button>)}</div></div>)}
        <div className="flex flex-wrap gap-3">{["spring", "summer", "autumn", "winter"].map((value) => <label key={value} className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={season.includes(value)} onChange={() => setSeason((old) => old.includes(value) ? old.filter((entry) => entry !== value) : [...old, value])} />{value}</label>)}</div>
        <div className="grid grid-cols-2 gap-3"><label className="text-xs">{locale === "ar" ? "الثبات (1–5)" : "Longevity (1–5)"}<input type="number" min="1" max="5" value={form.longevity || initialData?.longevity || ""} onChange={handleFieldChange("longevity")} className="mt-1 w-full border px-3 py-2" /></label><label className="text-xs">{locale === "ar" ? "الفوحان (1–5)" : "Sillage (1–5)"}<input type="number" min="1" max="5" value={form.sillage || initialData?.sillage || ""} onChange={handleFieldChange("sillage")} className="mt-1 w-full border px-3 py-2" /></label></div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <input type="number" min={0} placeholder={locale === "ar" ? "الربح الأساسي للمنتج (مبلغ ثابت)" : "Base Profit per product (Fixed Amount)"} value={form.baseProfitPerPiece} onChange={handleFieldChange("baseProfitPerPiece")} className="border border-line bg-paper px-3 py-2 text-sm text-ink focus:border-ink" />
        <input type="number" min={0} placeholder={locale === "ar" ? "عمولة المسوق (مبلغ ثابت)" : "Affiliate Commission (Fixed Amount)"} value={form.affiliateCommission} onChange={handleFieldChange("affiliateCommission")} className="border border-line bg-paper px-3 py-2 text-sm text-ink focus:border-ink" />
        <input type="number" min={0} placeholder={locale === "ar" ? "خصم العميل (مبلغ ثابت)" : "Customer Discount (Fixed Amount)"} value={form.productDiscount} onChange={handleFieldChange("productDiscount")} className="border border-line bg-paper px-3 py-2 text-sm text-ink focus:border-ink" />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-slate">
            {locale === "ar" ? "صور المنتج (من الجهاز)" : "Product Images (from device)"}
            {initialData && (locale === "ar" ? " - اترك فارغاً للإبقاء على القديمة" : " - Leave empty to keep existing")}
          </label>
          <input type="file" accept="image/*" multiple onChange={(e) => setImageFiles(Array.from(e.target.files || []))} className="border border-line bg-paper px-3 py-1.5 text-sm text-ink focus:border-ink" />
        </div>
      </div>

      {allCollections.length > 0 && <div className="border-t border-line pt-4"><label className="mb-2 block text-xs font-medium text-slate">{locale === "ar" ? "المجموعات" : "Collections"}</label><div className="flex flex-wrap gap-2">{allCollections.map((collection) => <label key={collection._id} className="flex items-center gap-2 border border-line bg-paper-dim px-2 py-1 text-sm"><input type="checkbox" checked={form.collections.includes(collection._id)} onChange={() => toggleCollection(collection._id)} />{locale === "ar" ? collection.nameAr : collection.nameEn}</label>)}</div></div>}
      <div className="border-t border-line pt-4">
        <div className="mb-3 flex items-center justify-between"><h4 className="text-sm font-semibold">{locale === "ar" ? "الأحجام والأسعار والمخزون" : "Volumes, prices and stock"}</h4><button type="button" onClick={() => setVariants((rows) => [...rows, { volumeMl: "", price: "", salePrice: "", giftBox: "", stock: 0 }])} className="border px-3 py-1.5 text-xs">{locale === "ar" ? "إضافة حجم" : "Add volume"}</button></div>
        <div className="space-y-3">
          {variants.map((variant, index) => <div key={index} className="grid grid-cols-2 items-end gap-2 sm:grid-cols-6">
            {[
              ["volumeMl", locale === "ar" ? "الحجم (مل)" : "Volume (ml)", 1],
              ["price", locale === "ar" ? "السعر قبل الخصم" : "Regular price", 0],
              ["salePrice", locale === "ar" ? "السعر بعد الخصم (اختياري)" : "Sale price (optional)", 0],
              ["stock", locale === "ar" ? "المخزون" : "Stock", 0],
            ].map(([field, label, min]) => <label key={field} className="flex min-w-0 flex-col gap-1 text-xs text-slate">
              {label}
              <input type="number" min={min} step={field === "price" || field === "salePrice" ? "0.01" : "1"} value={variant[field] ?? ""} onChange={(event) => setVariants((rows) => rows.map((row, i) => i === index ? { ...row, [field]: event.target.value } : row))} className="min-w-0 border px-3 py-2 text-sm text-ink"/>
            </label>)}
            <label className="flex min-w-0 flex-col gap-1 text-xs text-slate">{locale === "ar" ? "علبة الهدية لهذا الحجم" : "Gift box for this size"}
              <select value={variant.giftBox || ""} onChange={(event) => setVariants((rows) => rows.map((row, i) => i === index ? { ...row, giftBox: event.target.value } : row))} className="min-w-0 border bg-paper px-2 py-2 text-sm text-ink">
                <option value="">{locale === "ar" ? "بدون هدية" : "None"}</option>
                {giftBoxes.map((giftBox) => <option key={giftBox._id} value={giftBox._id}>{giftBox.name}</option>)}
              </select>
            </label>
            <button type="button" disabled={variants.length === 1} onClick={() => setVariants((rows) => rows.filter((_, i) => i !== index))} className="border px-2 py-2 text-sm disabled:opacity-40">{locale === "ar" ? "حذف" : "Remove"}</button>
          </div>)}
        </div>
      </div>
      <div className="flex justify-end border-t border-line pt-4 gap-2">
        {initialData && (
          <button type="button" onClick={onCancel} disabled={submitting} className="flex items-center gap-1.5 border border-line px-6 py-2.5 text-xs font-semibold uppercase tracking-wide text-ink transition-opacity hover:bg-paper-dim">
            {locale === "ar" ? "إلغاء" : "Cancel"}
          </button>
        )}
        <button type="submit" disabled={submitting} className="flex items-center gap-1.5 bg-ink px-6 py-2.5 text-xs font-semibold uppercase tracking-wide text-paper transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-60">
          {initialData ? <Save size={14} strokeWidth={2} /> : <Plus size={14} strokeWidth={2} />}
          {submitting
            ? (locale === "ar" ? "جارٍ الحفظ..." : "Saving...")
            : initialData ? (locale === "ar" ? "حفظ التعديلات" : "Save Changes") : (locale === "ar" ? "إضافة المنتج" : "Add Product")}
        </button>
      </div>
    </form>
  );
}

function AddCollectionForm({ onAdd }) {
  const { t, locale } = useLanguage();
  const [form, setForm] = useState({ nameEn: "", nameAr: "", descriptionEn: "", descriptionAr: "" });
  const [imageFile, setImageFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const [activeCategory, setActiveCategory] = useState(PRODUCT_TYPE_OPTIONS[0].value);
  const [categoryProducts, setCategoryProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [productsError, setProductsError] = useState(null);
  const [selectedProducts, setSelectedProducts] = useState({});

  useEffect(() => {
    let cancelled = false;
    async function fetchCategoryProducts() {
      setLoadingProducts(true);
      setProductsError(null);
      try {
        const { data } = await api.get("/products", { params: { gender: activeCategory } });
        if (!cancelled) setCategoryProducts(data?.data?.products || []);
      } catch (err) {
        if (!cancelled) setProductsError(err.response?.data?.message || err.message || (locale === "ar" ? "تعذر تحميل المنتجات." : "Could not load products."));
      } finally {
        if (!cancelled) setLoadingProducts(false);
      }
    }
    fetchCategoryProducts();
    return () => { cancelled = true; };
  }, [activeCategory, locale]);

  const toggleProductSelection = (product) => {
    const productId = product._id || product.id;
    setSelectedProducts((prev) => {
      const next = { ...prev };
      if (next[productId]) delete next[productId];
      else next[productId] = product;
      return next;
    });
  };

  const removeSelectedProduct = (productId) => {
    setSelectedProducts((prev) => {
      const next = { ...prev };
      delete next[productId];
      return next;
    });
  };

  const selectedList = Object.values(selectedProducts);

  const resetForm = () => {
    setForm({ nameEn: "", nameAr: "", descriptionEn: "", descriptionAr: "" });
    setImageFile(null);
    setSelectedProducts({});
    setActiveCategory(PRODUCT_TYPE_OPTIONS[0].value);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError(null);

    if (!form.nameEn.trim() || !form.nameAr.trim()) {
      setSubmitError(locale === "ar" ? "الاسم بالإنجليزية والعربية مطلوب." : "English and Arabic names are required.");
      return;
    }

    if (!imageFile) {
      setSubmitError(locale === "ar" ? "يرجى اختيار صورة للمجموعة." : "Please choose a collection image.");
      return;
    }

    const productIds = Object.keys(selectedProducts);

    const formData = new FormData();
    formData.append("nameEn", form.nameEn.trim());
    formData.append("nameAr", form.nameAr.trim());
    formData.append("descriptionEn", form.descriptionEn.trim());
    formData.append("descriptionAr", form.descriptionAr.trim());
    formData.append("productIds", JSON.stringify(productIds));
    formData.append("image", imageFile);

    setSubmitting(true);
    try {
      const { data } = await api.post("/collections", formData, { headers: { "Content-Type": "multipart/form-data" } });
      if (typeof onAdd === "function") onAdd(data?.data?.collection || data?.collection);
      resetForm();
    } catch (err) {
      setSubmitError(err.response?.data?.message || err.message || (locale === "ar" ? "حدث خطأ أثناء إضافة المجموعة." : "Something went wrong."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 border border-line p-4">
      {submitError && <p className="border border-red-700 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700">{submitError}</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input type="text" placeholder={`${t("admin.collectionName")} (EN)`} value={form.nameEn} onChange={(e) => setForm(prev => ({ ...prev, nameEn: e.target.value }))} className="border border-line bg-paper px-3 py-2 text-sm text-ink focus:border-ink" />
        <input type="text" placeholder={`${t("admin.collectionName")} (AR)`} value={form.nameAr} onChange={(e) => setForm(prev => ({ ...prev, nameAr: e.target.value }))} dir="rtl" className="border border-line bg-paper px-3 py-2 text-sm text-ink focus:border-ink" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input type="text" placeholder={`${t("admin.collectionDesc")} (EN)`} value={form.descriptionEn} onChange={(e) => setForm(prev => ({ ...prev, descriptionEn: e.target.value }))} className="border border-line bg-paper px-3 py-2 text-sm text-ink focus:border-ink" />
        <input type="text" placeholder={`${t("admin.collectionDesc")} (AR)`} value={form.descriptionAr} onChange={(e) => setForm(prev => ({ ...prev, descriptionAr: e.target.value }))} dir="rtl" className="border border-line bg-paper px-3 py-2 text-sm text-ink focus:border-ink" />
      </div>
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-slate">{locale === "ar" ? "صورة المجموعة (من الجهاز)" : "Collection Image (from device)"}</label>
        <input type="file" accept="image/*" onChange={(e) => setImageFile(e.target.files?.[0] || null)} className="w-full border border-line bg-paper px-3 py-1.5 text-sm text-ink focus:border-ink" />
      </div>
      <div className="border-t border-line pt-4">
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate">{locale === "ar" ? "فلتر الفئة" : "Category Filter"}</label>
        <select value={activeCategory} onChange={(e) => setActiveCategory(e.target.value)} className="w-full border border-line bg-paper px-3 py-2 text-sm text-ink focus:border-ink sm:w-64">
          {PRODUCT_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{locale === "ar" ? opt.labelAr : opt.labelEn}</option>
          ))}
        </select>
        <div className="mt-3 max-h-72 overflow-y-auto border border-line">
          {loadingProducts ? (
            <p className="p-4 text-center text-sm text-slate">{locale === "ar" ? "جارٍ تحميل المنتجات..." : "Loading products..."}</p>
          ) : productsError ? (
            <p className="p-4 text-center text-sm text-red-700">{productsError}</p>
          ) : categoryProducts.length === 0 ? (
            <p className="p-4 text-center text-sm text-slate">{locale === "ar" ? "لا توجد منتجات في هذه الفئة." : "No products in this category."}</p>
          ) : (
            <div className="grid grid-cols-1 gap-px bg-line sm:grid-cols-2">
              {categoryProducts.map((product) => {
                const productId = product._id || product.id;
                const isChecked = Boolean(selectedProducts[productId]);
                const displayName = (locale === "ar" ? (product.nameAr || product.nameKey) : (product.nameEn || product.nameKey)) || product.name;
                return (
                  <label key={productId} className={cn("flex cursor-pointer items-center gap-2.5 bg-paper px-3 py-2.5 text-sm transition-colors", isChecked && "bg-paper-dim")}>
                    <input type="checkbox" checked={isChecked} onChange={() => toggleProductSelection(product)} className="h-4 w-4 shrink-0 border border-line text-ink accent-ink" />
                    <span className="flex-1 truncate text-ink">{displayName}</span>
                    <span className="shrink-0 text-xs text-slate">{formatPrice(product.price, locale, t("common.currency"))}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </div>
      <div className="border-t border-line pt-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate">
          {locale === "ar" ? `المنتجات المختارة (${selectedList.length})` : `Selected Products (${selectedList.length})`}
        </p>
        {selectedList.length === 0 ? (
          <p className="text-sm text-slate-light">{locale === "ar" ? "لم تختر أي منتجات بعد." : "No products selected yet."}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {selectedList.map((product) => {
              const productId = product._id || product.id;
              const displayName = (locale === "ar" ? (product.nameAr || product.nameKey) : (product.nameEn || product.nameKey)) || product.name;
              return (
                <span key={productId} className="flex items-center gap-1.5 border border-ink bg-paper-dim px-2.5 py-1 text-xs text-ink">
                  {displayName}
                  <button type="button" onClick={() => removeSelectedProduct(productId)} aria-label={locale === "ar" ? "إزالة" : "Remove"} className="text-slate hover:text-ink"><X size={12} strokeWidth={2} /></button>
                </span>
              );
            })}
          </div>
        )}
      </div>
      <div className="flex justify-end border-t border-line pt-4">
        <button type="submit" disabled={submitting} className="flex shrink-0 items-center gap-1.5 bg-ink px-6 py-2 text-xs font-semibold text-paper transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-60">
          <Plus size={14} strokeWidth={2} />
          {submitting ? (locale === "ar" ? "جارٍ الإضافة..." : "Adding...") : t("admin.addCollection")}
        </button>
      </div>
    </form>
  );
}

function ProductsAndCollectionsTab() {
  const { t, locale } = useLanguage();
  const [products, setProducts] = useState([]);
  const [collections, setCollections] = useState([]);
  const [editingProduct, setEditingProduct] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [prodRes, colRes] = await Promise.all([
          api.get("/products", {
          params: { limit: 200 },
}),
          api.get("/collections")
        ]);
        setProducts(prodRes.data?.data?.products || []);
        setCollections(colRes.data?.data?.collections || []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const handleSaveProduct = (product) => {
    if (editingProduct) {
      const savedId = String(product?._id || product?.id || editingProduct._id || editingProduct.id);
      setProducts((previous) => previous.map((item) =>
        String(item._id || item.id) === savedId ? product : item
      ));
      setEditingProduct(null);
    } else {
      const savedId = String(product?._id || product?.id || "");
      if (!savedId) return;
      setProducts((previous) => previous.some((item) => String(item._id || item.id) === savedId)
        ? previous
        : [product, ...previous]);
    }
  };

  const handleDeleteProduct = async (productId) => {
    if(!window.confirm(locale === 'ar' ? 'هل أنت متأكد من الحذف؟' : 'Are you sure you want to delete this?')) return;
    try {
      await api.delete(`/products/${productId}`);
      setProducts((prev) => prev.filter((p) => (p._id || p.id) !== productId));
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddCollection = (collection) => {
    setCollections((prev) => [collection, ...prev]);
  };

  const handleDeleteCollection = async (collectionId) => {
    if(!window.confirm(locale === 'ar' ? 'هل أنت متأكد من الحذف؟' : 'Are you sure you want to delete this?')) return;
    try {
      await api.delete(`/collections/${collectionId}`);
      setCollections((prev) => prev.filter((c) => (c._id || c.id) !== collectionId));
    } catch (e) {
      console.error(e);
    }
  };

  if (loading) return <p className="py-10 text-center text-slate">Loading...</p>;

  return (
    <div className="flex flex-col gap-10">
      <div>
        <h2 className="label-tracked text-ink">{t("admin.productsTitle")}</h2>
        <div className="mt-4">
          {editingProduct ? (
            <ProductForm key={`edit-${editingProduct._id || editingProduct.id}`} initialData={editingProduct} onSave={handleSaveProduct} onCancel={() => setEditingProduct(null)} />
          ) : (
            <ProductForm key="create-product" onSave={handleSaveProduct} />
          )}
        </div>

        {products.length === 0 ? (
          <p className="mt-4 text-sm text-slate">{t("admin.noProducts")}</p>
        ) : (
          <div className="mt-4 overflow-x-auto border border-line">
            <table className="w-full min-w-[600px] text-start">
              <thead>
                <tr className="border-b border-line bg-paper-dim">
                  <th className="label-tracked px-4 py-3 text-start text-slate">{t("admin.productName")}</th>
                  <th className="label-tracked px-4 py-3 text-start text-slate">{t("admin.productGender")}</th>
                  <th className="label-tracked px-4 py-3 text-start text-slate">{t("admin.productPrice")}</th>
                  <th className="label-tracked px-4 py-3 text-start text-slate">{t("admin.productStock")}</th>
                  <th className="label-tracked px-4 py-3 text-start text-slate" />
                </tr>
              </thead>
              <tbody>
                {products.map((product) => {
                  const productId = product._id || product.id;
                  const displayName = (locale === "ar" ? (product.nameAr || product.nameKey) : (product.nameEn || product.nameKey)) || product.name;
                  const displayCategory = product.gender ? t(`shop.genderOptions.${product.gender}`) : "—";
                  return (
                    <tr key={productId} className="border-b border-line last:border-0">
                      <td className="px-4 py-3 text-sm font-medium text-ink">{displayName}</td>
                      <td className="px-4 py-3 text-sm text-slate">{displayCategory}</td>
                      <td className="px-4 py-3 text-sm text-ink">
                        {formatPrice(product.price, locale, t("common.currency"))}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate">{product.stock}</td>
                      <td className="px-4 py-3 flex items-center justify-end gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProduct(product);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="flex items-center gap-1 text-xs font-medium text-ink hover:opacity-70"
                        >
                          <Pencil size={13} strokeWidth={1.75} />
                          {locale === 'ar' ? 'تعديل' : 'Edit'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(productId)}
                          className="flex items-center gap-1 text-xs font-medium text-red-700 hover:opacity-70"
                        >
                          <Trash2 size={13} strokeWidth={1.75} />
                          {t("admin.deleteProduct")}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div>
        <h2 className="label-tracked text-ink">{t("admin.collectionsTitle")}</h2>
        <div className="mt-4">
          <AddCollectionForm onAdd={handleAddCollection} />
        </div>

        {collections.length === 0 ? (
          <p className="mt-4 text-sm text-slate">{t("admin.noCollections")}</p>
        ) : (
          <div className="mt-4 overflow-x-auto border border-line">
            <table className="w-full min-w-[480px] text-start">
              <thead>
                <tr className="border-b border-line bg-paper-dim">
                  <th className="label-tracked px-4 py-3 text-start text-slate">{t("admin.collectionName")}</th>
                  <th className="label-tracked px-4 py-3 text-start text-slate">
                    {locale === "ar" ? "الوصف" : "Description"}
                  </th>
                  <th className="label-tracked px-4 py-3 text-start text-slate" />
                </tr>
              </thead>
              <tbody>
                {collections.map((collection) => {
                  const collectionId = collection._id || collection.id;
                  const displayName = (locale === "ar" ? collection.nameAr : collection.nameEn) || collection.name;
                  const displayDescription =
                    (locale === "ar" ? collection.descriptionAr : collection.descriptionEn) || "";
                  return (
                    <tr key={collectionId} className="border-b border-line last:border-0">
                      <td className="px-4 py-3 text-sm font-medium text-ink">{displayName}</td>
                      <td className="px-4 py-3 text-sm text-slate">{displayDescription}</td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleDeleteCollection(collectionId)}
                          className="flex items-center gap-1 text-xs font-medium text-red-700 hover:opacity-70"
                        >
                          <Trash2 size={13} strokeWidth={1.75} />
                          {t("admin.deleteCollection")}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function AffiliateLedgerTab() {
  const { t, locale } = useLanguage();
  const [ledgers, setLedgers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [payingId, setPayingId] = useState(null);
  const [expandedInvoiceId, setExpandedInvoiceId] = useState(null);

  const fetchLedger = async () => {
    try {
      setLoading(true);
      setError("");
      const { data } = await api.get("/affiliates/ledger");
      setLedgers(data.ledger || []);
    } catch (err) {
      console.error("Error fetching affiliate ledger:", err);
      setError(locale === "ar" ? "فشل تحميل بيانات المسوقين" : "Failed to load affiliate ledger.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLedger();
  }, []);

  const handleConfirmPayout = async (profileId) => {
    try {
      setPayingId(profileId);
      const { data } = await api.put(`/affiliates/${profileId}/confirm-payout`);
      setLedgers((prev) =>
        prev.map((ledger) =>
          ledger.id === profileId ? {
            ...ledger,
            status: "paid",
            pendingCommission: 0,
            withdrawableBalance: 0,
            accountBalance: Math.max(0, (ledger.accountBalance || 0) - (Number(data.paidAmount) || 0)),
          } : ledger
        )
      );
    } catch (err) {
      console.error("Error confirming payout:", err);
      alert(locale === "ar" ? "فشل تأكيد الدفع" : "Failed to confirm payout.");
    } finally {
      setPayingId(null);
    }
  };

  if (loading) {
    return (
      <div className="py-8 text-center text-sm text-slate animate-pulse">
        {locale === "ar" ? "جاري تحميل بيانات المسوقين..." : "Loading affiliate ledger..."}
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-8 text-center text-sm font-medium text-red-700 bg-red-50 border border-red-200 p-4">
        {error}
      </div>
    );
  }

  if (ledgers.length === 0) {
    return (
      <p className="border border-dashed border-line p-8 text-center text-sm text-slate">
        {locale === "ar" ? "لا يوجد مسوقين بعد." : "No affiliates yet."}
      </p>
    );
  }

  return (
    <div className="network-layer overflow-hidden">
    <div className="overflow-x-auto">
      <table className="w-full min-w-[880px] text-start">
        <thead>
          <tr className="border-b border-line bg-paper-dim">
            <th className="label-tracked px-4 py-3 text-start text-slate">{t("admin.affiliateName")}</th>
            <th className="label-tracked px-4 py-3 text-start text-slate">{t("admin.promoCode")}</th>
            <th className="label-tracked px-4 py-3 text-start text-slate">{t("admin.totalOrders")}</th>
            <th className="label-tracked px-4 py-3 text-start text-slate">{t("admin.topProduct")}</th>
            <th className="label-tracked px-4 py-3 text-start text-slate">{t("admin.pendingCommission")}</th>
            <th className="label-tracked px-4 py-3 text-start text-slate">{t("admin.payoutStatus")}</th>
          </tr>
        </thead>
        <tbody>
          {ledgers.map((ledger) => {
            const isExpanded = expandedInvoiceId === ledger.id;
            return <React.Fragment key={ledger.id}>
            <tr
              onClick={() => setExpandedInvoiceId(isExpanded ? null : ledger.id)}
              onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setExpandedInvoiceId(isExpanded ? null : ledger.id); } }}
              tabIndex={0}
              aria-expanded={isExpanded}
              className="cursor-pointer border-b border-line bg-white/45 last:border-0 transition-colors hover:bg-white/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink"
            >
              <td className="px-4 py-3 text-sm font-medium text-ink"><span className="inline-flex items-center gap-2">{isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}{ledger.name}</span></td>
              <td className="px-4 py-3 text-sm text-slate">
                <span className="border border-line px-2 py-0.5">{ledger.code}</span>
              </td>
              <td className="px-4 py-3 text-sm text-ink">{ledger.totalOrders}</td>
              <td className="px-4 py-3 text-sm text-slate">
                {ledger.topProduct || (locale === "ar" ? "لا يوجد" : "None yet")}
              </td>
              <td className="px-4 py-3 text-sm font-semibold text-ink">
                {formatPrice(ledger.accountBalance ?? ledger.pendingCommission, locale, t("common.currency"))}
              </td>
              <td className="px-4 py-3">
                {ledger.status === "pending" ? (
                  <div className="flex items-center gap-2">
                    <span className="label-tracked inline-flex border border-accent-deep text-accent-deep px-2 py-1">
                      {t("admin.statusPending")}
                    </span>
                    <button
                      onClick={(event) => { event.stopPropagation(); handleConfirmPayout(ledger.id); }}
                      disabled={payingId === ledger.id}
                      className="flex items-center gap-1 bg-ink text-paper px-2 py-1 text-xs hover:opacity-85 disabled:opacity-50"
                    >
                      <Check size={14} strokeWidth={2} />{" "}
                      {payingId === ledger.id ? "..." : t("admin.confirmPayout")}
                    </button>
                  </div>
                ) : ledger.status === "awaiting" ? (
                  <span className="label-tracked inline-flex border border-accent-deep text-accent-deep px-2 py-1">
                    {locale === "ar" ? "بانتظار تسليم الطلب" : "Awaiting delivery"}
                  </span>
                ) : (
                  <span className="label-tracked inline-flex border border-ink bg-ink text-paper px-2 py-1">
                    {t("admin.statusPaid")}
                  </span>
                )}
              </td>
            </tr>
            {isExpanded && <tr className="border-b border-line bg-paper-dim/45">
              <td colSpan="6" className="px-4 py-5 sm:px-8">
                <div className="mb-4 grid gap-3 sm:grid-cols-3">
                  <div className="border border-line bg-white/70 p-3"><p className="text-xs text-slate">{locale === "ar" ? "الرصيد بانتظار التسليم" : "Awaiting delivery"}</p><p className="mt-1 font-semibold text-ink">{formatPrice(ledger.pendingBalance || 0, locale, t("common.currency"))}</p></div>
                  <div className="border border-line bg-white/70 p-3"><p className="text-xs text-slate">{locale === "ar" ? "مستحق للصرف" : "Available to pay"}</p><p className="mt-1 font-semibold text-ink">{formatPrice(ledger.withdrawableBalance ?? ledger.pendingCommission ?? 0, locale, t("common.currency"))}</p></div>
                  <div className="border border-line bg-white/70 p-3"><p className="text-xs text-slate">{locale === "ar" ? "إجمالي رصيد الحساب" : "Total account balance"}</p><p className="mt-1 font-semibold text-ink">{formatPrice(ledger.accountBalance ?? ledger.pendingCommission ?? 0, locale, t("common.currency"))}</p></div>
                </div>
                <h4 className="mb-3 font-semibold text-ink">{locale === "ar" ? "الطلبات والعمليات" : "Orders and transactions"}</h4>
                {ledger.orders?.length ? <div className="grid gap-3">
                  {ledger.orders.map((order) => <article key={order.id} className="border border-line bg-white/75 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                      <div><p className="font-semibold text-ink">#{String(order.id).slice(-8)}</p><p className="text-xs text-slate">{new Date(order.createdAt).toLocaleString(locale === "ar" ? "ar-EG" : "en-US")}</p></div>
                      <span className="label-tracked border border-line px-2 py-1 text-xs">{t(`admin.status${order.status}`)}</span>
                    </div>
                    <div className="grid gap-4 pt-3 md:grid-cols-[1.5fr_1fr]">
                      <div><p className="mb-1 text-xs font-bold text-slate">{locale === "ar" ? "تفاصيل المنتجات" : "Products"}</p><ul className="space-y-1 text-sm text-ink">{(order.items || []).map((item, index) => <li key={`${item.productId || item.name}-${index}`}>{item.name}{item.volumeMl ? ` · ${item.volumeMl} ml` : ""} · {item.quantity} × {formatPrice(item.price, locale, t("common.currency"))}{item.giftBox?.giftBoxId && <div className="mt-1 flex items-center gap-2 text-xs text-slate">{item.giftBox.imageUrl && <img src={resolveMediaUrl(item.giftBox.imageUrl, api.defaults.baseURL)} alt={item.giftBox.name} className="h-9 w-9 rounded object-cover" />}{locale === "ar" ? "علبة هدية" : "Gift box"}: {item.giftBox.name} · {formatPrice(item.giftBox.price, locale, t("common.currency"))}</div>}</li>)}</ul>
                        {order.appliedPromotions?.length > 0 && <p className="mt-2 text-xs text-slate">{locale === "ar" ? "العروض" : "Offers"}: {order.appliedPromotions.map((offer) => offer.name).join("، ")}</p>}
                        <p className="mt-2 text-xs text-slate">{locale === "ar" ? "طريقة الدفع" : "Payment"}: {order.paymentMethod} · {order.paymentStatus}</p>
                      </div>
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                        <dt className="text-slate">{locale === "ar" ? "قيمة الطلب" : "Order total"}</dt><dd className="text-end font-medium text-ink">{formatPrice(order.totalOrderPrice, locale, t("common.currency"))}</dd>
                        <dt className="text-slate">{locale === "ar" ? "الشحن" : "Shipping"}</dt><dd className="text-end text-ink">{formatPrice(order.shippingCost || 0, locale, t("common.currency"))}</dd>
                        <dt className="text-slate">{locale === "ar" ? "إجمالي الخصم" : "Total discount"}</dt><dd className="text-end text-ink">{formatPrice(order.totalDiscount || 0, locale, t("common.currency"))}</dd>
                        <dt className="text-slate">{locale === "ar" ? "خصم العروض" : "Offer discount"}</dt><dd className="text-end text-ink">{formatPrice(order.promotionDiscount || 0, locale, t("common.currency"))}</dd>
                        <dt className="text-slate">{locale === "ar" ? "خصم المسوق" : "Marketer discount"}</dt><dd className="text-end text-ink">{formatPrice(order.affiliateDiscount || 0, locale, t("common.currency"))}</dd>
                        <dt className="border-t border-line pt-2 font-semibold text-ink">{locale === "ar" ? "عمولة المسوق من الطلب" : "Marketer earnings"}</dt><dd className="border-t border-line pt-2 text-end font-bold text-ink">{formatPrice(order.commission || 0, locale, t("common.currency"))}</dd>
                      </dl>
                    </div>
                  </article>)}
                </div> : <p className="text-sm text-slate">{locale === "ar" ? "لا توجد طلبات مسجلة لهذا المسوق." : "No orders recorded for this marketer."}</p>}
              </td>
            </tr>}
            </React.Fragment>;
          })}
        </tbody>
      </table>
    </div>
    </div>
  );
}

function GiftBoxesTab() {
  const { locale } = useLanguage();
  const [giftBoxes, setGiftBoxes] = useState([]);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [cost, setCost] = useState("0");
  const [image, setImage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const imageBase = (api.defaults.baseURL || "").replace(/\/api\/?$/, "");

  const refresh = async () => {
    const { data } = await api.get("/gift-boxes");
    setGiftBoxes(data.giftBoxes || []);
  };
  useEffect(() => { refresh().catch((e) => setError(e.response?.data?.message || e.message)); }, []);
  const startEdit = (giftBox) => {
    setEditing(giftBox); setName(giftBox.name); setPrice(String(giftBox.price)); setCost(String(giftBox.cost || 0)); setImage(null);
  };
  const reset = () => { setEditing(null); setName(""); setPrice(""); setCost("0"); setImage(null); setError(""); };
  const save = async (event) => {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const body = new FormData();
      body.append("name", name); body.append("price", price); body.append("cost", cost);
      if (image) body.append("image", image);
      const path = editing ? `/gift-boxes/${editing._id}` : "/gift-boxes";
      const uploadConfig = { headers: { "Content-Type": "multipart/form-data" } };
      const { data } = editing ? await api.put(path, body, uploadConfig) : await api.post(path, body, uploadConfig);
      setGiftBoxes((previous) => editing ? previous.map((box) => box._id === data.giftBox._id ? data.giftBox : box) : [data.giftBox, ...previous]);
      reset();
    } catch (e) { setError(e.response?.data?.message || e.message); }
    finally { setBusy(false); }
  };
  const remove = async (giftBox) => {
    if (!window.confirm(locale === "ar" ? "حذف علبة الهدية؟ ستُفصل عن العطور المرتبطة بها." : "Delete this gift box? It will be detached from linked perfumes.")) return;
    try { await api.delete(`/gift-boxes/${giftBox._id}`); setGiftBoxes((previous) => previous.filter((box) => box._id !== giftBox._id)); }
    catch (e) { setError(e.response?.data?.message || e.message); }
  };
  return <section className="grid gap-8 lg:grid-cols-[minmax(280px,380px)_1fr]" dir={locale === "ar" ? "rtl" : "ltr"}>
    <form onSubmit={save} className="network-layer flex flex-col gap-3 p-5">
      <h2 className="font-display text-xl font-bold">{editing ? (locale === "ar" ? "تعديل علبة هدية" : "Edit gift box") : (locale === "ar" ? "إضافة علبة هدية" : "Add gift box")}</h2>
      <label className="text-xs text-slate">{locale === "ar" ? "الاسم" : "Name"}<input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full border border-line px-3 py-2 text-sm text-ink" /></label>
      <label className="text-xs text-slate">{locale === "ar" ? "السعر الإضافي" : "Additional price"}<input required type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="mt-1 w-full border border-line px-3 py-2 text-sm text-ink" /></label>
      <label className="text-xs text-slate">{locale === "ar" ? "التكلفة (لحساب صافي الربح)" : "Cost (for net profit)"}<input type="number" min="0" step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} className="mt-1 w-full border border-line px-3 py-2 text-sm text-ink" /></label>
      <label className="text-xs text-slate">{locale === "ar" ? "الصورة" : "Image"}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" required={!editing} onChange={(e) => setImage(e.target.files?.[0] || null)} className="mt-1 block w-full text-sm" /></label>
      {editing?.imageUrl && !image && <img src={editing.imageUrl.startsWith("http") ? editing.imageUrl : imageBase + editing.imageUrl} alt={editing.name} className="h-28 w-28 rounded object-cover" />}
      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2"><button disabled={busy} className="bg-ink px-4 py-2 text-sm font-semibold text-paper">{busy ? "…" : (locale === "ar" ? "حفظ" : "Save")}</button>{editing && <button type="button" onClick={reset} className="border px-4 py-2 text-sm">{locale === "ar" ? "إلغاء" : "Cancel"}</button>}</div>
    </form>
    <div className="grid content-start gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {giftBoxes.map((box) => <article key={box._id} className="network-layer-soft flex gap-3 p-3">
        <img src={resolveMediaUrl(box.imageUrl, api.defaults.baseURL)} alt={box.name} className="h-24 w-20 shrink-0 rounded object-cover" />
        <div className="min-w-0 flex-1"><h3 className="font-semibold">{box.name}</h3><p className="mt-1 text-sm">{formatPrice(box.price, locale, locale === "ar" ? "ج.م" : "EGP")}</p><p className="text-xs text-slate">{locale === "ar" ? "التكلفة" : "Cost"}: {formatPrice(box.cost || 0, locale, locale === "ar" ? "ج.م" : "EGP")}</p><div className="mt-3 flex gap-3"><button onClick={() => startEdit(box)} className="text-xs underline">{locale === "ar" ? "تعديل" : "Edit"}</button><button onClick={() => remove(box)} className="text-xs text-red-700 underline">{locale === "ar" ? "حذف" : "Delete"}</button></div></div>
      </article>)}
    </div>
  </section>;
}

export default function ManagerDashboard() {
  const { t, locale } = useLanguage();
  const { role } = useAuth();
  const currentRole = role;

  const [activeTab, setActiveTab] = useState(TABS.ORDERS);
  const permittedTabs = PERMITTED_TABS[currentRole] || [];

  useEffect(() => {
    if (!permittedTabs.includes(activeTab)) {
      setActiveTab(TABS.ORDERS);
    }
  }, [currentRole, permittedTabs, activeTab]);

  return (
    currentRole !== ROLES.OWNER && currentRole !== ROLES.ADMIN ? (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6 lg:px-8">
        <h1 className="font-display text-2xl font-extrabold tracking-tightest">{t("admin.restrictedTitle")}</h1>
        <p className="mt-2 text-sm text-slate">{t("admin.restrictedBody")}</p>
      </div>
    ) :
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="network-layer flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-7">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tightest text-ink sm:text-3xl">
            {t("admin.dashboardTitle")}
          </h1>
          <p className="mt-2 text-sm text-slate">{t("admin.dashboardSubtitle")}</p>
        </div>

        {currentRole === ROLES.OWNER && (
          <Link
            to="/admin/analytics"
            className="inline-flex items-center gap-2 self-start bg-ink px-4 py-2.5 text-sm font-semibold text-paper transition-opacity hover:opacity-85"
          >
            <BarChart3 size={16} strokeWidth={1.75} />
            {t("admin.tabAnalytics") || (locale === "ar" ? "التحليلات" : "Analytics")}
          </Link>
        )}
      </div>

      <div className="mt-5 flex gap-2 overflow-x-auto py-1">
        <TabButton
          active={activeTab === TABS.ORDERS}
          onClick={() => setActiveTab(TABS.ORDERS)}
          icon={Package}
          label={t("admin.tabOrders")}
        />
        <TabButton active={activeTab === TABS.GIFT_BOXES} onClick={() => setActiveTab(TABS.GIFT_BOXES)} icon={Package} label={locale === "ar" ? "علب الهدايا" : "Gift boxes"} />
        
        {permittedTabs.includes(TABS.AFFILIATES) && (
          <TabButton
            active={activeTab === TABS.AFFILIATES}
            onClick={() => setActiveTab(TABS.AFFILIATES)}
            icon={Users}
            label={t("admin.tabAffiliates")}
          />
        )}
        {permittedTabs.includes(TABS.AFFILIATE_LEDGER) && (
          <TabButton 
            active={activeTab === TABS.AFFILIATE_LEDGER} 
            onClick={() => setActiveTab(TABS.AFFILIATE_LEDGER)} 
            icon={Tag} 
            label={t("admin.tabAffiliateLedger")} 
          />
        )}
        <TabButton
          active={activeTab === TABS.PRODUCTS}
          onClick={() => setActiveTab(TABS.PRODUCTS)}
          icon={Boxes}
          label={t("admin.tabProducts")}
        />
        {permittedTabs.includes(TABS.USERS) && (
          <TabButton 
            active={activeTab === TABS.USERS} 
            onClick={() => setActiveTab(TABS.USERS)} 
            icon={Users} 
            label={t("admin.tabUsers")} 
          />
        )}
      </div>

      <div className="mt-8">
        {activeTab === TABS.ORDERS && <OrdersTab />}
        {activeTab === TABS.AFFILIATES &&
          (permittedTabs.includes(TABS.AFFILIATES) ? <AffiliateRequestsTab /> : <RestrictedNotice />)}
        {activeTab === TABS.USERS && <UsersManagementTab />}
        {activeTab === TABS.AFFILIATE_LEDGER && <AffiliateLedgerTab />}
        {activeTab === TABS.PRODUCTS && <ProductsAndCollectionsTab />}
        {activeTab === TABS.GIFT_BOXES && <GiftBoxesTab />}
      </div>
    </div>
  );
}
