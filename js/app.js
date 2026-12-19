// ReMuz Web - page logic: languages, the file list, and talking to the worker.

const I18N = {
  en: {
    tagline: "Remove background music from your videos and audio. The voice stays clear.",
    format: "Audio files save as", engine: "AI engine",
    engine_unknown: "Starts with your first file", engine_gpu: "Graphics card (fast)", engine_cpu: "Processor (slower)",
    drop: "Drop videos or audio files here", drop_sub: "or click to choose. You can add several at once.",
    private: "Your files never leave your device. Nothing is uploaded or stored.",
    unsupported_browser: "This browser is too old for ReMuz. Please use the latest Chrome, Edge, Firefox or Safari.",
    files: "Files", clear: "Clear finished", empty: "No files yet.",
    st_waiting: "Waiting", st_model: "Downloading AI model (first time only)", st_reading: "Reading audio",
    st_removing: "Removing music", st_saving: "Saving", st_done: "Done", st_error: "Error", st_cancelled: "Cancelled",
    cancel: "Cancel", download: "Download", original: "Original", voice: "Voice only",
    min_left: (n) => (n < 1 ? "less than a minute left" : `about ${n} min left`),
    e_no_audio: "This file has no sound.", e_unreadable: "This file can't be opened. Is it a video or audio file?",
    e_unsupported: "This browser can't read this file's sound format. Try Chrome or Edge, or convert the file to MP4/MP3.",
    e_model_download: "The AI model download was interrupted. Check your internet connection and tap Try again: it continues from where it stopped.",
    retry: "Try again",
    e_model_corrupt: "The AI model download was damaged. Please try again.",
    e_memory: "Not enough memory for this file. Try a shorter file, or use ReMuz Desktop.",
    e_failed: "Something went wrong.",
    faq1_q: "Are my files uploaded anywhere?",
    faq1_a: "No. ReMuz runs entirely inside your browser. Your video or audio is processed on your own device and is never sent to any server. There are no accounts and no tracking.",
    faq2_q: "Why is the first time slow?",
    faq2_a: "The first time, your browser downloads the AI model (about 170 MB). It is then saved in your browser, so next time ReMuz starts quickly and even works offline.",
    faq3_q: "How long does it take?",
    faq3_a: "It depends on your device. With a modern graphics card it takes a few seconds per minute of audio; on the processor alone, roughly one to three minutes per minute of audio. For long lectures, the ReMuz Desktop app is faster.",
    faq4_q: "What happens to songs or nasheeds?",
    faq4_a: "Singing counts as voice, so the singing stays and only the instruments are removed. Speech over very loud music may sound a little thin in places.",
    footer: "Free and open-source software", credits: "AI: Demucs by Meta",
  },
  ml: {
    tagline: "നിങ്ങളുടെ വീഡിയോകളിൽ നിന്നും ഓഡിയോകളിൽ നിന്നും പശ്ചാത്തല സംഗീതം നീക്കം ചെയ്യാം. സംസാരം വ്യക്തമായി നിലനിൽക്കും.",
    format: "ഓഡിയോ ഫയൽ സേവ് ചെയ്യുന്ന ഫോർമാറ്റ്", engine: "AI എഞ്ചിൻ",
    engine_unknown: "ആദ്യ ഫയലിൽ തുടങ്ങും", engine_gpu: "ഗ്രാഫിക്സ് കാർഡ് (വേഗത്തിൽ)", engine_cpu: "പ്രോസസർ (വേഗത കുറവ്)",
    drop: "വീഡിയോ അല്ലെങ്കിൽ ഓഡിയോ ഫയലുകൾ ഇവിടെ ഇടുക", drop_sub: "അല്ലെങ്കിൽ ക്ലിക്ക് ചെയ്ത് തിരഞ്ഞെടുക്കുക. ഒരേസമയം പല ഫയലുകൾ ചേർക്കാം.",
    private: "നിങ്ങളുടെ ഫയലുകൾ നിങ്ങളുടെ ഉപകരണം വിട്ടുപോകുന്നില്ല. ഒന്നും അപ്‌ലോഡ് ചെയ്യുകയോ സൂക്ഷിക്കുകയോ ചെയ്യുന്നില്ല.",
    unsupported_browser: "ഈ ബ്രൗസർ ReMuz-ന് പഴയതാണ്. ഏറ്റവും പുതിയ Chrome, Edge, Firefox അല്ലെങ്കിൽ Safari ഉപയോഗിക്കുക.",
    files: "ഫയലുകൾ", clear: "പൂർത്തിയായവ നീക്കുക", empty: "ഇതുവരെ ഫയലുകളൊന്നുമില്ല.",
    st_waiting: "കാത്തിരിക്കുന്നു", st_model: "AI മോഡൽ ഡൗൺലോഡ് ചെയ്യുന്നു (ആദ്യതവണ മാത്രം)", st_reading: "ഓഡിയോ വായിക്കുന്നു",
    st_removing: "സംഗീതം നീക്കം ചെയ്യുന്നു", st_saving: "സേവ് ചെയ്യുന്നു", st_done: "പൂർത്തിയായി", st_error: "പിശക്", st_cancelled: "റദ്ദാക്കി",
    cancel: "റദ്ദാക്കുക", download: "ഡൗൺലോഡ്", original: "യഥാർത്ഥം", voice: "സംസാരം മാത്രം",
    min_left: (n) => (n < 1 ? "ഒരു മിനിറ്റിൽ താഴെ ബാക്കി" : `ഏകദേശം ${n} മിനിറ്റ് ബാക്കി`),
    e_no_audio: "ഈ ഫയലിൽ ശബ്ദമില്ല.", e_unreadable: "ഈ ഫയൽ തുറക്കാൻ കഴിയുന്നില്ല. ഇത് വീഡിയോ/ഓഡിയോ ഫയൽ ആണോ?",
    e_unsupported: "ഈ ബ്രൗസറിന് ഈ ഫയലിന്റെ ശബ്ദ ഫോർമാറ്റ് വായിക്കാൻ കഴിയില്ല. Chrome/Edge ഉപയോഗിക്കുക, അല്ലെങ്കിൽ ഫയൽ MP4/MP3 ആക്കി മാറ്റുക.",
    e_model_download: "AI മോഡലിന്റെ ഡൗൺലോഡ് തടസ്സപ്പെട്ടു. ഇന്റർനെറ്റ് കണക്ഷൻ പരിശോധിച്ച് \"വീണ്ടും ശ്രമിക്കുക\" അമർത്തുക: നിന്നിടത്തു നിന്ന് ഡൗൺലോഡ് തുടരും.",
    retry: "വീണ്ടും ശ്രമിക്കുക",
    e_model_corrupt: "ഡൗൺലോഡ് ചെയ്ത AI മോഡൽ കേടായി. വീണ്ടും ശ്രമിക്കുക.",
    e_memory: "ഈ ഫയലിന് മതിയായ മെമ്മറിയില്ല. ചെറിയ ഫയൽ ഉപയോഗിക്കുക, അല്ലെങ്കിൽ ReMuz ഡെസ്ക്ടോപ്പ് ഉപയോഗിക്കുക.",
    e_failed: "എന്തോ പിശക് സംഭവിച്ചു.",
    faq1_q: "എന്റെ ഫയലുകൾ എവിടെയെങ്കിലും അപ്‌ലോഡ് ചെയ്യപ്പെടുമോ?",
    faq1_a: "ഇല്ല. ReMuz പൂർണ്ണമായും നിങ്ങളുടെ ബ്രൗസറിനുള്ളിലാണ് പ്രവർത്തിക്കുന്നത്. നിങ്ങളുടെ വീഡിയോയും ഓഡിയോയും നിങ്ങളുടെ ഉപകരണത്തിൽ തന്നെ പ്രോസസ് ചെയ്യുന്നു; ഒരു സെർവറിലേക്കും അയയ്ക്കുന്നില്ല. അക്കൗണ്ടോ ട്രാക്കിംഗോ ഇല്ല.",
    faq2_q: "ആദ്യതവണ എന്തുകൊണ്ട് സമയമെടുക്കുന്നു?",
    faq2_a: "ആദ്യതവണ നിങ്ങളുടെ ബ്രൗസർ AI മോഡൽ (ഏകദേശം 170 MB) ഡൗൺലോഡ് ചെയ്യുന്നു. പിന്നീട് അത് ബ്രൗസറിൽ സൂക്ഷിക്കുന്നതിനാൽ അടുത്ത തവണ വേഗത്തിൽ തുടങ്ങും, ഇന്റർനെറ്റ് ഇല്ലാതെയും പ്രവർത്തിക്കും.",
    faq3_q: "എത്ര സമയമെടുക്കും?",
    faq3_a: "അത് നിങ്ങളുടെ ഉപകരണത്തെ ആശ്രയിച്ചിരിക്കുന്നു. പുതിയ ഗ്രാഫിക്സ് കാർഡുണ്ടെങ്കിൽ ഓരോ മിനിറ്റ് ഓഡിയോയ്ക്കും ഏതാനും സെക്കൻഡുകൾ; പ്രോസസർ മാത്രമാണെങ്കിൽ ഓരോ മിനിറ്റിനും ഏകദേശം ഒന്ന് മുതൽ മൂന്ന് മിനിറ്റ് വരെ. നീണ്ട ക്ലാസുകൾക്ക് ReMuz ഡെസ്ക്ടോപ്പ് ആപ്പ് കൂടുതൽ വേഗതയുള്ളതാണ്.",
    faq4_q: "പാട്ടുകൾക്കും നശീദുകൾക്കും എന്ത് സംഭവിക്കും?",
    faq4_a: "പാട്ട് സംസാരമായി കണക്കാക്കുന്നതിനാൽ പാട്ട് നിലനിൽക്കും, വാദ്യോപകരണങ്ങൾ മാത്രം നീക്കം ചെയ്യപ്പെടും. വളരെ ഉച്ചത്തിലുള്ള സംഗീതത്തിന് മുകളിലുള്ള സംസാരം ചിലയിടങ്ങളിൽ അൽപ്പം നേർത്തതായി തോന്നാം.",
    footer: "സൗജന്യ ഓപ്പൺ സോഴ്സ് സോഫ്റ്റ്‌വെയർ", credits: "AI: Meta-യുടെ Demucs",
  },
  ar: {
    tagline: "أزِل الموسيقى الخلفية من مقاطع الفيديو والصوت، ويبقى الكلام واضحًا.",
    format: "صيغة حفظ ملفات الصوت", engine: "محرك الذكاء الاصطناعي",
    engine_unknown: "يبدأ مع أول ملف", engine_gpu: "بطاقة الرسومات (سريع)", engine_cpu: "المعالج (أبطأ)",
    drop: "اسحب ملفات الفيديو أو الصوت إلى هنا", drop_sub: "أو انقر للاختيار. يمكنك إضافة عدة ملفات معًا.",
    private: "ملفاتك لا تغادر جهازك أبدًا. لا يُرفع أي شيء ولا يُخزَّن.",
    unsupported_browser: "هذا المتصفح قديم ولا يدعم ReMuz. يُرجى استخدام أحدث إصدار من Chrome أو Edge أو Firefox أو Safari.",
    files: "الملفات", clear: "مسح المكتملة", empty: "لا توجد ملفات بعد.",
    st_waiting: "في الانتظار", st_model: "تنزيل نموذج الذكاء الاصطناعي (في المرة الأولى فقط)", st_reading: "قراءة الصوت",
    st_removing: "جارٍ إزالة الموسيقى", st_saving: "جارٍ الحفظ", st_done: "تم", st_error: "خطأ", st_cancelled: "أُلغي",
    cancel: "إلغاء", download: "تنزيل", original: "الأصلي", voice: "الكلام فقط",
    min_left: (n) => (n < 1 ? "أقل من دقيقة متبقية" : `نحو ${n} دقيقة متبقية`),
    e_no_audio: "لا يحتوي هذا الملف على صوت.", e_unreadable: "تعذّر فتح هذا الملف. هل هو ملف فيديو أو صوت؟",
    e_unsupported: "لا يستطيع هذا المتصفح قراءة صيغة الصوت في هذا الملف. جرّب Chrome أو Edge، أو حوّل الملف إلى MP4/MP3.",
    e_model_download: "انقطع تنزيل نموذج الذكاء الاصطناعي. تحقّق من اتصالك بالإنترنت ثم اضغط \"إعادة المحاولة\"، وسيُستأنف التنزيل من حيث توقّف.",
    retry: "إعادة المحاولة",
    e_model_corrupt: "النموذج الذي نُزِّل تالف. يُرجى المحاولة مجددًا.",
    e_memory: "لا تكفي الذاكرة لهذا الملف. جرّب ملفًا أقصر أو استخدم نسخة ReMuz لسطح المكتب.",
    e_failed: "حدث خطأ ما.",
    faq1_q: "هل تُرفع ملفاتي إلى أي مكان؟",
    faq1_a: "لا. يعمل ReMuz بالكامل داخل متصفحك. يُعالَج الفيديو أو الصوت على جهازك ولا يُرسل إلى أي خادم. لا حسابات ولا تتبّع.",
    faq2_q: "لماذا تكون المرة الأولى بطيئة؟",
    faq2_a: "في المرة الأولى ينزّل متصفحك نموذج الذكاء الاصطناعي (نحو 170 ميغابايت)، ثم يحفظه، فيبدأ ReMuz بسرعة في المرات التالية ويعمل حتى دون اتصال بالإنترنت.",
    faq3_q: "كم يستغرق الأمر؟",
    faq3_a: "يعتمد على جهازك. مع بطاقة رسومات حديثة: بضع ثوانٍ لكل دقيقة من الصوت؛ وعلى المعالج فقط: من دقيقة إلى ثلاث دقائق تقريبًا لكل دقيقة. للمحاضرات الطويلة، نسخة ReMuz لسطح المكتب أسرع.",
    faq4_q: "ماذا يحدث للأغاني والأناشيد؟",
    faq4_a: "يُعدّ الغناء صوتًا بشريًا، فيبقى الغناء وتُزال الآلات فقط. قد يبدو الكلام فوق موسيقى عالية جدًا ضعيفًا قليلًا في بعض المواضع.",
    footer: "برنامج مجاني ومفتوح المصدر", credits: "الذكاء الاصطناعي: Demucs من Meta",
  },
};

