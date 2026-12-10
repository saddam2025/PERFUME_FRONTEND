import { useEffect, useState } from "react";
import { ImagePlus, Pencil, Trash2, Save, X } from "lucide-react";
import api from "../api/axios";
import { resolveMediaUrl } from "../lib/mediaUrl";
import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../context/AuthContext";

const blankType = { key: "", nameEn: "", nameAr: "", order: 0, isActive: true };

export default function LandingPageManagement() {
  const { locale } = useLanguage();
  const { role } = useAuth();
  const ar = locale === "ar";
  const text = (en, arabic) => ar ? arabic : en;
  const [data, setData] = useState({ fragranceTypes: [], landingImage: { imageUrl: "" } });
  const [kind, setKind] = useState("type");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blankType);
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [landingImageFile, setLandingImageFile] = useState(null);
  const [landingPreview, setLandingPreview] = useState("");
  const [landingMessage, setLandingMessage] = useState("");

  const load = async () => {
    const { data: result } = await api.get("/homepage-content/manage");
    setData(result);
  };
  useEffect(() => {
    api.get("/homepage-content/manage").then(({ data: result }) => setData(result))
      .catch(() => setError(text("Could not load homepage content.", "تعذر تحميل محتوى الصفحة.")));
  }, [locale]);

  const imageUrl = (url) => resolveMediaUrl(url, api.defaults.baseURL);
  const startType = (item = null) => {
    setKind("type"); setFormOpen(true); setEditing(item?._id || null);
    setForm(item ? { ...item } : { ...blankType, order: data.fragranceTypes.length });
    setImage(null); setPreview(item?.imageUrl ? imageUrl(item.imageUrl) : ""); setError("");
  };
  const submitType = async (event) => {
    event.preventDefault(); setSaving(true); setError("");
    const body = new FormData();
    Object.entries(form).forEach(([key, value]) => body.append(key, String(value ?? "")));
    if (image) body.append("image", image);
    try {
      const uploadConfig = { headers: { "Content-Type": "multipart/form-data" } };
      if (editing) await api.put(`/homepage-content/types/${editing}`, body, uploadConfig);
      else await api.post("/homepage-content/types", body, uploadConfig);
      await load(); setEditing(null); setFormOpen(false); setImage(null); setPreview("");
    } catch (requestError) {
      setError(requestError.response?.data?.message || text("Could not save changes.", "تعذر حفظ التغييرات."));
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
    } catch (requestError) {
      setLandingMessage(requestError.response?.data?.message || requestError.message || text("Could not save landing image.", "تعذر حفظ صورة الصفحة."));
    } finally { setSaving(false); }
  };
  const removeType = async (item) => {
    if (!item._id || !window.confirm(text("Delete this item?", "هل تريد حذف هذا العنصر؟"))) return;
    try { await api.delete(`/homepage-content/types/${item._id}`); await load(); }
    catch (requestError) { setError(requestError.response?.data?.message || text("Could not delete item.", "تعذر حذف العنصر.")); }
  };

  if (role !== "Manager" && role !== "Admin") return <div className="mx-auto max-w-3xl px-4 py-20 text-center">{text("You do not have permission to manage homepage content.", "ليست لديك صلاحية إدارة محتوى الصفحة الرئيسية.")}</div>;
  return <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 sm:gap-7 sm:px-6 sm:py-10 lg:px-8">
    <header className="network-layer px-5 py-5 sm:px-7 sm:py-6"><h1 className="font-display text-2xl font-bold">{text("Homepage content", "محتوى الصفحة الرئيسية")}</h1><p className="mt-2 text-sm text-slate">{text("Manage the landing page image and fragrance-type cards.", "إدارة صورة صفحة الهبوط وبطاقات أنواع العطور.")}</p></header>
    <div className="network-layer-soft flex flex-wrap gap-2 p-2">{[["type", text("Perfume types", "أنواع العطور")], ["landing", text("Landing page image", "صورة صفحة الهبوط")]].map(([id, label]) => <button key={id} onClick={() => { setKind(id); setEditing(null); setFormOpen(false); setError(""); }} className={`rounded-full px-4 py-2.5 text-sm font-semibold transition-colors ${kind === id ? "bg-ink text-white" : "text-slate hover:bg-white/70 hover:text-ink"}`}>{label}</button>)}</div>
    {error && <p role="alert" className="network-layer-soft border-red-200 bg-red-50/85 p-3 text-sm text-red-800">{error}</p>}
    {kind === "landing" ? <section className="network-layer mb-2 max-w-3xl p-4 sm:p-6" aria-labelledby="landing-image-title">
      <h2 id="landing-image-title" className="text-lg font-semibold">{text("Landing page image", "صورة صفحة الهبوط")}</h2>
      <div className="relative mt-4 aspect-[3/2] overflow-hidden rounded-xl bg-white/70">{(landingPreview || data.landingImage?.imageUrl) ? <img src={landingPreview || imageUrl(data.landingImage.imageUrl)} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-sm text-slate">{text("No landing image uploaded yet", "لم يتم رفع صورة صفحة الهبوط بعد")}</div>}</div>
      <p className="mt-2 text-xs text-slate">{text("Recommended: landscape 2400x1600 px, high quality.", "المقاس المقترح: صورة أفقية 2400×1600 بكسل بجودة عالية.")}</p>
      <label className="network-layer-soft mt-4 flex cursor-pointer items-center gap-2 border-dashed p-3 text-sm font-medium"><ImagePlus size={18}/>{text("Choose or replace image", "اختر صورة أو استبدلها")}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (file) { setLandingImageFile(file); setLandingPreview(URL.createObjectURL(file)); setLandingMessage(""); } }} /></label>
      <button type="button" disabled={saving} onClick={saveLandingImage} className="mt-4 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"><Save size={15}/>{saving ? text("Saving…", "جارٍ الحفظ…") : text("Save", "حفظ")}</button>
      {landingMessage && <p role="status" className={`mt-3 text-sm ${landingMessage.includes("successfully") || landingMessage.includes("بنجاح") ? "text-green-700" : "text-red-700"}`}>{landingMessage}</p>}
    </section> : <>
      {formOpen ? <form onSubmit={submitType} className="network-layer mb-2 grid gap-3 p-4 sm:grid-cols-2 sm:p-6">
        <h2 className="text-base font-semibold sm:col-span-2">{editing ? text("Edit perfume type", "تعديل نوع العطر") : text("Add perfume type", "إضافة نوع عطر")}</h2>
        {[["key", text("Stable key (English)", "رمز ثابت بالإنجليزية")], ["nameEn", text("Name (English)", "الاسم بالإنجليزية")], ["nameAr", text("Name (Arabic)", "الاسم بالعربية")]].map(([key, label]) => <label key={key} className="text-xs font-semibold text-slate">{label}<input required dir={key === "nameAr" ? "rtl" : undefined} value={form[key] || ""} onChange={(event) => setForm({ ...form, [key]: event.target.value })} className="mt-1 w-full rounded-lg border border-line bg-white/75 px-3 py-2 text-sm text-ink" />{key === "key" && <span className="mt-1 block font-normal">{text("Use the same key as the product fragrance family to make this card filter matching products.", "استخدم نفس رمز عائلة العطر في المنتج حتى يفتح هذا الكارت المنتجات المطابقة.")}</span>}</label>)}
        <label className="text-xs font-semibold text-slate">{text("Display order", "ترتيب العرض")}<input type="number" value={form.order ?? 0} onChange={(event) => setForm({ ...form, order: Number(event.target.value) })} className="mt-1 w-full rounded-lg border border-line bg-white/75 px-3 py-2 text-sm text-ink" /></label>
        <label className="flex items-center gap-2 self-end py-2 text-sm"><input type="checkbox" checked={form.isActive !== false} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} />{text("Published", "منشور")}</label>
        <label className="network-layer-soft flex min-w-0 flex-wrap cursor-pointer items-center gap-2 border-dashed p-3 text-sm break-words sm:col-span-2"><ImagePlus size={18}/>{text("Choose image (JPEG, PNG, WebP, AVIF)", "اختر صورة (JPEG أو PNG أو WebP أو AVIF)")}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(event) => { const file = event.target.files?.[0]; setImage(file || null); if (file) setPreview(URL.createObjectURL(file)); }} className="sr-only" />{preview && <img src={preview} alt="" className="ms-auto h-16 w-24 max-w-full bg-paper-dim object-contain" />}</label>
        <div className="flex gap-2 sm:col-span-2"><button disabled={saving} className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white"><Save size={15}/>{saving ? text("Saving…", "جارٍ الحفظ…") : text("Save", "حفظ")}</button><button type="button" onClick={() => { setEditing(null); setFormOpen(false); setForm(blankType); }} className="network-layer-soft inline-flex items-center gap-2 px-4 py-2.5 text-sm"><X size={15}/>{text("Cancel", "إلغاء")}</button></div>
      </form> : <button onClick={() => startType()} className="mb-2 w-fit rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white">{text("Add item", "إضافة عنصر")}</button>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{data.fragranceTypes.map((item) => <article key={item._id || item.key} className="network-layer flex min-w-0 items-center gap-3 p-4 sm:p-5">
        {item.imageUrl ? <img src={imageUrl(item.imageUrl)} alt="" className="h-20 w-24 shrink-0 rounded-md bg-white/70 object-contain" /> : <div className="h-20 w-24 shrink-0 rounded-md bg-white/70" />}
        <div className="min-w-0 flex-1"><p className="truncate font-semibold">{ar ? item.nameAr || item.nameEn : item.nameEn || item.nameAr}</p><p className="mt-1 break-all text-xs text-slate">{item.key} · {item.isActive ? text("Published", "منشور") : text("Hidden", "مخفي")}</p><div className="mt-2 flex gap-2"><button onClick={() => startType(item)} className="network-layer-soft p-2" aria-label={text("Edit", "تعديل")}><Pencil size={14}/></button>{item._id && <button onClick={() => removeType(item)} className="border border-line p-2 text-red-700" aria-label={text("Delete", "حذف")}><Trash2 size={14}/></button>}</div></div>
      </article>)}</div>
    </>}
  </div>;
}
