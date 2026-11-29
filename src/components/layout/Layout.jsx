import { useEffect, useState } from "react";
import Lenis from "lenis";
import { Link, Outlet, useLocation } from "react-router-dom";
import { Menu, X, LayoutDashboard, BarChart3, Wallet, ShoppingBag, User, Tag, House, Search, Store } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";
import { useLanguage } from "../../context/LanguageContext";
import { cn } from "../../lib/cn";
import Navbar from "./Navbar";
import Footer from "./Footer";
import NetworkBackground from "./NetworkBackground";
import RouteScrollManager from "./RouteScrollManager";
import { getSecondaryLink } from "../../lib/navigation";

function DashboardSidebar({ role }) {
  const location = useLocation();
  const { locale } = useLanguage();
  const [expanded, setExpanded] = useState(true);
  const isRTL = locale === "ar";

  const links = [
    ...(role === "Manager" || role === "Admin"
      ? [{ to: "/admin", label: isRTL ? "لوحة التحكم" : "Dashboard", icon: LayoutDashboard },
        { to: "/admin/promotions", label: isRTL ? "العروض" : "Promotions", icon: Tag },
        { to: "/admin/landing-page", label: isRTL ? "محتوى الصفحة" : "Homepage content", icon: Tag },
        { to: "/admin/analytics", label: isRTL ? "التحليلات" : "Analytics", icon: BarChart3 }]
      : [{ to: "/affiliate/dashboard", label: isRTL ? "لوحة المسوق" : "Affiliate dashboard", icon: Wallet }]),
    { to: "/shop", label: isRTL ? "تسوق" : "Shop", icon: ShoppingBag },
    { to: "/profile", label: isRTL ? "الملف الشخصي" : "Profile", icon: User },
  ];

  return (
      <aside
        id="dashboard-sidebar"
        dir={isRTL ? "rtl" : "ltr"}
        className={cn(
          "hidden flex-col overflow-y-auto border-line bg-transparent lg:sticky lg:top-16 lg:flex lg:h-[calc(100vh-4rem)] lg:shrink-0",
          isRTL ? "right-0 border-l" : "left-0 border-r",
          expanded ? "w-64" : "w-20",
          "z-50"
        )}
      >
        <button type="button" className="hidden h-14 items-center gap-3 px-6 text-start text-slate hover:text-ink lg:flex" onClick={() => setExpanded((open) => !open)} aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"} aria-expanded={expanded}>
          {expanded ? <X size={18} /> : <Menu size={18} />}{expanded && <span className="text-xs font-semibold uppercase tracking-wider">{isRTL ? "القائمة" : "Menu"}</span>}
        </button>
        <nav className="flex flex-col gap-2 p-3 pt-5 lg:pt-2">
          {links.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} title={!expanded ? label : undefined} className={cn("flex min-h-11 items-center gap-3 rounded-xl border px-3 text-sm font-medium shadow-sm backdrop-blur-md transition-colors", location.pathname === to ? "border-ink bg-ink text-white hover:bg-ink" : "border-white/75 bg-white/65 text-slate hover:bg-white/90", !expanded && "lg:justify-center lg:px-0")}>
              <Icon size={18} />{expanded && <span>{label}</span>}
            </Link>
          ))}
        </nav>
      </aside>
  );
}

export default function Layout() {
  const { role } = useAuth();
  const location = useLocation();
  const isAuthPage = location.pathname === "/login" || location.pathname === "/register";
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const lenis = new Lenis({ autoRaf: true, smoothWheel: true, syncTouch: false });
    return () => lenis.destroy();
  }, []);
  const hasDashboardSidebar =
    (location.pathname.startsWith("/admin") && (role === "Manager" || role === "Admin")) ||
    (location.pathname.startsWith("/affiliate/dashboard") && role === "Affiliate");
  const isManagerArea = location.pathname.startsWith("/admin") && (role === "Manager" || role === "Admin");

  return (
    <div className="site-shell relative isolate min-h-screen text-ink">
      <NetworkBackground color="0,0,0" />
      <div className={`relative z-[1] flex min-h-screen flex-col ${isAuthPage ? "" : "pb-20"} text-ink lg:pb-0`}>
        <RouteScrollManager />
        <Navbar />
        <main className="flex flex-1">
          {hasDashboardSidebar && <DashboardSidebar role={role} />}
          <div className="min-w-0 flex-1"><Outlet /></div>
        </main>
        <Footer />
        {!isAuthPage && <MobileStoreNav isManagerArea={isManagerArea} />}
      </div>
    </div>
  );
}