const $ = (id) => document.getElementById(id);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
let lang = store.get("remuz_lang") || (navigator.language || "en").slice(0, 2);
if (!I18N[lang]) lang = "en";
const t = (k) => I18N[lang][k] ?? I18N.en[k] ?? k;

// ---------------------------------------------------------------- service worker
// Lets the app work offline and enables multi-threading (cross-origin isolation).
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").then(() => {
    if (!window.crossOriginIsolated && !sessionStorage.getItem("remuz_reloaded")) {
      navigator.serviceWorker.ready.then(() => {
        sessionStorage.setItem("remuz_reloaded", "1");
        if (!navigator.serviceWorker.controller) location.reload();
      });
    }
  }).catch(() => {});
}

const supported = typeof Worker !== "undefined" && typeof WebAssembly !== "undefined" &&
  typeof AudioData !== "undefined" && typeof AudioEncoder !== "undefined";
if (!supported) $("unsupported").classList.remove("hidden");

// ---------------------------------------------------------------- state
const jobs = [];            // {id, file, name, status, stage, progress, eta, error, url, outName, isVideo}
let running = null;
let worker = null;
let engine = null;          // 'webgpu' | 'wasm'

function getWorker() {
  if (worker) return worker;
  worker = new Worker("js/worker.js", { type: "module" });
  worker.onmessage = ({ data }) => {
    if (data.type === "device") { engine = data.provider; renderEngine(); return; }
    const job = jobs.find((j) => j.id === data.id);
    if (!job) return;
    if (data.type === "progress") {
      Object.assign(job, { stage: data.stage, progress: data.progress, eta: data.eta ?? null });
    } else if (data.type === "done") {
      const blob = new Blob([data.buffer], { type: data.mime });
      const base = job.name.replace(/\.[^.]+$/, "");
      Object.assign(job, { status: "done", stage: "done", url: URL.createObjectURL(blob),
        outName: `${base} - voice only.${data.ext}`, isVideo: data.isVideo });
      running = null; next();
    } else if (data.type === "error") {
      let code = data.code;
      if (code === "failed" && /memory|allocation|RangeError/i.test(data.detail || "")) code = "memory";
      Object.assign(job, code === "cancelled" ? { status: "cancelled", stage: "cancelled" }
        : { status: "error", stage: "error", error: code, detail: code === "failed" ? data.detail : "" });
      running = null; next();
    }
    render();
  };
  worker.onerror = (e) => {
    if (running) Object.assign(running, { status: "error", stage: "error", error: "failed", detail: e.message || "" });
    worker = null; running = null; render(); next();
  };
  return worker;
}

