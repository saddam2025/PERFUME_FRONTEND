import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowLeft, ArrowDown } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import api from "../api/axios";
import { mapApiProductToUiProduct } from "../lib/productHelpers";
import { resolveMediaUrl } from "../lib/mediaUrl";
import ProductCard from "../components/product/ProductCard";
import logo from "../assets/serb-logo.png";
import { landingMotion } from "../constants/landingMotion";
import menCategoryImage from "../assets/category-men.png";
import womenCategoryImage from "../assets/category-women.png";

const SPLASH_MIN_MS = 3000;
const SPLASH_MAX_MS = 3500;
// Module lifetime matches a browser page visit: returning to Home after the
// entrance has completed must not replay its intro or restart the page sequence.
let homeIntroHasPlayed = false;
const isVideoAsset = (src) => /\.(?:mp4|webm)(?:[?#]|$)/i.test(String(src || ""));
const FRAGRANCE_FAMILY_ART = new Set(["floral", "fruity", "gourmand", "citrus", "spicy", "aquatic", "aromatic", "sweet", "leather", "powdery", "oud", "chypre"]);

export default function Home() {
  const { t, isRTL, locale } = useLanguage();
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  const [featured, setFeatured] = useState([]);
  const [newArrivals, setNewArrivals] = useState([]);
  const [featuredLoading, setFeaturedLoading] = useState(true);
  const [featuredLoadError, setFeaturedLoadError] = useState(false);
  const [featuredRetry, setFeaturedRetry] = useState(0);
  const [fragranceTypes, setFragranceTypes] = useState([]);
  const [landingImage, setLandingImage] = useState("");
  const [landingContentReady, setLandingContentReady] = useState(false);
  const [fragranceLoopActive, setFragranceLoopActive] = useState(false);
  const marqueeResumeRef = useRef(null);
  const fragranceViewportRef = useRef(null);
  const fragranceTrackRef = useRef(null);
  const [activeGender, setActiveGender] = useState("men");
  const [splashVisible, setSplashVisible] = useState(() => document.documentElement.classList.contains("splash-active"));
  const [splashLeaving, setSplashLeaving] = useState(false);
  const splashFinishedRef = useRef(false);
  const visibleFragranceTypes = fragranceTypes
    .filter((type) => type.isActive !== false)
    .map((type) => ({
      ...type,
      displayName: (locale === "ar" ? type.nameAr : type.nameEn)?.trim() || type.key,
      art: FRAGRANCE_FAMILY_ART.has(String(type.key).toLowerCase()) ? String(type.key).toLowerCase() : "floral",
    }));

  const splashStartedAtRef = useRef(null);

  const pauseFragranceMarquee = () => {
    window.clearTimeout(marqueeResumeRef.current);
    if (fragranceTrackRef.current) fragranceTrackRef.current.dataset.paused = "true";
  };
  const resumeFragranceMarqueeSoon = () => {
    window.clearTimeout(marqueeResumeRef.current);
    marqueeResumeRef.current = window.setTimeout(() => {
      if (fragranceTrackRef.current) fragranceTrackRef.current.dataset.paused = "false";
    }, 2200);
  };

  useEffect(() => () => window.clearTimeout(marqueeResumeRef.current), []);

  useLayoutEffect(() => {
    const viewport = fragranceViewportRef.current;
    const track = fragranceTrackRef.current;
    if (!viewport || !track) return undefined;

    let cards = [...track.children];
    let frameId = 0;
    let previousTime = 0;
    let distance = 0;
    let step = 0;
    let period = 0;
    let looping = false;

    const updatePositions = () => {
      cards = [...track.children];
      const firstCard = cards[0];
      if (!firstCard || !cards.length) {
        setFragranceLoopActive(false);
        return;
      }
      const cardWidth = firstCard.getBoundingClientRect().width;
      const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
      step = cardWidth + gap;
      period = cards.length * step;
      const fits = Math.max(1, Math.floor((viewport.clientWidth + gap) / Math.max(step, 1)));
      looping = cards.length >= fits && cards.length > 1 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      setFragranceLoopActive((current) => current === looping ? current : looping);
      distance = 0;
      cards.forEach((card, index) => {
        card.style.position = looping ? "absolute" : "";
        card.style.insetBlockStart = looping ? "0" : "";
        card.style.insetInlineStart = "";
        card.style.left = looping ? "0" : "";
        card.style.top = looping ? "0" : "";
        card.style.transform = "";
        if (looping) card.style.willChange = "transform";
        else card.style.willChange = "";
      });
      if (looping && !frameId) frameId = requestAnimationFrame(animate);
      if (!looping && frameId) {
        cancelAnimationFrame(frameId);
        frameId = 0;
        previousTime = 0;
      }
    };

    const placeCards = () => {
      const rtl = viewport.closest("[dir='rtl']") !== null;
      cards.forEach((card, index) => {
        const start = rtl ? period - step * (index + 1) : step * index;
        const x = rtl ? (start + distance) % period : ((start - distance) % period + period) % period;
        card.style.transform = `translate3d(${x}px, 0, 0)`;
      });
    };

    function animate(time) {
      if (looping && track.dataset.paused !== "true" && period > 0) {
        if (previousTime) distance = (distance + Math.min(time - previousTime, 50) * 0.026) % period;
        placeCards();
      }
      previousTime = time;
      frameId = looping ? requestAnimationFrame(animate) : 0;
    }

    updatePositions();
    const resizeObserver = new ResizeObserver(updatePositions);
    resizeObserver.observe(viewport);
    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      cards.forEach((card) => { card.style.transform = ""; card.style.position = ""; card.style.top = ""; card.style.left = ""; card.style.insetBlockStart = ""; card.style.insetInlineStart = ""; card.style.willChange = ""; });
    };
  }, [visibleFragranceTypes.length, isRTL]);

  const completeSplash = useCallback(() => {
    if (splashFinishedRef.current) return;
    splashFinishedRef.current = true;
    setSplashVisible(false);
    setSplashLeaving(false);
    document.documentElement.classList.remove("splash-active");
    try {
      sessionStorage.setItem("deja-splash-seen", "true");
    } catch {
      // Storage can be unavailable; keep the splash behavior graceful.
    }
    document.dispatchEvent(new Event("deja:splash-ended"));
  }, []);

  useEffect(() => {
    const strip = document.querySelector(".gender-showcase-strip");
    const cards = [...document.querySelectorAll("[data-gender-section]")];
    if (!strip || !cards.length) return undefined;
    let frame = 0;
    const updateActiveCard = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const stripRect = strip.getBoundingClientRect();
        const centerX = stripRect.left + stripRect.width / 2;
        const visible = cards
          .map((card) => {
            const rect = card.getBoundingClientRect();
            const visibleWidth = Math.max(0, Math.min(rect.right, stripRect.right) - Math.max(rect.left, stripRect.left));
            const visibleHeight = Math.max(0, Math.min(rect.bottom, stripRect.bottom) - Math.max(rect.top, stripRect.top));
            const visibleRatio = (visibleWidth * visibleHeight) / Math.max(1, rect.width * rect.height);
            return { card, rect, visibleRatio, centerDistance: Math.abs(rect.left + rect.width / 2 - centerX) };
          })
          .filter(({ visibleRatio }) => visibleRatio > 0);
        if (!visible.length) return;
        const mostVisible = visible.reduce((best, item) => {
          if (item.visibleRatio > best.visibleRatio + 0.01) return item;
          if (Math.abs(item.visibleRatio - best.visibleRatio) <= 0.01 && item.centerDistance < best.centerDistance) return item;
          return best;
        });
        setActiveGender(mostVisible.card.dataset.genderSection);
      });
    };
    strip.addEventListener("scroll", updateActiveCard, { passive: true });
    window.addEventListener("scroll", updateActiveCard, { passive: true });
    window.addEventListener("resize", updateActiveCard);
    updateActiveCard();
    return () => {
      cancelAnimationFrame(frame);
      strip.removeEventListener("scroll", updateActiveCard);
      window.removeEventListener("scroll", updateActiveCard);
      window.removeEventListener("resize", updateActiveCard);
    };
  }, []);

  const genderSections = [
    { key: "men", title: t("shop.genderOptions.men"), image: menCategoryImage, to: "/shop?gender=men", description: locale === "ar" ? "اكتشف اختياراتنا الرجالية" : "Explore our fragrances for him." },
    { key: "women", title: t("shop.genderOptions.women"), image: womenCategoryImage, to: "/shop?gender=women", description: locale === "ar" ? "روائح تعبّر عن حضورك" : "Find a scent that feels like you." },
  ];

  const heroMedia = landingImage;
  const heroMediaIsVideo = isVideoAsset(heroMedia);

  useLayoutEffect(() => {
    const html = document.documentElement;
    html.classList.add("home-intro-pending");
    const releasePageMotion = () => {
      html.classList.remove("home-intro-pending");
      document.dispatchEvent(new Event("deja:home-intro-complete"));
    };
    if (splashVisible || !landingContentReady) return undefined;
    if (homeIntroHasPlayed || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      homeIntroHasPlayed = true;
      releasePageMotion();
      return undefined;
    }
    const hero = document.querySelector(".home-editorial-hero");
    const navbar = document.querySelector(".site-navbar");
    const media = hero?.querySelector(".home-editorial-media");
    const photo = hero?.querySelector(".home-editorial-image");
    const textItems = hero ? [
      hero.querySelector(".home-hero-eyebrow"),
      hero.querySelector(".home-hero-title"),
      hero.querySelector(".home-hero-description"),
      ...hero.querySelectorAll(".home-hero-actions > *"),
    ].filter(Boolean) : [];
    if (!hero || !navbar || !media || !textItems.length) {
      homeIntroHasPlayed = true;
      releasePageMotion();
      return undefined;
    }

    let timeline;
    let loadTimer;
    let waitingForPhoto = false;
    const readyEvent = heroMediaIsVideo ? "loadeddata" : "load";
    const cleanPhotoListeners = () => {
      if (!photo || !waitingForPhoto) return;
      photo.removeEventListener(readyEvent, startTimeline);
      photo.removeEventListener("error", startTimeline);
      waitingForPhoto = false;
    };

    const context = gsap.context(() => {
      gsap.set(hero, { autoAlpha: 1 });
      gsap.set(navbar, { autoAlpha: 0, y: landingMotion.position.navbarStart });
      gsap.set(media, { autoAlpha: 1, scale: landingMotion.imageScale, transformOrigin: "50% 50%" });
      gsap.set(textItems, { autoAlpha: 1, y: landingMotion.textDistance });

      timeline = gsap.timeline({ paused: true });
      timeline
        .to(navbar, { autoAlpha: 1, y: 0, duration: landingMotion.duration.navbar, ease: landingMotion.ease.enter }, 0)
        .addLabel("media")
        .to(media, { autoAlpha: 1, scale: landingMotion.imageScaleEnd, duration: landingMotion.duration.image, ease: landingMotion.ease.image }, "media")
        .to(textItems, { autoAlpha: 1, y: 0, duration: landingMotion.duration.text, ease: landingMotion.ease.text, stagger: landingMotion.stagger }, `media+=${landingMotion.textDelay}`);
      timeline.eventCallback("onComplete", () => {
        homeIntroHasPlayed = true;
        releasePageMotion();
      });
    }, hero);

    function startTimeline() {
      window.clearTimeout(loadTimer);
      cleanPhotoListeners();
      timeline?.play(0);
    }

    const mediaReady = heroMediaIsVideo ? photo?.readyState >= 2 : photo?.complete;
    if (photo?.getAttribute("src") && !mediaReady) {
      waitingForPhoto = true;
      photo.addEventListener(readyEvent, startTimeline, { once: true });
      photo.addEventListener("error", startTimeline, { once: true });
      loadTimer = window.setTimeout(startTimeline, landingMotion.imageFallback * 1000);
    } else {
      startTimeline();
    }

    return () => {
      window.clearTimeout(loadTimer);
      cleanPhotoListeners();
      timeline?.kill();
      context.revert();
    };
  }, [splashVisible, landingContentReady]);

  useEffect(() => () => {
    document.documentElement.classList.remove("home-intro-pending");
  }, []);

  useEffect(() => {
    if (!splashVisible) return undefined;
    const html = document.documentElement;
    if (splashStartedAtRef.current === null) splashStartedAtRef.current = performance.now();
    const startedAt = splashStartedAtRef.current;
    const fade = parseFloat(getComputedStyle(html).getPropertyValue("--motion-splash-fade")) || 280;
    const latestHideAt = startedAt + Math.max(SPLASH_MIN_MS, SPLASH_MAX_MS - fade);
    let hideTimer;
    let finishTimer;
    let leaving = false;

    const dismiss = () => {
      if (leaving) return;
      leaving = true;
      setSplashLeaving(true);
      // transitionend is not guaranteed (for example after HMR or a style change).
      finishTimer = window.setTimeout(completeSplash, fade + 120);
    };
    let pageReadyAt = document.readyState === "complete" ? startedAt : null;
    const scheduleHide = () => {
      const elapsed = performance.now() - startedAt;
      const targetElapsed = pageReadyAt === null
        ? latestHideAt - startedAt
        : Math.min(Math.max(SPLASH_MIN_MS, pageReadyAt - startedAt), latestHideAt - startedAt);
      window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(dismiss, Math.max(0, targetElapsed - elapsed));
    };
    const onReady = () => {
      pageReadyAt = performance.now();
      scheduleHide();
    };

    scheduleHide();
    if (pageReadyAt === null) window.addEventListener("load", onReady, { once: true });

    return () => {
      window.clearTimeout(hideTimer);
      window.clearTimeout(finishTimer);
      window.removeEventListener("load", onReady);
    };
  }, [splashVisible, completeSplash]);

  const finishSplash = (event) => {
    if (event && (event.target !== event.currentTarget || event.propertyName !== "opacity")) return;
    completeSplash();
  };

  // Load popularity, discount, and arrival sections from the live catalog.
  useEffect(() => {
    let cancelled = false;

    async function fetchFeatured() {
      setFeaturedLoading(true);
      try {
        const { data } = await api.get("/products/home-sections", { timeout: 30000 });
        const results = (Array.isArray(data?.data?.bestSellers) ? data.data.bestSellers : []).map(mapApiProductToUiProduct).filter(Boolean);
        const arrivals = (Array.isArray(data?.data?.newArrivals) ? data.data.newArrivals : []).map(mapApiProductToUiProduct).filter(Boolean);
        if (!cancelled) {
          setFeatured(results);
          setNewArrivals(arrivals);
          setFeaturedLoadError(false);
        }
      } catch {
        if (!cancelled) {
          setFeatured([]);
          setNewArrivals([]);
          setFeaturedLoadError(true);
          window.setTimeout(() => {
            if (!cancelled && featuredRetry < 2) setFeaturedRetry((value) => value + 1);
          }, 1800);
        }
      } finally {
        if (!cancelled) setFeaturedLoading(false);
      }
    }

    fetchFeatured();
    return () => {
      cancelled = true;
    };
  }, [featuredRetry]);

  useEffect(() => {
    let cancelled = false;
    async function loadHomepageContent() {
      try {
        const { data } = await api.get("/homepage-content");
        const types = data?.fragranceTypes || [];
        if (!cancelled) { setFragranceTypes(types); setLandingImage(resolveMediaUrl(data?.landingImage?.imageUrl, api.defaults.baseURL)); }
      } catch { if (!cancelled) { setFragranceTypes([]); setLandingImage(""); } }
      finally { if (!cancelled) setLandingContentReady(true); }
    }
    loadHomepageContent();
    return () => { cancelled = true; };
  }, [locale]);


  return (
    <>
      {splashVisible && <div className={`site-splash${splashLeaving ? " is-leaving" : ""}`} onTransitionEnd={finishSplash} aria-hidden="true">
        <div className="site-splash-content">
          <img src={logo} alt="" className="site-splash-logo" />
          <span className="site-splash-loader" />
        </div>
      </div>}
      <section className="home-editorial-hero" data-motion-hero aria-label={locale === "ar" ? "الواجهة الرئيسية" : "Store landing page"} dir={isRTL ? "rtl" : "ltr"}>
        <div className="home-editorial-media" aria-hidden="true">
          {heroMedia && (heroMediaIsVideo
            ? <video className="home-editorial-image" src={heroMedia} autoPlay muted loop playsInline preload="metadata" />
            : <img className="home-editorial-image" src={heroMedia} alt="" fetchPriority="high" loading="eager" />)}
          <div className="home-editorial-shade" />
        </div>
        <div className="home-editorial-copy">
          <p className="home-hero-eyebrow label-tracked">{t("hero.eyebrow")}</p>
          <h1 className="home-hero-title whitespace-pre-line">{t("hero.subtitle")}</h1>
          {t("hero.body") && <p className="home-hero-description">{t("hero.body")}</p>}
          <div className="home-hero-actions">
            <Link to="/shop" className="home-hero-primary">{t("hero.cta")} <ArrowIcon size={17} /></Link>
            <Link to="/affiliate/join" className="home-hero-secondary">{t("navbar.joinAffiliate")} <ArrowIcon size={16} /></Link>
          </div>
        </div>
        <a className="home-hero-scroll" href="#shop-by-gender" aria-label={t("home.shopByGender")}><ArrowDown size={17} /></a>
      </section>

      <section id="shop-by-gender" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8" dir={isRTL ? "rtl" : "ltr"}>
        <header className="network-layer mx-auto max-w-5xl px-5 py-6 text-center sm:px-8 sm:py-8">
          <p className="label-tracked text-accent-deep">{t("home.shopByGender")}</p>
          <h2 className="font-display mt-2 text-3xl font-extrabold tracking-tightest sm:text-4xl">{t("home.shopByGender")}</h2>
        </header>

        <nav aria-label={t("home.shopByGender")} className="sticky top-[72px] z-20 mx-auto mt-5 flex w-fit max-w-full flex-wrap justify-center gap-2 rounded-full border border-white/80 bg-white/80 p-2 shadow-lg backdrop-blur-lg">
          {genderSections.map((category) => <button key={category.key} type="button" aria-pressed={activeGender === category.key} onClick={() => {
            setActiveGender(category.key);
            const target = document.getElementById(`gender-${category.key}`);
            const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            target?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
          }} className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${activeGender === category.key ? "bg-ink text-white" : "text-slate hover:bg-paper-dim hover:text-ink"}`}>
            {category.title}
          </button>)}
        </nav>

        <div className="gender-showcase-strip mx-auto mt-6 flex max-w-5xl snap-x snap-mandatory gap-4 overflow-x-auto pb-3 sm:mt-8 sm:gap-5 md:grid md:grid-cols-2 md:overflow-visible md:pb-0">
          {genderSections.map((category) => <article id={`gender-${category.key}`} key={category.key} data-gender-section={category.key} onPointerEnter={(event) => { if (event.pointerType === "mouse") setActiveGender(category.key); }} className={`network-layer flex w-[min(86vw,360px)] shrink-0 scroll-mt-28 snap-center flex-col overflow-hidden transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-1 md:w-auto md:min-w-0 ${activeGender === category.key ? "border-ink/25 shadow-[0_18px_50px_rgba(14,14,16,0.12)]" : ""}`}>
            <div className="gender-showcase-media flex h-[270px] items-center justify-center overflow-hidden bg-white/60 p-3 sm:h-[300px] md:h-[280px]">
              <img src={category.image} alt={category.title} loading="lazy" className="h-full w-full object-contain" />
            </div>
            <div className="flex flex-1 flex-col items-center justify-center px-5 py-6 text-center sm:px-7">
              <span className="label-tracked text-accent-deep">{String(genderSections.findIndex((entry) => entry.key === category.key) + 1).padStart(2, "0")}</span>
              <h3 className="font-display mt-3 text-3xl font-extrabold tracking-tightest sm:text-4xl">{category.title}</h3>
              <p className="mt-3 max-w-sm text-sm leading-7 text-slate">{category.description}</p>
              <Link to={category.to} data-motion-interactive className="mt-6 inline-flex min-h-11 items-center gap-3 rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-[#b28d69]">
                {t("featured.viewAll")} <ArrowIcon size={16} />
              </Link>
            </div>
          </article>)}
        </div>
      </section>

      {/* Featured collection */}
      <section id="featured-collection" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="flex flex-col gap-2 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="label-tracked text-accent-deep">{t("featured.eyebrow")}</p>
            <h2 className="font-display mt-2 text-3xl font-extrabold tracking-tightest sm:text-4xl">
              {t("featured.title")}
            </h2>
            <p className="mt-2 max-w-md text-sm text-slate">{t("featured.body")}</p>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:gap-x-8" data-motion-stagger>
          {featured.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
        {featuredLoading && featured.length === 0 && <p role="status" className="mt-6 text-center text-sm text-slate">{locale === "ar" ? "جاري تحميل العطور..." : "Loading perfumes..."}</p>}
        {featuredLoadError && featured.length === 0 && <div role="status" className="mt-6 text-center text-sm text-slate"><p>{locale === "ar" ? "تعذر تحميل العطور." : "Could not load perfumes."}</p><button type="button" onClick={() => setFeaturedRetry((value) => value + 1)} className="mt-2 underline underline-offset-4">{locale === "ar" ? "إعادة المحاولة" : "Try again"}</button></div>}
        {!featuredLoading && !featuredLoadError && featured.length === 0 && <p className="mt-6 text-center text-sm text-slate">{locale === "ar" ? "لا توجد عطور متاحة حاليًا." : "No perfumes are currently available."}</p>}
        <div className="mt-10 flex justify-center"><Link to="/shop" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-ink px-6 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-ink hover:text-white">{t("featured.viewAll")} <ArrowIcon size={15} strokeWidth={2} /></Link></div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8" dir={isRTL ? "rtl" : "ltr"}>
        <div className="network-layer overflow-hidden py-5 sm:py-7">
          <div className="mb-5 flex items-end justify-between gap-4 px-5 sm:mb-7 sm:px-8">
            <div>
              <p className="label-tracked text-accent-deep">{locale === "ar" ? "اكتشف عائلات الروائح" : "SCENT PROFILES"}</p>
              <h2 className="font-display mt-1 text-2xl font-extrabold tracking-tightest sm:text-3xl">{t("home.shopByFamily")}</h2>
            </div>
            <Link to="/shop" className="shrink-0 text-xs font-semibold underline underline-offset-4 sm:text-sm">{t("featured.viewAll")}</Link>
          </div>
          {visibleFragranceTypes.length ? <div ref={fragranceViewportRef} className={`fragrance-type-marquee ${isRTL ? "is-rtl" : ""} ${fragranceLoopActive ? "is-looping" : ""}`} role="list" aria-label={t("home.shopByFamily")} onPointerDown={pauseFragranceMarquee} onPointerUp={resumeFragranceMarqueeSoon} onPointerCancel={resumeFragranceMarqueeSoon} onPointerLeave={resumeFragranceMarqueeSoon}>
            <div ref={fragranceTrackRef} className="fragrance-type-track">
                {visibleFragranceTypes.map((type) => <Link key={type.key} role="listitem" to={"/shop?family=" + encodeURIComponent(type.key)} className="fragrance-type-card group relative snap-start overflow-hidden rounded-2xl border border-line" aria-label={type.displayName}>
                  {type.imageUrl ? (
                    <img src={resolveMediaUrl(type.imageUrl, api.defaults.baseURL)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
                  ) : (
                    <span className={`fragrance-family-art art-${type.art}`} aria-hidden="true"><span className="fragrance-family-bottle" /></span>
                  )}
                  <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/5 to-transparent" />
                  <span className="absolute inset-x-4 bottom-4 z-10 flex items-end justify-between gap-2 text-start text-base font-semibold leading-tight text-white sm:text-lg"><span>{type.displayName}</span><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/50 bg-black/15"><ArrowIcon size={15} /></span></span>
                </Link>)}
            </div>
          </div> : <p className="px-5 text-sm text-slate sm:px-8">{locale === "ar" ? "لا توجد أنواع عطور منشورة حاليًا." : "No fragrance types are published yet."}</p>}
          <p className="mt-4 px-5 text-[11px] text-slate sm:px-8">{locale === "ar" ? "اكتشف العائلة العطرية الأقرب لذوقك" : "Find the fragrance family that fits your mood"}</p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="border-b border-line pb-6"><h2 className="font-display text-3xl font-extrabold tracking-tightest">{t("home.newArrivals")}</h2></div>
        <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:gap-x-8" data-motion-stagger>{newArrivals.map((product) => <ProductCard key={product.id} product={product} />)}</div>
        {featuredLoading && newArrivals.length === 0 && <p role="status" className="mt-6 text-center text-sm text-slate">{locale === "ar" ? "جاري تحميل العطور..." : "Loading perfumes..."}</p>}
        {featuredLoadError && newArrivals.length === 0 && <p role="status" className="mt-6 text-center text-sm text-slate">{locale === "ar" ? "تعذر تحميل العطور. يمكنك إعادة المحاولة من قسم الأكثر مبيعًا." : "Could not load perfumes. Retry from Best Sellers above."}</p>}
        <div className="mt-10 flex justify-center"><Link to="/shop" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-ink px-6 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-ink hover:text-white">{t("featured.viewAll")} <ArrowIcon size={15} strokeWidth={2} /></Link></div>
      </section>

      <section className="home-affiliate-invite" dir={isRTL ? "rtl" : "ltr"}>
        <div>
          <p className="label-tracked">{t("affiliate.eyebrow")}</p>
          <h2>{t("affiliate.title")}</h2>
          <p>{t("affiliate.body")}</p>
        </div>
        <Link to="/affiliate/join">{t("affiliate.joinCta")} <ArrowIcon size={16} /></Link>
      </section>
    </>
  );
}

