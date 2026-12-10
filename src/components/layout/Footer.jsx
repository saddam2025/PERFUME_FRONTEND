import { Link } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";
import logo from "../../assets/serb-logo.png";
import { Phone } from "lucide-react";

export default function Footer() {
  const { t, locale } = useLanguage();
  const isArabic = locale === "ar";
  const shopLinks = [
    { label: t("footer.tshirts"), to: "/shop?gender=men" },
    { label: t("footer.jackets"), to: "/shop?gender=women" },
    { label: t("footer.hoodies"), to: "/shop?gender=unisex" },
    { label: t("footer.sweaters"), to: "/shop?family=woody" },
    { label: t("footer.pants"), to: "/shop?family=floral" },
  ];
  const helpLinks = [
    { label: t("footer.shippingPolicy"), to: "/shipping-policy" },
    { label: t("footer.returnPolicy"), to: "/return-policy" },
  ];
  const contactPhone = "01152378242";
  const inlineList = "flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate";
  const linkStyle = "whitespace-nowrap transition-colors hover:text-ink";

  return (
    <footer className="border-t border-line bg-white/55 text-ink backdrop-blur-sm" dir={isArabic ? "rtl" : "ltr"}>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2">
          <img src={logo} alt="SERB سِرب" className="h-8 w-8 shrink-0 object-contain" />
          <span className="max-w-40 text-[11px] text-slate">{locale === "ar" ? "سِرب · إحساس وشخصية تسيب أثر." : "SERB FRAGRANCES · A feeling that leaves an impression."}</span>
        </div>

        <div className="flex min-w-0 items-center gap-2">
          <h2 className="shrink-0 text-[11px] font-bold">{t("footer.shopHeading")}</h2>
          <nav aria-label={t("footer.shopHeading")} className={inlineList}>
            {shopLinks.map((link) => <Link key={link.to} to={link.to} className={linkStyle}>{link.label}</Link>)}
          </nav>
        </div>

        <div className="flex min-w-0 items-center gap-2">
          <h2 className="shrink-0 text-[11px] font-bold">{t("footer.helpHeading")}</h2>
          <nav aria-label={t("footer.helpHeading")} className={inlineList}>
            {helpLinks.map((link) => <Link key={link.to} to={link.to} className={linkStyle}>{link.label}</Link>)}
          </nav>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-slate">
          <span className="font-semibold text-ink">{t("footer.contactHeading")}</span>
          <a href="https://wa.me/201152378242" target="_blank" rel="noopener noreferrer" dir="ltr" className={`${linkStyle} inline-flex items-center gap-1`} aria-label={`WhatsApp ${contactPhone}`}>
            <Phone aria-hidden="true" size={13} className="text-black" />
            {contactPhone}
          </a>
        </div>

        <nav aria-label={isArabic ? "تابعنا على" : "Follow us"} className="flex items-center gap-2">
          <a href="https://www.tiktok.com/@parfum.serb?_r=1&_t=ZS-9C79efv5vQT" target="_blank" rel="noopener noreferrer" aria-label="TikTok" title="TikTok" className="rounded-full p-1 text-black transition-transform hover:scale-110">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[15px] w-[15px] fill-current">
              <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.31V2h-3.55v13.67a2.9 2.9 0 0 1-2.89 2.79 2.9 2.9 0 0 1-2.89-2.9 2.9 2.9 0 0 1 2.89-2.89c.3 0 .59.05.86.13V9.17a6.5 6.5 0 0 0-.86-.06A6.46 6.46 0 0 0 2.92 15.6a6.46 6.46 0 0 0 6.46 6.46 6.46 6.46 0 0 0 6.46-6.46V8.65a8.3 8.3 0 0 0 4.86 1.57V6.67a4.9 4.9 0 0 1-1.11.02Z" />
            </svg>
          </a>
          <a href="https://www.facebook.com/share/1cNjpx17vi/?mibextid=wwXIfr" target="_blank" rel="noopener noreferrer" aria-label="Facebook" title="Facebook" className="rounded-full p-1 text-black transition-transform hover:scale-110">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[15px] w-[15px] fill-current">
              <path d="M13.5 21v-8.2h2.76l.41-3.2H13.5V7.56c0-.93.26-1.56 1.6-1.56h1.7V3.14A22.3 22.3 0 0 0 14.32 3c-2.46 0-4.14 1.5-4.14 4.27V9.6H7.4v3.2h2.78V21h3.32Z" />
            </svg>
          </a>
          <a href="https://www.instagram.com/parfum.serb?avpt=MWxwb2c1N2Vtd3R6ag%3D%3D&utm_source=qr" target="_blank" rel="noopener noreferrer" aria-label="Instagram" title="Instagram" className="rounded-full p-1 text-black transition-transform hover:scale-110">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[15px] w-[15px] fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="17.5" cy="6.5" r=".75" className="fill-current stroke-none" />
            </svg>
          </a>
        </nav>

        <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line pt-2 text-[10px] text-slate">
          <span>{t("footer.designedBy")}</span>
          <span>{t("footer.startProject")} <a href="https://wa.me/201060369537" target="_blank" rel="noopener noreferrer" dir="ltr" className="font-semibold text-ink underline underline-offset-2">+201060369537</a></span>
          <span className="inline-flex items-center gap-1">© {new Date().getFullYear()} <img src={logo} alt="" className="h-3 w-auto max-w-10 object-contain" /> {t("footer.rights")}</span>
        </div>
      </div>
    </footer>
  );
}