function next() {
  if (running) return;
  const job = jobs.find((j) => j.status === "queued");
  if (!job) return;
  running = job;
  Object.assign(job, { status: "running", stage: "reading", progress: 0 });
  getWorker().postMessage({ type: "job", id: job.id, file: job.file, format: $("format").value,
    forceCpu: new URLSearchParams(location.search).get("engine") === "cpu" });
  render();
}

function addFiles(files) {
  for (const file of files) {
    jobs.push({ id: Math.random().toString(36).slice(2), file, name: file.name, status: "queued", stage: "waiting", progress: 0 });
  }
  render(); next();
}

function cancel(id) {
  const job = jobs.find((j) => j.id === id);
  if (!job) return;
  if (job.status === "queued") { Object.assign(job, { status: "cancelled", stage: "cancelled" }); render(); }
  else if (job.status === "running") worker?.postMessage({ type: "cancel" });
}

// ---------------------------------------------------------------- rendering
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const open = {};

function itemHTML(j) {
  const busy = j.status === "queued" || j.status === "running";
  const badge = j.status === "running" ? "" : j.status;
  let body = "";
  if (busy) {
    const right = j.stage === "removing" && j.eta != null ? t("min_left")(Math.round(j.eta / 60)) : (j.status === "running" ? j.progress + "%" : "");
    body = `<div class="bar"><div style="width:${j.status === "running" ? j.progress : 0}%"></div></div>
      ${j.status === "running" ? `<div class="meta"><span>${t("st_" + j.stage)}</span><span>${right}</span></div>` : ""}`;
  }
  if (j.status === "error") body = `<div class="err">${t("e_" + j.error)}${j.detail ? `<br><small>${esc(j.detail)}</small>` : ""}</div>
      ${["no_audio", "unreadable", "unsupported"].includes(j.error) ? "" : `<div class="actions"><button class="btn soft" data-retry="${j.id}">${t("retry")}</button></div>`}`;
  if (j.status === "done") {
    body = `<div class="actions">
        <a class="btn green" href="${j.url}" download="${esc(j.outName)}">${t("download")}</a>
        <button class="btn soft" data-toggle="${j.id}">${t("original")} / ${t("voice")}</button>
      </div>
      <div class="${open[j.id] ? "" : "hidden"}" id="cmp-${j.id}"></div>
      <div class="meta" style="margin-top:8px"><span>${esc(j.outName)}</span></div>`;
  }
  return `<div class="item" data-id="${j.id}" data-status="${j.status}" data-lang="${lang}">
    <div class="row"><span class="name" title="${esc(j.name)}">${esc(j.name)}</span>
      ${badge ? `<span class="badge ${badge}">${t("st_" + (badge === "queued" ? "waiting" : badge))}</span>` : ""}
      ${busy ? `<button class="link" data-cancel="${j.id}">${t("cancel")}</button>` : ""}</div>
    ${body}</div>`;
}

