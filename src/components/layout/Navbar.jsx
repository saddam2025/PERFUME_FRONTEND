// Navbar.jsx
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate, useLocation } from "react-router-dom";
import { User, LayoutDashboard, ShoppingBag, Menu, X, Globe, LogOut, Search, MoveUpRight } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import { cn } from "../../lib/cn";
import logo from "../../assets/serb-logo.png";
import api from "../../api/axios";
import { getSecondaryLink } from "../../lib/navigation";

function NavLinks({ className, onLinkClick, compact = false, includeShop = true }) {
  const { t } = useLanguage();
  const links = [
    { to: "/shop",        label: t("navbar.shop") },
    { to: "/collections", label: t("navbar.collections") },
    { to: "/about",       label: t("navbar.about") },
    { to: "/contact",     label: t("navbar.contact") },
  ];
  return (
    <nav className={className} data-motion-nav>
      {links.filter((link) => includeShop || link.to !== "/shop").map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          onClick={onLinkClick}
          className={({ isActive }) =>
            cn(
              cn("label-tracked transition-colors hover:text-ink", compact ? "text-[11px] uppercase tracking-[0.14em]" : "text-sm"),
              isActive ? "text-ink" : "text-slate"
            )
          }
        >
          {link.label}
        </NavLink>
      ))}
    </nav>
  );
}

