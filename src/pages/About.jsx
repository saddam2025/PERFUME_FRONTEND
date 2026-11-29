import { useLanguage } from "../context/LanguageContext";
import serbLogo from "../assets/serb-logo.png";

export default function About() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const values = ar
    ? [
        ["هوية تترك أثر", "روائح تعبّر عن شخصيتك وتبقى في الذاكرة."],
        ["جودة تستحقها", "اختيارات دقيقة واهتمام بكل تفصيلة في تجربتك."],
        ["فخامة أقرب إليك", "تجربة عطرية راقية بجودة عالية وسعر مناسب."],
      ]
    : [
        ["A lasting identity", "Scents that express your character and stay memorable."],
        ["Quality you deserve", "Thoughtful selections and care in every detail."],
        ["Luxury within reach", "A refined fragrance experience at an accessible price."],
      ];

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-8 sm:gap-7 sm:px-6 sm:py-12 lg:px-8" dir={ar ? "rtl" : "ltr"}>
      <header className="network-layer flex flex-col items-center px-5 py-9 text-center sm:px-10 sm:py-12">
        <img src={serbLogo} alt="SERB سِرب" className="mb-5 h-16 w-16 object-contain" />
        <p className="label-tracked text-accent-deep">{ar ? "سِرب" : "SERB FRACRANCES"}</p>
        <h1 className="font-display mt-3 text-3xl font-extrabold tracking-tightest sm:text-5xl">
          {ar ? "مش مجرد عطر" : "More than a fragrance"}
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-8 text-slate sm:text-lg">
          {ar
            ? "ده إحساس وشخصية بتسيب أثر في أي مكان تمشي فيه. براند مصري هدفه يقدم تجربة عطور فخمة بجودة عالية وسعر مناسب، مستوحاة من أشهر الماركات العالمية، لكن بلمسة خاصة تخليك مميز."
            : "A feeling and a personality that leave an impression wherever you go. Born in Egypt, SERB FRACRANCES offers a premium fragrance experience with high quality and an accessible price, inspired by world-renowned perfumery and finished with a distinctive touch of our own."}
        </p>
      </header>
      <section className="grid gap-4 sm:grid-cols-3">
        {values.map(([title, body]) => <article key={title} className="network-layer px-5 py-6 sm:px-6 sm:py-8"><h2 className="font-display text-lg font-bold text-ink">{title}</h2><p className="mt-2 text-sm leading-relaxed text-slate">{body}</p></article>)}
      </section>
      <p className="network-layer-soft px-5 py-5 text-center text-sm font-semibold text-ink sm:px-8 sm:py-6">
        {ar ? "سِرب — عطرك، إحساسك، وأثرك." : "SERB FRACRANCES — your scent, your feeling, your impression."}
      </p>
    </main>
  );
}