function compareHTML(j) {
  if (!j.origUrl) j.origUrl = URL.createObjectURL(j.file);
  return `<div class="compare">
      <div><h3>${t("original")}</h3><audio controls preload="none" src="${j.origUrl}"></audio></div>
      <div><h3>${t("voice")}</h3><audio controls preload="none" src="${j.url}"></audio></div>
    </div>
    ${j.isVideo ? `<video controls preload="metadata" src="${j.url}"></video>` : ""}`;
}

function render() {
  const list = $("list");
  for (const j of jobs) {
    let el = list.querySelector(`.item[data-id="${j.id}"]`);
    const sig = `${j.status}|${j.stage}|${j.progress}|${j.eta}|${lang}`;
    if (el && el.dataset.sig === sig) continue;
    // Finished items are drawn once per language, so players keep playing
    if (el && j.status === "done" && el.dataset.status === "done" && el.dataset.lang === lang) continue;
    const tmp = document.createElement("div");
    tmp.innerHTML = itemHTML(j);
    const fresh = tmp.firstElementChild;
    fresh.dataset.sig = sig;
    if (el) el.replaceWith(fresh); else list.appendChild(fresh);
    if (j.status === "done" && open[j.id]) fresh.querySelector(`#cmp-${j.id}`).innerHTML = compareHTML(j);
  }
  list.querySelectorAll(".item").forEach((el) => { if (!jobs.some((j) => j.id === el.dataset.id)) el.remove(); });
  $("empty").classList.toggle("hidden", jobs.length > 0);
}

