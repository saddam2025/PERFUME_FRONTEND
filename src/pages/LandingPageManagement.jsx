import { useEffect, useState } from "react";
import { ImagePlus, Pencil, Trash2, Save, X } from "lucide-react";
import api from "../api/axios";
import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../context/AuthContext";

const blankSlide = { titleEn: "", titleAr: "", descriptionEn: "", descriptionAr: "", ctaEn: "", ctaAr: "", destination: "/shop", order: 0, isActive: true };
const blankType = { key: "", nameEn: "", nameAr: "", order: 0, isActive: true };
const isVideoMedia = (value) => typeof value === "string"
  ? /\.(?:mp4|webm)(?:[?#]|$)/i.test(value)
  : Boolean(value?.type?.startsWith("video/"));

export default function LandingPageManagement() {
  const { locale } = useLanguage();
  const { role } = useAuth();
  const ar = locale === "ar";
  const text = (en, arabic) => ar ? arabic : en;
  const [data, setData] = useState({ heroSlides: [], fragranceTypes: [], landingImage: { imageUrl: "" } });
  const [kind, setKind] = useState("slide");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blankSlide);
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [landingImageFile, setLandingImageFile] = useState(null);
  const [landingPreview, setLandingPreview] = useState("");
  const [landingMessage, setLandingMessage] = useState("");
  const [heroMessage, setHeroMessage] = useState("");
  const load = async () => { const { data: result } = await api.get("/homepage-content/manage"); setData(result); };
  useEffect(() => { api.get("/homepage-content/manage").then(({ data: result }) => setData(result)).catch(() => setError(locale === "ar" ? "تعذر تحميل محتوى الصفحة." : "Could not load homepage content.")); }, [locale]);
  const start = (section, item = null) => {
    setKind(section);
    setFormOpen(true);
    setEditing(item?._id || null);
    setForm(item ? { ...item } : section === "slide" ? { ...blankSlide } : { ...blankType, order: data.fragranceTypes.length });
    setImage(null);
    setPreview(item?.imageUrl ? (api.defaults.baseURL || "").replace(/\/api\/?$/, "") + item.imageUrl : "");
    setError("");
  };
  const submit = async (event) => {
    event.preventDefault();
    setSaving(true); setError("");
    const body = new FormData();
    Object.entries(form).forEach(([key, value]) => body.append(key, String(value ?? "")));
    if (image) body.append("image", image);
    const collection = kind === "slide" ? "slides" : "types";
    try {
      if (editing) await api.put("/homepage-content/" + collection + "/" + editing, body);
      else await api.post("/homepage-content/" + collection, body);
      await load(); setEditing(null); setFormOpen(false); setImage(null); setPreview("");
    } catch (requestError) { setError(requestError.response?.data?.message || text("Could not save changes.", "تعذر حفظ التغييرات.")); }
    finally { setSaving(false); }
  };
  const saveHeroImage = async () => {
    if (!image) {
      setHeroMessage(text("Choose a hero image first.", "اختر صورة الهيرو أولاً."));
      return;
    }
    setSaving(true);
    setHeroMessage("");
    const current = data.heroSlides?.[0];
    const body = new FormData();
    body.append("titleEn", current?.titleEn || "");
    body.append("titleAr", current?.titleAr || "");
    body.append("descriptionEn", current?.descriptionEn || "");
    body.append("descriptionAr", current?.descriptionAr || "");
    body.append("ctaEn", current?.ctaEn || "");
    body.append("ctaAr", current?.ctaAr || "");
    body.append("destination", current?.destination || "/shop");
    body.append("order", String(current?.order ?? 0));
    body.append("isActive", String(current?.isActive ?? true));
    body.append("image", image);
    try {
      const uploadConfig = { headers: { "Content-Type": "multipart/form-data" } };
      if (current?._id) await api.put(`/homepage-content/slides/${current._id}`, body, uploadConfig);
      else await api.post("/homepage-content/slides", body, uploadConfig);
      await load();
      setImage(null);
      setPreview("");
      setHeroMessage(text("Hero image saved successfully.", "تم حفظ صورة الهيرو بنجاح."));
    } catch (requestError) {
      setHeroMessage(requestError.response?.data?.message || requestError.message || text("Could not save hero image.", "تعذر حفظ صورة الهيرو."));
    } finally { setSaving(false); }
  };
  const saveLandingImage = async () => {
    if (!landingImageFile) { setLandingMessage(text("Choose an image first.", "اختر صورة أولاً.")); return; }
    setSaving(true); setLandingMessage("");
    const body = new FormData(); body.append("image", landingImageFile);
    try {
      const { data: result } = await api.put("/homepage-content/landing-image", body, { headers: { "Content-Type": "multipart/form-data" } });
      setData((current) => ({ ...current, landingImage: result.landingImage || { imageUrl: "" } }));
      setLandingImageFile(null); setLandingPreview("");
      setLandingMessage(text("Landing page image saved successfully.", "تم حفظ صورة الصفحة بنجاح."));
    } catch (requestError) { setLandingMessage(requestError.response?.data?.message || requestError.message || text("Could not save landing image.", "تعذر حفظ صورة الصفحة.")); }
    finally { setSaving(false); }
  };
  const remove = async (section, item) => {
    if (!item._id || !window.confirm(text("Delete this item?", "هل تريد حذف هذا العنصر؟"))) return;
    try { await api.delete("/homepage-content/" + (section === "slide" ? "slides" : "types") + "/" + item._id); await load(); }
    catch (requestError) { setError(requestError.response?.data?.message || text("Could not delete item.", "تعذر حذف العنصر.")); }
  };
  const fields = kind === "slide"
    ? [["titleEn", text("Title (English)", "العنوان بالإنجليزية")], ["titleAr", text("Title (Arabic)", "العنوان بالعربية")], ["descriptionEn", text("Description (English)", "الوصف بالإنجليزية")], ["descriptionAr", text("Description (Arabic)", "الوصف بالعربية")], ["ctaEn", text("Button (English)", "الزر بالإنجليزية")], ["ctaAr", text("Button (Arabic)", "الزر بالعربية")], ["destination", text("Internal destination", "الرابط الداخلي")]]
    : [["key", text("Catalog family key", "رمز العائلة في المنتجات")], ["nameEn", text("Name (English)", "الاسم بالإنجليزية")], ["nameAr", text("Name (Arabic)", "الاسم بالعربية")]];
  const list = kind === "slide" ? data.heroSlides : data.fragranceTypes;
  const imageUrl = (url) => (api.defaults.baseURL || "").replace(/\/api\/?$/, "") + (url || "");
  const heroMedia = preview || (data.heroSlides?.[0]?.imageUrl ? imageUrl(data.heroSlides[0].imageUrl) : "");
  const heroMediaIsVideo = isVideoMedia(image || heroMedia);
  if (role !== "Manager" && role !== "Admin") return <div className="mx-auto max-w-3xl px-4 py-20 text-center">{text("You do not have permission to manage homepage content.", "ليست لديك صلاحية إدارة محتوى الصفحة الرئيسية.")}</div>;
  return <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 sm:gap-7 sm:px-6 sm:py-10 lg:px-8">
    <header className="network-layer px-5 py-5 sm:px-7 sm:py-6"><h1 className="font-display text-2xl font-bold">{text("Homepage content", "محتوى الصفحة الرئيسية")}</h1><p className="mt-2 text-sm text-slate">{text("Manage hero campaigns and fragrance-type cards.", "إدارة صور الواجهة وبطاقات أنواع العطور.")}</p></header>
    <div className="network-layer-soft flex flex-wrap gap-2 p-2">{[["slide", text("Hero slides", "شرائح الواجهة")], ["type", text("Perfume types", "أنواع العطور")], ["landing", text("Landing page image", "صورة صفحة الهبوط")]].map(([id, label]) => <button key={id} onClick={() => { setKind(id); setEditing(null); setFormOpen(false); setForm(id === "type" ? blankType : blankSlide); }} className={"rounded-full px-4 py-2.5 text-sm font-semibold transition-colors " + (kind === id ? "bg-ink text-white" : "text-slate hover:bg-white/70 hover:text-ink")}>{label}</button>)}</div>
    {error && <p role="alert" className="network-layer-soft border-red-200 bg-red-50/85 p-3 text-sm text-red-800">{error}</p>}
    {kind === "landing" ? <section className="network-layer mb-2 max-w-3xl p-4 sm:p-6" aria-labelledby="landing-image-title">
      <h2 id="landing-image-title" className="text-lg font-semibold">{text("Landing page image", "صورة صفحة الهبوط")}</h2>
      <div className="relative mt-4 aspect-[3/2] overflow-hidden rounded-xl bg-white/70">{(landingPreview || data.landingImage?.imageUrl) ? <img src={landingPreview || imageUrl(data.landingImage.imageUrl)} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-sm text-slate">{text("No landing image uploaded yet", "لم يتم رفع صورة صفحة الهبوط بعد")}</div>}</div>
      <p className="mt-2 text-xs text-slate">{text("Recommended: landscape 2400x1600 px, high quality. Avoid placing the main subject on the gaps between cards.", "المقاس المقترح: صورة أفقية 2400×1600 بكسل بجودة عالية. تجنب وضع العنصر الأساسي على الفواصل بين البطاقات.")}</p>
      <label className="network-layer-soft mt-4 flex cursor-pointer items-center gap-2 border-dashed p-3 text-sm font-medium"><ImagePlus size={18}/>{text("Choose or replace image", "اختر صورة أو استبدلها")}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (file) { setLandingImageFile(file); setLandingPreview(URL.createObjectURL(file)); setLandingMessage(""); } }} /></label>
      <button type="button" disabled={saving} onClick={saveLandingImage} className="mt-4 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"><Save size={15}/>{saving ? text("Saving…", "جارٍ الحفظ…") : text("Save", "حفظ")}</button>
      {landingMessage && <p role="status" className={`mt-3 text-sm ${landingMessage.includes("successfully") || landingMessage.includes("بنجاح") ? "text-green-700" : "text-red-700"}`}>{landingMessage}</p>}
    </section> : kind === "slide" ? <section className="network-layer mb-2 max-w-3xl p-4 sm:p-6" aria-labelledby="hero-image-title">
      <h2 id="hero-image-title" className="text-lg font-semibold">{text("Hero image", "صورة الهيرو")}</h2>
      <div className="relative mt-4 aspect-[16/7] overflow-hidden rounded-xl bg-white/70">{heroMedia ? heroMediaIsVideo ? <video src={heroMedia} muted autoPlay loop playsInline className="absolute inset-0 h-full w-full object-cover" /> : <img src={heroMedia} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-sm text-slate">{text("No hero media uploaded yet", "لم يتم رفع وسائط هيرو بعد")}</div>}</div>
      <p className="mt-2 text-xs text-slate">{text("Recommended image size: 1920 × 840 px", "مقاس الصورة المقترح: 1920 × 840 بكسل")}</p>
      <label className="network-layer-soft mt-4 flex cursor-pointer items-center gap-2 border-dashed p-3 text-sm font-medium"><ImagePlus size={18}/>{text("Choose or replace image, GIF, or video", "اختر صورة أو GIF أو فيديو")}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif,video/mp4,video/webm,.gif,.mp4,.webm" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (file) { setImage(file); setPreview(URL.createObjectURL(file)); setHeroMessage(""); } }} /></label>
      <button type="button" disabled={saving} onClick={saveHeroImage} className="mt-4 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"><Save size={15}/>{saving ? text("Saving…", "جارٍ الحفظ…") : text("Save", "حفظ")}</button>
      {heroMessage && <p role="status" className={`mt-3 text-sm ${heroMessage.includes("successfully") || heroMessage.includes("بنجاح") ? "text-green-700" : "text-red-700"}`}>{heroMessage}</p>}
    </section> : formOpen ? <form onSubmit={submit} className="network-layer mb-2 grid gap-3 p-4 sm:grid-cols-2 sm:p-6">
      <h2 className="text-base font-semibold sm:col-span-2">{editing ? text("Edit", "تعديل") : text("Add", "إضافة")} {kind === "slide" ? text("hero slide", "شريحة واجهة") : text("perfume type", "نوع عطر")}</h2>
      {fields.map(([key, label]) => <label key={key} className="text-xs font-semibold text-slate">{label}<input required={key !== "destination" && !["descriptionEn","descriptionAr","ctaEn","ctaAr"].includes(key)} dir={key.endsWith("Ar") ? "rtl" : undefined} value={form[key] || ""} onChange={(event) => setForm({ ...form, [key]: event.target.value })} className="mt-1 w-full rounded-lg border border-line bg-white/75 px-3 py-2 text-sm text-ink" /></label>)}
      <label className="text-xs font-semibold text-slate">{text("Display order", "ترتيب العرض")}<input type="number" value={form.order ?? 0} onChange={(event) => setForm({ ...form, order: Number(event.target.value) })} className="mt-1 w-full rounded-lg border border-line bg-white/75 px-3 py-2 text-sm text-ink" /></label>
      <label className="flex items-center gap-2 self-end py-2 text-sm"><input type="checkbox" checked={form.isActive !== false} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} />{text("Published", "منشور")}</label>
      <label className="network-layer-soft flex min-w-0 flex-wrap cursor-pointer items-center gap-2 border-dashed p-3 text-sm break-words sm:col-span-2"><ImagePlus size={18}/>{text("Choose image (JPEG, PNG, WebP, AVIF)", "اختر صورة (JPEG أو PNG أو WebP أو AVIF)")}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(event) => { const file = event.target.files?.[0]; setImage(file || null); setPreview(file ? URL.createObjectURL(file) : preview); }} className="sr-only" />{preview && <img src={preview} alt="" className="ms-auto h-16 w-24 max-w-full bg-paper-dim object-contain" />}</label>
      <div className="flex gap-2 sm:col-span-2"><button disabled={saving} className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white"><Save size={15}/>{saving ? text("Saving…","جارٍ الحفظ…") : text("Save","حفظ")}</button><button type="button" onClick={() => { setEditing(null); setFormOpen(false); setForm(kind === "slide" ? blankSlide : blankType); }} className="network-layer-soft inline-flex items-center gap-2 px-4 py-2.5 text-sm"><X size={15}/>{text("Cancel","إلغاء")}</button></div>
    </form> : <button onClick={() => { setForm(kind === "slide" ? { ...blankSlide, order: list.length } : { ...blankType, order: list.length }); setEditing(""); setFormOpen(true); setPreview(""); }} className="mb-2 w-fit rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white">{text("Add item", "إضافة عنصر")}</button>}
    {kind === "type" && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{list.map((item) => <article key={item._id || item.key} className="network-layer flex min-w-0 items-center gap-3 p-4 sm:p-5">
      {item.imageUrl ? <img src={imageUrl(item.imageUrl)} alt="" className="h-20 w-24 shrink-0 rounded-md bg-white/70 object-contain" /> : <div className="h-20 w-24 shrink-0 rounded-md bg-white/70" />}
      <div className="min-w-0 flex-1"><p className="truncate font-semibold">{kind === "slide" ? (ar ? item.titleAr || item.titleEn : item.titleEn || item.titleAr) : (ar ? item.nameAr || item.nameEn : item.nameEn || item.nameAr)}</p><p className="mt-1 break-all text-xs text-slate">{kind === "slide" ? item.destination : item.key} · {item.isActive ? text("Published","منشور") : text("Hidden","مخفي")}</p><div className="mt-2 flex gap-2"><button onClick={() => start(kind, item)} className="network-layer-soft p-2" aria-label={text("Edit","تعديل")}><Pencil size={14}/></button>{item._id && <button onClick={() => remove(kind,item)} className="border border-line p-2 text-red-700" aria-label={text("Delete","حذف")}><Trash2 size={14}/></button>}</div></div>
    </article>)}</div>}
  </div>;
}