function MobileStoreNav({ isManagerArea = false }) {
  const { itemCount } = useCart();
  const { t, isRTL } = useLanguage();
  const { role, isAuthenticated, isAuthReady } = useAuth();
  const location = useLocation();
  const dashboard = isAuthReady && isAuthenticated ? getSecondaryLink(role, t) : null;
  const managerLinks = [
    { to: "/admin", label: isRTL ? "لوحة" : "Dashboard", icon: LayoutDashboard },
    { to: "/admin/promotions", label: isRTL ? "العروض" : "Offers", icon: Tag },
    { to: "/admin/landing-page", label: isRTL ? "المحتوى" : "Content", icon: Tag },
    { to: "/admin/analytics", label: isRTL ? "تحليلات" : "Analytics", icon: BarChart3 },
    { to: "/shop", label: isRTL ? "تسوق" : "Shop", icon: Store },
    { to: "/profile", label: isRTL ? "الملف الشخصي" : "Profile", icon: User },
  ];
  const links = [
    { to: "/", label: t("navbar.home"), icon: House },
    { action: true, label: t("navbar.search"), icon: Search },
    { to: "/shop", label: t("navbar.shop"), icon: Store },
    ...(dashboard ? [{ to: dashboard.to, label: dashboard.shortLabel, icon: LayoutDashboard }] : []),
    { pending: !isAuthReady, to: isAuthenticated ? "/profile" : "/login", label: !isAuthReady ? t("navbar.profile") : isAuthenticated ? t("navbar.profile") : t("auth.signInTitle"), icon: User },
    { to: "/cart", label: t("navbar.cart"), icon: ShoppingBag, count: itemCount },
  ];
  if (isManagerArea) {
    return <nav aria-label={isRTL ? "قائمة الإدارة" : "Admin navigation"} dir={isRTL ? "rtl" : "ltr"} className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 gap-0 border-t border-line bg-paper/95 px-1 pt-1.5 pb-[max(env(safe-area-inset-bottom),0.35rem)] shadow-[0_-8px_24px_rgba(0,0,0,0.06)] backdrop-blur lg:hidden">
      {managerLinks.map(({ to, label, icon: Icon }) => {
        const active = to === "/admin" ? location.pathname === to : location.pathname === to || location.pathname.startsWith(to + "/");
        return <Link key={to} to={to} aria-current={active ? "page" : undefined} className={cn("flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-0.5 py-1 text-[9px] font-medium leading-tight transition-colors", active ? "bg-ink text-white" : "text-slate hover:bg-black/5 hover:text-ink")}>
          <Icon size={18} strokeWidth={active ? 2 : 1.7} />
          <span className="max-w-full truncate">{label}</span>
        </Link>;
      })}
    </nav>;
  }
  return <nav aria-label={isRTL ? "التنقل الرئيسي" : "Main navigation"} className="fixed inset-x-0 bottom-0 z-40 grid border-t border-line bg-paper/95 px-1 pb-[max(env(safe-area-inset-bottom),0.35rem)] pt-2 backdrop-blur lg:hidden" style={{ gridTemplateColumns: `repeat(${links.length}, minmax(0, 1fr))` }}>
    {links.map(({ to, label, icon: Icon, count, action, pending }) => {
      const active = !action && (to === "/" ? location.pathname === "/" : location.pathname === to || (dashboard?.to === to && location.pathname.startsWith(to + "/")));
      const className = "relative flex min-w-0 flex-col items-center justify-center gap-1 py-1 text-[10px] font-medium " + (active ? "text-ink" : "text-slate");
      const content = <><span className="relative"><Icon size={21} strokeWidth={active ? 2 : 1.6}/>{count > 0 && <span className="absolute -right-2 -top-2 min-w-4 rounded-full bg-ink px-1 text-center text-[9px] leading-4 text-white">{count}</span>}</span><span className="max-w-full truncate">{label}</span></>;
      if (action) return <button key={label} type="button" aria-label={label} onClick={() => window.dispatchEvent(new Event("deja:mobile-search"))} className={className}>{content}</button>;
      if (pending) return <span key={label} aria-busy="true" className={className}>{content}</span>;
      return <Link key={label} to={to} className={className} aria-current={active ? "page" : undefined}>{content}</Link>;
    })}
  </nav>;
}