function renderEngine() {
  const el = $("engineInfo");
  if (!engine) { el.dataset.t = "engine_unknown"; el.textContent = t("engine_unknown"); return; }
  el.removeAttribute("data-t");
  el.innerHTML = `<b>${t(engine === "webgpu" ? "engine_gpu" : "engine_cpu")}</b>`;
}

function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  document.querySelectorAll("[data-t]").forEach((el) => (el.textContent = t(el.dataset.t)));
  document.querySelectorAll(".langs button").forEach((b) => b.classList.toggle("on", b.dataset.lang === lang));
  renderEngine(); render();
}

// ---------------------------------------------------------------- events
document.querySelectorAll(".langs button").forEach((b) => (b.onclick = () => { lang = b.dataset.lang; store.set("remuz_lang", lang); applyLang(); }));
const fmt = store.get("remuz_format"); if (fmt) $("format").value = fmt;
$("format").onchange = () => store.set("remuz_format", $("format").value);
$("drop").onclick = () => $("file").click();
$("drop").onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("file").click(); } };
$("file").onchange = (e) => { addFiles([...e.target.files]); e.target.value = ""; };
["dragenter", "dragover"].forEach((ev) => $("drop").addEventListener(ev, (e) => { e.preventDefault(); $("drop").classList.add("over"); }));
["dragleave", "drop"].forEach((ev) => $("drop").addEventListener(ev, (e) => { e.preventDefault(); $("drop").classList.remove("over"); }));
$("drop").addEventListener("drop", (e) => addFiles([...e.dataTransfer.files]));
$("list").addEventListener("click", (e) => {
  const c = e.target.closest("[data-cancel]"), tg = e.target.closest("[data-toggle]"), rt = e.target.closest("[data-retry]");
  if (c) cancel(c.dataset.cancel);
  if (rt) {
    const j = jobs.find((x) => x.id === rt.dataset.retry);
    if (j) { Object.assign(j, { status: "queued", stage: "waiting", progress: 0, error: null, detail: "" }); render(); next(); }
  }
  if (tg) {
    const id = tg.dataset.toggle, j = jobs.find((x) => x.id === id), box = $("cmp-" + id);
    open[id] = !open[id];
    if (open[id] && !box.innerHTML) box.innerHTML = compareHTML(j);
    box.classList.toggle("hidden", !open[id]);
  }
});
$("clear").onclick = () => {
  for (let i = jobs.length - 1; i >= 0; i--) {
    const j = jobs[i];
    if (["done", "error", "cancelled"].includes(j.status)) {
      if (j.url) URL.revokeObjectURL(j.url);
      if (j.origUrl) URL.revokeObjectURL(j.origUrl);
      jobs.splice(i, 1);
    }
  }
  render();
};
window.addEventListener("beforeunload", (e) => { if (running) { e.preventDefault(); e.returnValue = ""; } });

applyLang();
