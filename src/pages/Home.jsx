import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowLeft, Users, ChevronLeft, ChevronRight } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import api from "../api/axios";
import { mapApiProductToUiProduct } from "../lib/productHelpers";
import ProductCard from "../components/product/ProductCard";
import logo from "../assets/serb-logo.png";
import NotchedCard from "../components/home/NotchedCard";
import { landingMotion } from "../constants/landingMotion";
import { BENTO_WHITE_MASK_PATH } from "../constants/bentoGeometry";
import menCategoryImage from "../assets/category-men.png";
import womenCategoryImage from "../assets/category-women.png";
import kidsCategoryImage from "../assets/category-kids.png";

const SPLASH_MIN_MS = 3000;
const SPLASH_MAX_MS = 3500;
// Module lifetime matches a browser page visit: returning to Home after the
// entrance has completed must not replay its intro or restart the page sequence.
let homeIntroHasPlayed = false;
const API_ORIGIN = (api.defaults.baseURL || "").replace(/\/api\/?$/, "");
const isVideoAsset = (src) => /\.(?:mp4|webm)(?:[?#]|$)/i.test(String(src || ""));
const DEFAULT_FRAGRANCE_FAMILIES = [
  { key: "floral", en: "Floral", ar: "الزهرية", art: "floral" },
  { key: "fruity", en: "Fruity", ar: "الفاكهية", art: "fruity" },
  { key: "gourmand", en: "Gourmand", ar: "الجورماند", art: "gourmand" },
  { key: "citrus", en: "Citrus", ar: "الحمضيات", art: "citrus" },
  { key: "spicy", en: "Spicy", ar: "التوابل", art: "spicy" },
  { key: "aquatic", en: "Aquatic / Marine", ar: "المائية / البحرية", art: "aquatic" },
  { key: "aromatic", en: "Aromatic / Herbal", ar: "العشبية / الأروماتيك", art: "aromatic" },
  { key: "sweet", en: "Sweet", ar: "الحلوة", art: "sweet" },
  { key: "leather", en: "Leather", ar: "الجلدية", art: "leather" },
  { key: "powdery", en: "Powdery", ar: "البودرية", art: "powdery" },
  { key: "oud", en: "Oud / Arabian", ar: "العود / العربية", art: "oud" },
  { key: "chypre", en: "Chypre", ar: "الشيبر", art: "chypre" },
];

export default function Home() {
  const { t, isRTL, locale } = useLanguage();
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  const [featured, setFeatured] = useState([]);
  const [newArrivals, setNewArrivals] = useState([]);
  const [slides, setSlides] = useState([]);
  const [fragranceTypes, setFragranceTypes] = useState([]);
  const [landingImage, setLandingImage] = useState("");
  const [landingImageLoaded, setLandingImageLoaded] = useState(false);
  const [landingImageFailed, setLandingImageFailed] = useState(false);
  const [landingImageRatio, setLandingImageRatio] = useState(2);
  const [activeSlide, setActiveSlide] = useState(0);
  const [activeGender, setActiveGender] = useState("men");
  const [splashVisible, setSplashVisible] = useState(() => document.documentElement.classList.contains("splash-active"));
  const [splashLeaving, setSplashLeaving] = useState(false);
  const splashFinishedRef = useRef(false);
  const visibleFragranceTypes = [
    ...DEFAULT_FRAGRANCE_FAMILIES.map((family) => {
      const saved = fragranceTypes.find((type) => String(type.key).toLowerCase() === family.key);
      if (saved?.isActive === false) return null;
      return {
        ...family,
        ...saved,
        key: family.key,
        displayName: locale === "ar" ? family.ar : family.en,
        imageUrl: saved?.imageUrl || "",
      };
    }).filter(Boolean),
    ...fragranceTypes
      .filter((type) => type.isActive !== false && !DEFAULT_FRAGRANCE_FAMILIES.some((family) => family.key === String(type.key).toLowerCase()))
      .map((type) => {
        const savedName = (locale === "ar" ? type.nameAr : type.nameEn)?.trim();
        const translatedName = t(`home.${type.key}`);
        const savedIsInternalKey = savedName?.toLocaleLowerCase() === String(type.key || "").toLocaleLowerCase();
        return { ...type, displayName: (savedName && !savedIsInternalKey ? savedName : "") || (translatedName !== `home.${type.key}` ? translatedName : ""), art: "floral" };
      }).filter((type) => type.displayName),
  ];

  const splashStartedAtRef = useRef(null);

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
    { key: "kids", title: t("home.categoryKids"), image: kidsCategoryImage, to: "/shop", description: locale === "ar" ? "عطور لطيفة للصغار" : "Gentle fragrance picks for little ones." },
  ];

  useLayoutEffect(() => {
    const html = document.documentElement;
    html.classList.add("home-intro-pending");
    const releasePageMotion = () => {
      html.classList.remove("home-intro-pending");
      document.dispatchEvent(new Event("deja:home-intro-complete"));
    };
    if (splashVisible) return undefined;
    if (homeIntroHasPlayed || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      homeIntroHasPlayed = true;
      releasePageMotion();
      return undefined;
    }
    const frame = document.querySelector(".landing-frame");
    const navbar = document.querySelector(".site-navbar");
    const headline = frame?.querySelector(".landing-headline");
    const bento = frame?.querySelector(".landing-bento");
    const visual = bento?.querySelector(".bento-visual-layer");
    const photo = bento?.querySelector(".landing-photo");
    const cards = bento ? [...bento.querySelectorAll(".bento-card")] : [];
    const imageParallaxTarget = bento?.querySelector(".landing-image-layer");
    const textItems = bento ? [
      bento.querySelector(".bento-copy-content .label-tracked"),
      bento.querySelector(".bento-copy-content h1"),
      bento.querySelector(".bento-copy-content > p:not(.label-tracked)"),
      ...bento.querySelectorAll(".bento-copy-actions > *"),
    ].filter(Boolean) : [];
    if (!frame || !navbar || !headline || !visual || !textItems.length) {
      homeIntroHasPlayed = true;
      releasePageMotion();
      return undefined;
    }

    let timeline;
    let loadTimer;
    let waitingForPhoto = false;
    const cleanPhotoListeners = () => {
      if (!photo || !waitingForPhoto) return;
      photo.removeEventListener("load", startTimeline);
      photo.removeEventListener("error", startTimeline);
      waitingForPhoto = false;
    };

    const context = gsap.context(() => {
      gsap.set(frame, { autoAlpha: 0 });
      gsap.set(navbar, { autoAlpha: 0, y: landingMotion.position.navbarStart });
      gsap.set(headline, { clipPath: "inset(0 0 100% 0)", y: landingMotion.distance });
      gsap.set(visual, { autoAlpha: 0, scale: landingMotion.imageScale, transformOrigin: "50% 50%" });
      gsap.set(textItems, { autoAlpha: 0, y: landingMotion.textDistance });

      timeline = gsap.timeline({ paused: true });
      timeline.to(frame, { autoAlpha: 1, duration: landingMotion.duration.frame, ease: landingMotion.ease.enter })
        .to(navbar, { autoAlpha: 1, y: 0, duration: landingMotion.duration.navbar, ease: landingMotion.ease.enter }, `-=${landingMotion.overlap.navbar}`)
        .addLabel("headline")
        .to(headline, { clipPath: "inset(0 0 0% 0)", y: 0, duration: landingMotion.duration.headline, ease: landingMotion.ease.enter }, "headline")
        .addLabel("visual", "headline+=0.12")
        .to(visual, { autoAlpha: 1, scale: landingMotion.imageScaleEnd, duration: landingMotion.duration.image, ease: landingMotion.ease.image }, "visual")
        .to(textItems, { autoAlpha: 1, y: 0, duration: landingMotion.duration.text, ease: landingMotion.ease.text, stagger: landingMotion.stagger }, `visual+=${landingMotion.textDelay}`);
      timeline.eventCallback("onComplete", () => {
        homeIntroHasPlayed = true;
        releasePageMotion();
      });
    }, frame);

    function startTimeline() {
      window.clearTimeout(loadTimer);
      cleanPhotoListeners();
      timeline?.play(0);
    }

    if (photo?.getAttribute("src") && !photo.complete) {
      waitingForPhoto = true;
      photo.addEventListener("load", startTimeline, { once: true });
      photo.addEventListener("error", startTimeline, { once: true });
      loadTimer = window.setTimeout(startTimeline, landingMotion.imageFallback * 1000);
    } else {
      startTimeline();
    }

    const canParallax = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const onMove = (event) => {
      if (!canParallax || !bento) return;
      const rect = bento.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      if (cards.length) gsap.to(cards, { rotateY: x * landingMotion.maxTilt, rotateX: y * -landingMotion.maxTilt, transformPerspective: 900, duration: landingMotion.duration.hover, ease: landingMotion.ease.reveal, overwrite: true });
      if (imageParallaxTarget) gsap.to(imageParallaxTarget, { x: x * landingMotion.parallax, y: y * landingMotion.parallax, duration: landingMotion.duration.hover, ease: landingMotion.ease.reveal, overwrite: true });
    };
    const onLeave = () => {
      if (cards.length) gsap.to(cards, { rotateX: 0, rotateY: 0, duration: landingMotion.duration.reset, ease: landingMotion.ease.reset, overwrite: true });
      if (imageParallaxTarget) gsap.to(imageParallaxTarget, { x: 0, y: 0, duration: landingMotion.duration.reset, ease: landingMotion.ease.reset, overwrite: true });
    };
    bento?.addEventListener("pointermove", onMove);
    bento?.addEventListener("pointerleave", onLeave);

    return () => {
      window.clearTimeout(loadTimer);
      cleanPhotoListeners();
      bento?.removeEventListener("pointermove", onMove);
      bento?.removeEventListener("pointerleave", onLeave);
      timeline?.kill();
      context.revert();
    };
  }, [splashVisible]);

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

  // One unique representative product per category, fetched live.
  useEffect(() => {
    let cancelled = false;

    async function fetchFeatured() {
      try {
        const { data } = await api.get("/products", { params: { limit: 500 } });
        const products = data?.data?.products || [];
        const mapped = products.map(mapApiProductToUiProduct).filter(Boolean);
        const results = mapped.slice(0, 4);
        const arrivals = products.filter((product) => product.isLatestArrival).slice(0, 4).map(mapApiProductToUiProduct);
        if (!cancelled) {
          setFeatured(results.filter(Boolean));
          setNewArrivals(arrivals.filter(Boolean));
        }
      } catch {
        if (!cancelled) {
          setFeatured([]);
          setNewArrivals([]);
        }
      }
    }

    fetchFeatured();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadHomepageContent() {
      try {
        const { data } = await api.get("/homepage-content");
        const types = data?.fragranceTypes || [];
        let hero = (data?.heroSlides || []).map((slide) => ({ ...slide, image: API_ORIGIN + slide.imageUrl, nameEn: slide.titleEn, nameAr: slide.titleAr }));
        if (!hero.length) {
          const { data: offerData } = await api.get("/promotions", { params: { locale } });
          hero = (offerData?.promotions || []).filter((offer) => offer.product?.imageUrls?.[0]).slice(0, 5).map((offer) => ({ image: API_ORIGIN + offer.product.imageUrls[0], nameEn: offer.product.nameEn, nameAr: offer.product.nameAr, descriptionEn: offer.description || offer.hint || "", descriptionAr: offer.description || offer.hint || "", destination: "/product/" + offer.product._id, ctaEn: t("hero.cta"), ctaAr: t("hero.cta") }));
        }
        if (!cancelled) { setActiveSlide(0); setSlides(hero); setFragranceTypes(types); setLandingImage(data?.landingImage?.imageUrl ? API_ORIGIN + data.landingImage.imageUrl : ""); }
      } catch { if (!cancelled) { setSlides([]); setFragranceTypes([]); setLandingImage(""); } }
    }
    loadHomepageContent();
    return () => { cancelled = true; };
  }, [locale, t]);

  useEffect(() => {
    setLandingImageLoaded(false);
    setLandingImageFailed(false);
    if (!landingImage) return undefined;
    let cancelled = false;
    const image = new Image();
    image.onload = () => { if (!cancelled) { setLandingImageRatio(image.naturalWidth / Math.max(1, image.naturalHeight)); setLandingImageLoaded(true); } };
    image.onerror = () => { if (!cancelled) setLandingImageFailed(true); };
    image.src = landingImage;
    return () => { cancelled = true; image.onload = null; image.onerror = null; };
  }, [landingImage]);

  useEffect(() => {
    if (slides.length < 2) return undefined;
    const timer = window.setInterval(() => setActiveSlide((i) => (i + 1) % slides.length), 6500);
    return () => window.clearInterval(timer);
  }, [slides.length]);


  return (
    <>
      {splashVisible && <div className={`site-splash${splashLeaving ? " is-leaving" : ""}`} onTransitionEnd={finishSplash} aria-hidden="true">
        <div className="site-splash-content">
          <img src={logo} alt="" className="site-splash-logo" />
          <span className="site-splash-loader" />
        </div>
      </div>}
      <section className="landing-frame" aria-label={locale === "ar" ? "الواجهة الرئيسية" : "Store landing page"}>
        <div className="landing-headline" dir={isRTL ? "rtl" : "ltr"}><span>{t("hero.title").split(" ")[0]}</span> <em>{t("hero.title").split(" ").slice(1).join(" ") || t("hero.subtitle")}</em></div>
        <div className={`landing-bento${landingImageLoaded ? " has-image" : ""}${landingImage && !landingImageLoaded && !landingImageFailed ? " is-loading" : ""}`} dir={isRTL ? "rtl" : "ltr"}>
          <div className="bento-visual-layer">
            <div className={`landing-image-layer${landingImage ? " has-src" : ""}`} aria-hidden="true">
              {landingImage && <img className="landing-photo" src={landingImage} alt="" loading="eager" />}
            </div>
            <svg className="bento-image-mask" viewBox="0 0 1000 667" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fillRule="evenodd" d={BENTO_WHITE_MASK_PATH} /></svg>
          </div>
          <NotchedCard mirrored={isRTL} className="bento-card bento-copy" notchedCorners="none">{() => <div className="bento-copy-content"><p className="label-tracked">{t("hero.eyebrow")}</p><h1>{t("hero.subtitle")}</h1><p>{t("hero.body")}</p><div className="bento-copy-actions"><Link to="/shop" className="bento-pill">{t("hero.cta")}</Link><Link to="/collections" className="bento-pill bento-pill-light">{t("navbar.collections")}</Link><Link to="/shop" className="bento-round-arrow" aria-label={t("hero.cta")}><ArrowIcon size={18}/></Link></div></div>}</NotchedCard>
        </div>
      </section>

      {/* Existing campaign carousel retained below the new landing composition. */}
      <section className="mx-auto mt-10 box-border h-[clamp(225px,36vh,465px)] w-[calc(100%-20px)] max-w-[1680px] rounded-[18px] border-[3px] border-[#111] bg-white p-[5px] sm:h-[clamp(285px,46.5vh,570px)] sm:w-[calc(100%-40px)] sm:rounded-[30px] sm:border-[6px] sm:p-3 lg:p-5" data-motion-reveal aria-roledescription="carousel" aria-label={locale === "ar" ? "عطور مميزة" : "Featured fragrances"}>
        <div dir={isRTL ? "rtl" : "ltr"} className="relative isolate h-full min-h-0 w-full overflow-hidden rounded-[12px] bg-[#171615] text-white sm:rounded-[22px]">
        {slides.length ? slides.map((product, index) => <div key={product._id || product.id || index} className={"absolute inset-0 transition-opacity duration-700 " + (index === activeSlide ? "opacity-100" : "pointer-events-none opacity-0")} aria-hidden={index !== activeSlide}>
          {isVideoAsset(product.image)
            ? <video className="absolute inset-0 h-full w-full object-contain object-center opacity-75" src={product.image} autoPlay={index === activeSlide} muted loop playsInline preload={index === activeSlide ? "auto" : "metadata"} aria-hidden="true" />
            : <img className="absolute inset-0 h-full w-full object-contain object-center opacity-75" src={product.image} alt={index === activeSlide ? (locale === "ar" ? product.nameAr || product.nameEn : product.nameEn) : ""} fetchPriority={index === 0 ? "high" : "auto"} />}
          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/70 to-black/5" />
          <div className="relative mx-auto flex h-full min-h-0 max-w-7xl flex-col justify-center px-4 sm:px-10 lg:px-14">
            <p key={`campaign-eyebrow-${activeSlide}`} className="campaign-eyebrow label-tracked absolute inset-x-0 top-[64%] -translate-y-1/2 text-center text-[7px] text-[#d2bd98] sm:text-[10px]">{t("hero.eyebrow")}</p><h1 className="hidden">{locale === "ar" ? product.nameAr || product.nameEn : product.nameEn}</h1>
            <p className="hidden">{locale === "ar" ? product.descriptionAr || product.descriptionEn : product.descriptionEn}</p>
            <div className="absolute bottom-2 end-2 flex items-center gap-1.5 sm:bottom-3 sm:end-3 sm:gap-2"><Link to={product.destination || (product.id ? "/product/" + product.id : "/shop")} className="inline-flex min-h-7 items-center gap-1 rounded-full bg-white px-2.5 text-[9px] font-semibold text-ink sm:min-h-8 sm:px-3 sm:text-[10px]">{(locale === "ar" ? product.ctaAr : product.ctaEn) || t("hero.cta")} <ArrowIcon size={12} /></Link><Link to="/shop" className="rounded-full border border-white/70 px-2.5 py-1.5 text-[9px] font-semibold text-white transition-colors hover:bg-white hover:text-ink sm:px-3 sm:text-[10px]">{t("hero.secondaryCta")}</Link></div>
          </div>
        </div>) : <div className="relative mx-auto flex h-full min-h-0 max-w-7xl flex-col justify-center px-4 sm:px-10 lg:px-14" dir={isRTL ? "rtl" : "ltr"}><p className="campaign-eyebrow label-tracked absolute inset-x-0 top-[64%] -translate-y-1/2 text-center text-[7px] text-[#d2bd98] sm:text-[10px]">{t("hero.eyebrow")}</p><h1 className="hidden">{t("hero.subtitle")}</h1><p className="hidden">{t("hero.body")}</p><div className="absolute bottom-2 end-2 flex items-center gap-1.5 sm:bottom-3 sm:end-3 sm:gap-2"><Link to="/shop" className="inline-flex min-h-7 items-center gap-1 rounded-full bg-white px-2.5 text-[9px] font-semibold text-ink sm:min-h-8 sm:px-3 sm:text-[10px]">{t("hero.cta")} <ArrowIcon size={12} /></Link><Link to="/shop" className="rounded-full border border-white/70 px-2.5 py-1.5 text-[9px] font-semibold text-white sm:px-3 sm:text-[10px]">{t("hero.secondaryCta")}</Link></div></div>}
        {slides.length > 1 && <div className="absolute inset-x-0 bottom-5 z-10 flex items-center justify-center gap-4" dir="ltr"><button type="button" onClick={() => setActiveSlide((activeSlide - 1 + slides.length) % slides.length)} aria-label="Previous slide"><ChevronLeft size={20} /></button><div className="flex gap-2">{slides.map((slide, index) => <button key={slide._id || slide.id || index} type="button" onClick={() => setActiveSlide(index)} aria-label={"Slide " + (index + 1)} aria-current={index === activeSlide ? "true" : undefined} className={"h-1 w-8 " + (index === activeSlide ? "bg-white" : "bg-white/40")} />)}</div><button type="button" onClick={() => setActiveSlide((activeSlide + 1) % slides.length)} aria-label="Next slide"><ChevronRight size={20} /></button></div>}
        <Link to="/affiliate/join" className="absolute start-2 top-2 z-20 inline-flex min-h-7 items-center gap-1 rounded-full bg-white px-2 text-[8px] font-bold text-[#171615] shadow-[0_5px_14px_rgba(0,0,0,0.28)] transition-colors hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:start-3 sm:top-3 sm:min-h-8 sm:gap-1.5 sm:px-3 sm:text-[10px]"><Users size={12} /><span>{t("hero.affiliateCta")}</span><ArrowIcon size={12} /></Link>
        </div>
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
          <div className={`fragrance-type-marquee ${isRTL ? "is-rtl" : ""}`} role="list" aria-label={t("home.shopByFamily")}>
            {[0, 1].map((copy) => (
              <div key={copy} className="fragrance-type-track" aria-hidden={copy === 1 || undefined}>
                {visibleFragranceTypes.map((type) => <Link key={`${copy}-${type.key}`} role="listitem" tabIndex={copy === 1 ? -1 : undefined} to={"/shop?family=" + encodeURIComponent(type.key)} className="fragrance-type-card group relative snap-start overflow-hidden rounded-2xl border border-line" aria-label={type.displayName}>
                  {type.imageUrl ? (
                    <img src={API_ORIGIN + type.imageUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
                  ) : (
                    <span className={`fragrance-family-art art-${type.art}`} aria-hidden="true"><span className="fragrance-family-bottle" /></span>
                  )}
                  <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/5 to-transparent" />
                  <span className="absolute inset-x-4 bottom-4 z-10 flex items-end justify-between gap-2 text-start text-base font-semibold leading-tight text-white sm:text-lg"><span>{type.displayName}</span><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/50 bg-black/15"><ArrowIcon size={15} /></span></span>
                </Link>)}
              </div>
            ))}
          </div>
          <p className="mt-4 px-5 text-[11px] text-slate sm:px-8">{locale === "ar" ? "اكتشف العائلة العطرية الأقرب لذوقك" : "Find the fragrance family that fits your mood"}</p>
        </div>
      </section>

      {/* Best Sellers */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="flex flex-col gap-2 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="label-tracked text-accent-deep">{t("featured.eyebrow")}</p>
            <h2 className="font-display mt-2 text-3xl font-extrabold tracking-tightest sm:text-4xl">
              {t("featured.title")}
            </h2>
            <p className="mt-2 max-w-md text-sm text-slate">{t("featured.body")}</p>
          </div>
          <Link
            to="/shop"
            className="flex shrink-0 items-center gap-1.5 self-start text-sm font-semibold text-ink hover:opacity-70 sm:self-end"
          >
            {t("featured.viewAll")}
            <ArrowIcon size={15} strokeWidth={2} />
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:gap-x-8" data-motion-stagger>
          {featured.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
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

        <div className="gender-showcase-strip mx-auto mt-6 flex max-w-6xl snap-x snap-mandatory gap-4 overflow-x-auto pb-3 sm:mt-8 sm:gap-5 md:grid md:grid-cols-3 md:overflow-visible md:pb-0">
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

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="flex items-end justify-between border-b border-line pb-6"><h2 className="font-display text-3xl font-extrabold tracking-tightest">{t("home.newArrivals")}</h2><Link to="/shop?sort=newest" className="text-sm font-semibold">{t("featured.viewAll")}</Link></div>
        <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:gap-x-8" data-motion-stagger>{newArrivals.map((product) => <ProductCard key={product.id} product={product} />)}</div>
      </section>
    </>
  );
}