export default function Navbar() {
  const { t, locale, toggleLocale, isRTL } = useLanguage();
  const { itemCount } = useCart();
  const { user, isAuthenticated, isAuthReady, logout, role } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoError, setLogoError]   = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const searchRef = useRef(null);
  const mobileSearchToggleRef = useRef(null);
  const mobileMenuRef = useRef(null);
  const mobileMenuToggleRef = useRef(null);
  const ctaRef = useRef(null);
  const suggestionController = useRef(null);
  const navigate = useNavigate();

  const secondaryLink = isAuthReady && isAuthenticated ? getSecondaryLink(role, t) : null;
  const showAffiliateJoin = isAuthReady && (!isAuthenticated || (role !== "Manager" && role !== "Admin" && role !== "Affiliate"));
  const isManagementRoute = location.pathname.startsWith("/admin") || location.pathname.startsWith("/affiliate/dashboard");

  useEffect(() => {
    const openSearch = () => setMobileSearchOpen(true);
    window.addEventListener("deja:mobile-search", openSearch);
    return () => window.removeEventListener("deja:mobile-search", openSearch);
  }, []);

  useEffect(() => {
    const root = ctaRef.current;
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !window.matchMedia("(pointer: fine)").matches) return undefined;
    const onMove = (event) => {
      const rect = root.getBoundingClientRect();
      const dx = (event.clientX - rect.left - rect.width / 2) / Math.max(rect.width / 2, 1);
      const dy = (event.clientY - rect.top - rect.height / 2) / Math.max(rect.height / 2, 1);
      root.style.setProperty("--magnet-x", `${Math.max(-1, Math.min(1, dx)) * 3}px`);
      root.style.setProperty("--magnet-y", `${Math.max(-1, Math.min(1, dy)) * 3}px`);
    };
    const reset = () => { root.style.setProperty("--magnet-x", "0px"); root.style.setProperty("--magnet-y", "0px"); };
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerleave", reset);
    return () => { root.removeEventListener("pointermove", onMove); root.removeEventListener("pointerleave", reset); };
  }, []);

  useEffect(() => {
    if (mobileSearchOpen) searchRef.current?.querySelector("input")?.focus();
  }, [mobileSearchOpen]);

  useEffect(() => {
    if (!mobileSearchOpen) return undefined;
    const closeSearchOnOutsidePointer = (event) => {
      if (searchRef.current?.contains(event.target) || mobileSearchToggleRef.current?.contains(event.target)) return;
      suggestionController.current?.abort();
      setSuggestionsOpen(false);
      setMobileSearchOpen(false);
    };
    document.addEventListener("pointerdown", closeSearchOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeSearchOnOutsidePointer);
  }, [mobileSearchOpen]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const closeOnOutsidePointer = (event) => {
      if (mobileMenuRef.current?.contains(event.target) || mobileMenuToggleRef.current?.contains(event.target)) return;
      setMobileOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (!mobileSearchOpen && window.matchMedia("(max-width: 1023px)").matches) return undefined;
    if (searchTerm.trim().length < 2) return undefined;
    const controller = new AbortController();
    suggestionController.current = controller;
    const timer = window.setTimeout(async () => {
      try {
        const { data } = await api.get("/products/suggest", { params: { q: searchTerm.trim() }, signal: controller.signal });
        if (!controller.signal.aborted) {
          setSuggestions(Array.isArray(data) ? data.slice(0, 6) : []);
          setSuggestionsOpen(true);
        }
      } catch {
        if (!controller.signal.aborted) setSuggestions([]);
      }
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchTerm, mobileSearchOpen]);

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        suggestionController.current?.abort();
        setSuggestionsOpen(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        suggestionController.current?.abort();
        setSuggestionsOpen(false);
        setMobileSearchOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  const submitSearch = (event) => {
    event.preventDefault();
    const term = searchTerm.trim();
    if (!term) return;
    setSuggestionsOpen(false);
    setMobileSearchOpen(false);
    navigate(`/shop?search=${encodeURIComponent(term)}`);
  };

  const apiOrigin = (api.defaults.baseURL || "").replace(/\/api\/?$/, "");

  return (
    <header
      dir={isRTL ? "rtl" : "ltr"}
      className="site-navbar sticky top-0 z-50 border-b border-line bg-paper/95 backdrop-blur-sm"
    >
      <div data-guest={isAuthReady && !isAuthenticated ? "true" : undefined} className="site-nav-inner mx-auto flex h-16 min-w-0 max-w-screen-2xl items-center gap-2 px-4 sm:gap-4 sm:px-8 xl:px-10">
        <button
          ref={mobileMenuToggleRef}
          type="button"
          className="flex h-9 w-9 shrink-0 items-center justify-center text-ink lg:hidden"
          onClick={() => setMobileOpen((open) => !open)}
          aria-label="Toggle menu"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X size={22} strokeWidth={1.75} /> : <Menu size={22} strokeWidth={1.75} />}
        </button>

        <Link to="/" className="flex shrink-0 items-center lg:me-8" aria-label="Home">
          {!logoError ? (
            <img
              src={logo}
              alt="SERB سِرب"
              className="h-9 w-9 object-contain lg:h-12 lg:w-12"
              onError={() => setLogoError(true)}
              onLoad={(e) => {
                if (e.currentTarget.naturalWidth <= 1) setLogoError(true);
              }}
            />
          ) : (
            <span className="font-display text-sm font-semibold tracking-tightest">SERB FRAGRANCES</span>
          )}
        </Link>

        <NavLinks compact className="site-nav-pill hidden min-w-0 items-center justify-center gap-4 xl:gap-6 lg:flex" />

        <div className="site-nav-tools ms-auto flex shrink-0 items-center gap-1.5 lg:ms-0 lg:gap-3">
          <Link to="/affiliate/join" className="site-nav-utility hidden whitespace-nowrap text-xs font-semibold text-slate transition-colors hover:text-ink xl:inline-flex">{t("navbar.joinAffiliate")}</Link>
          {secondaryLink && (
            <Link to={secondaryLink.to} className="hidden items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate transition-colors hover:text-ink lg:flex">
              <LayoutDashboard size={16} strokeWidth={1.75} />
              <span>{secondaryLink.label}</span>
            </Link>
          )}
          {isAuthReady && !isAuthenticated ? (
            <>
              <Link to="/login" className="site-nav-utility hidden items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate transition-colors hover:text-ink lg:flex" aria-label="Account">
                <User size={16} strokeWidth={1.75} />{t("auth.signInTitle") || "Sign In"}
              </Link>
              <Link ref={ctaRef} to="/register" className="site-nav-register hidden items-center gap-2 text-xs font-semibold uppercase tracking-wider lg:flex">
                {t("auth.signUpTitle") || "Register"}<span aria-hidden="true"><MoveUpRight size={14} /></span>
              </Link>
            </>
          ) : isAuthReady ? (
            <>
              <Link to="/profile" className="hidden min-w-0 items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink transition-colors hover:text-slate lg:flex" aria-label="Profile">
                <User size={16} strokeWidth={1.75} />
                <span className="max-w-24 truncate">{user?.name || user?.firstName || user?.email || t("navbar.profile")}</span>
              </Link>
              <button onClick={logout} className="hidden items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate transition-colors hover:text-red-500 lg:flex" aria-label="Logout">
                <LogOut size={16} strokeWidth={1.75} />
                <span>{t("auth.logout") || "Logout"}</span>
              </button>
            </>
          ) : null}

          <button
            type="button"
            onClick={toggleLocale}
            className="site-nav-language order-3 flex h-9 shrink-0 items-center gap-1 rounded-full border border-line px-2.5 text-xs font-semibold text-ink transition-colors hover:border-ink lg:order-1 lg:px-3"
            aria-label="Toggle language"
          >
            <Globe size={14} strokeWidth={1.75} />
            <span>{locale === "en" ? "AR" : "EN"}</span>
          </button>

          {isManagementRoute && <button ref={mobileSearchToggleRef} type="button" onClick={() => setMobileSearchOpen((open) => !open)} className="order-2 flex h-9 w-9 shrink-0 items-center justify-center text-ink lg:hidden" aria-label={t("navbar.search")} aria-expanded={mobileSearchOpen}>
            {mobileSearchOpen ? <X size={19} /> : <Search size={19} />}
          </button>}

          <form ref={searchRef} onSubmit={submitSearch} className={cn("min-w-0 lg:order-2", mobileSearchOpen ? "mobile-search-panel absolute top-[calc(100%+0.5rem)] z-50 block lg:static lg:inset-auto lg:top-auto lg:z-auto" : "relative hidden lg:block")}>
            <label className="sr-only" htmlFor="navbar-search">{t("navbar.search")}</label>
            <div className="site-nav-search flex items-center rounded-full border border-line bg-paper px-1">
              <Search className="ms-2 shrink-0 text-slate" size={15} />
              <input id="navbar-search" value={searchTerm} onChange={(event) => { const nextTerm = event.target.value; setSearchTerm(nextTerm); setSuggestionsOpen(true); if (nextTerm.trim().length < 2) setSuggestions([]); }} onFocus={() => { if (suggestions.length) setSuggestionsOpen(true); }} placeholder={t("navbar.searchPlaceholder")} className="w-full min-w-0 bg-transparent px-2 py-2 text-xs outline-none lg:w-32 lg:text-sm xl:w-40" />
            </div>
            {suggestionsOpen && searchTerm.trim().length >= 2 && <div className="absolute start-0 top-full z-[60] mt-1 w-full min-w-64 border border-line bg-paper shadow-lg">
              {suggestions.length ? suggestions.map((suggestion) => <button key={suggestion._id} type="button" onClick={() => { setSuggestionsOpen(false); setMobileSearchOpen(false); navigate(`/product/${suggestion._id}`); }} className="flex w-full items-center gap-3 border-b border-line p-3 text-start last:border-b-0 hover:bg-paper-dim">
                <img src={suggestion.image ? `${apiOrigin}${suggestion.image}` : ""} alt="" className="h-12 w-10 shrink-0 bg-paper-dim object-cover" />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{locale === "ar" ? suggestion.nameAr || suggestion.name : suggestion.name}</span><span className="block truncate text-xs text-slate">{suggestion.brand}</span></span>
                <span className="shrink-0 text-xs text-slate">{t("navbar.fromPrice")} {suggestion.minPrice} {t("common.currency")}</span>
              </button>) : <p className="px-3 py-3 text-sm text-slate">{t("navbar.noSuggestions")}</p>}
            </div>}
          </form>

          <Link
            to="/cart"
            data-motion-interactive
            className={cn("site-nav-cart order-1 relative h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-paper-dim lg:order-3", isManagementRoute ? "flex" : "hidden lg:flex")}
            aria-label={t("navbar.cart")}
          >
            <ShoppingBag size={20} strokeWidth={1.75} />
            {itemCount > 0 && (
              <span
                className={cn(
                  "absolute -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-ink px-1 text-[10px] font-bold text-paper",
                  isRTL ? "-left-1" : "-right-1"
                )}
              >
                {itemCount}
              </span>
            )}
          </Link>

        </div>
      </div>

      {/* ── Mobile dropdown ── */}
      {mobileOpen && (
        <div ref={mobileMenuRef} className={cn("border-t border-line bg-paper lg:hidden", isRTL ? "text-right" : "text-left")}>
          <NavLinks
            className="flex flex-col gap-5 px-4 pt-6 sm:px-6"
            includeShop={false}
            onLinkClick={() => setMobileOpen(false)}
          />

          <div className="mt-5 flex flex-col gap-4 border-t border-line px-4 py-6 sm:px-6">
            {isAuthReady && (isAuthenticated ? (
              <button onClick={() => { logout(); setMobileOpen(false); }} className="flex items-center gap-2.5 text-sm font-semibold text-slate hover:text-red-500">
                <LogOut size={18} strokeWidth={1.75} />{t("auth.logout")}
              </button>
            ) : (
              <Link to="/register" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5 text-sm font-semibold text-slate hover:text-ink">
                <User size={18} strokeWidth={1.75} />{t("auth.signUpTitle")}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}

