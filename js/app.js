// ReMuz Web - page logic: languages, the file list, asking before the one-time
// AI download, and talking to the worker that does the actual work.

const I18N = {
  en: {
    h1: "Keep the voice. Lose the music.",
    lede: "Remove background music from lectures, talks and your own videos. Free, and it runs right in your browser.",
    fact1: "Free, no sign-up", fact2: "Your files stay on your device", fact3: "Works offline after first use",
    drop: "Drop videos or audio files here", drop_sub: "or choose them from your device. You can add several at once.",
    choose: "Choose files", format: "Audio saves as", engine_gpu: "Using your graphics card", engine_cpu: "Using your processor",
    unsupported_browser: "This browser is too old for ReMuz. Please use the latest Chrome, Edge, Firefox or Safari.",
    files: "Your files", clear: "Clear finished",
    st_waiting: "Waiting", st_model: "Downloading the AI (first time only)", st_reading: "Reading audio",
    st_removing: "Removing music", st_switching: "Switching to the processor", st_saving: "Saving", st_done: "Done", st_error: "Didn't work", st_cancelled: "Cancelled",
    cancel: "Cancel", download: "Download", compare: "Compare", original: "Original", voice: "Voice only", retry: "Try again",
    min_left: (n) => (n < 1 ? "less than a minute left" : `about ${n} min left`),
    e_no_audio: "This file has no sound.", e_unreadable: "This file can't be opened. Choose a video or audio file.",
    e_unsupported: "This browser can't read this file's sound format. Try Chrome or Edge, or convert the file to MP4 or MP3.",
    e_model_download: "The AI download was interrupted. Check your internet connection and tap Try again: it continues from where it stopped.",
    e_model_corrupt: "The AI download was damaged. Tap Try again.",
    e_memory: "This device doesn't have enough memory for this file. Try a shorter file, or use ReMuz Desktop on a computer.",
    e_failed: "Something stopped this file.", e_declined: "Not started. Add the file again whenever you're ready.",
    how: "How it works",
    s1: "Choose a file", s1d: "A video or audio file: MP4, MOV, WebM, MP3, M4A, WAV and more. Add several at once.",
    s2: "AI removes the music", s2d: "It separates the voice from the music on your own device, so nothing is uploaded.",
    s3: "Download", s3d: "Compare with the original, then save. Videos keep their picture, in sync with the voice.",
    faq: "Questions",
    faq1_q: "Are my files uploaded anywhere?",
    faq1_a: "No. ReMuz runs entirely inside your browser. Your video or audio is processed on your own device and never sent to any server. There are no accounts and no tracking.",
    faq2_q: "How much data does it use?",
    faq2_a: "The first time, ReMuz downloads its AI once: about 45 MB. It asks before it starts. The AI is then saved on your device, so later it starts quickly, works offline and uses no more data. You can delete it at the bottom of this page.",
    faq3_q: "How long does it take?",
    faq3_a: "It depends on your device. With a graphics card it takes a few seconds per minute of audio; on the processor alone, about one to three minutes per minute of audio. Phones are slower. For long lectures, ReMuz Desktop on a computer is faster.",
    faq4_q: "What happens to songs or nasheeds?",
    faq4_a: "Singing counts as voice, so the singing stays and only the instruments are removed. Speech over very loud music may sound a little thin in places.",
    footer: "ReMuz is free and open-source software by {org}.",
    licences: "Licences", credits: "AI: Demucs by Meta", delete_model: "Delete the saved AI from this device", delete_busy: "Finish or cancel the current file first.",
    deleted: "Deleted. ReMuz will ask before downloading it again.", nothing_saved: "Nothing is saved on this device.",
    consent_title: "Before the first use",
    consent_text: (n) => `ReMuz needs to download its AI once: about ${n} MB. After that it is saved on this device, works offline and uses no more data.`,
    consent_wifi: "Using mobile data? Wi-Fi is better if you can.",
    consent_yes: (n) => `Download ${n} MB and start`, consent_no: "Not now",
  },
  ml: {
    h1: "സംസാരം നിലനിർത്താം, സംഗീതം ഒഴിവാക്കാം.",
    lede: "ക്ലാസുകളിൽ നിന്നും പ്രഭാഷണങ്ങളിൽ നിന്നും നിങ്ങളുടെ വീഡിയോകളിൽ നിന്നും പശ്ചാത്തല സംഗീതം നീക്കാം. സൗജന്യമാണ്, നിങ്ങളുടെ ബ്രൗസറിൽ തന്നെ പ്രവർത്തിക്കും.",
    fact1: "സൗജന്യം, സൈൻ-അപ്പ് വേണ്ട", fact2: "ഫയലുകൾ നിങ്ങളുടെ ഉപകരണത്തിൽ തന്നെ", fact3: "ആദ്യ ഉപയോഗത്തിനു ശേഷം ഓഫ്‌ലൈനിലും",
    drop: "വീഡിയോ അല്ലെങ്കിൽ ഓഡിയോ ഫയലുകൾ ഇവിടെ ഇടുക", drop_sub: "അല്ലെങ്കിൽ ഉപകരണത്തിൽ നിന്ന് തിരഞ്ഞെടുക്കുക. ഒരേസമയം പലതും ചേർക്കാം.",
    choose: "ഫയലുകൾ തിരഞ്ഞെടുക്കുക", format: "ഓഡിയോ സേവ് ചെയ്യുന്നത്", engine_gpu: "ഗ്രാഫിക്സ് കാർഡ് ഉപയോഗിക്കുന്നു", engine_cpu: "പ്രോസസർ ഉപയോഗിക്കുന്നു",
    unsupported_browser: "ഈ ബ്രൗസർ ReMuz-ന് പഴയതാണ്. ഏറ്റവും പുതിയ Chrome, Edge, Firefox അല്ലെങ്കിൽ Safari ഉപയോഗിക്കുക.",
    files: "നിങ്ങളുടെ ഫയലുകൾ", clear: "പൂർത്തിയായവ നീക്കുക",
    st_waiting: "കാത്തിരിക്കുന്നു", st_model: "AI ഡൗൺലോഡ് ചെയ്യുന്നു (ആദ്യതവണ മാത്രം)", st_reading: "ഓഡിയോ വായിക്കുന്നു",
    st_removing: "സംഗീതം നീക്കം ചെയ്യുന്നു", st_switching: "പ്രോസസറിലേക്ക് മാറുന്നു", st_saving: "സേവ് ചെയ്യുന്നു", st_done: "പൂർത്തിയായി", st_error: "നടന്നില്ല", st_cancelled: "റദ്ദാക്കി",
    cancel: "റദ്ദാക്കുക", download: "ഡൗൺലോഡ്", compare: "താരതമ്യം ചെയ്യുക", original: "യഥാർത്ഥം", voice: "സംസാരം മാത്രം", retry: "വീണ്ടും ശ്രമിക്കുക",
    min_left: (n) => (n < 1 ? "ഒരു മിനിറ്റിൽ താഴെ ബാക്കി" : `ഏകദേശം ${n} മിനിറ്റ് ബാക്കി`),
    e_no_audio: "ഈ ഫയലിൽ ശബ്ദമില്ല.", e_unreadable: "ഈ ഫയൽ തുറക്കാൻ കഴിയുന്നില്ല. ഒരു വീഡിയോ അല്ലെങ്കിൽ ഓഡിയോ ഫയൽ തിരഞ്ഞെടുക്കുക.",
    e_unsupported: "ഈ ബ്രൗസറിന് ഈ ഫയലിന്റെ ശബ്ദ ഫോർമാറ്റ് വായിക്കാൻ കഴിയില്ല. Chrome/Edge ഉപയോഗിക്കുക, അല്ലെങ്കിൽ ഫയൽ MP4/MP3 ആക്കി മാറ്റുക.",
    e_model_download: "AI-യുടെ ഡൗൺലോഡ് തടസ്സപ്പെട്ടു. ഇന്റർനെറ്റ് കണക്ഷൻ പരിശോധിച്ച് \"വീണ്ടും ശ്രമിക്കുക\" അമർത്തുക: നിന്നിടത്തു നിന്ന് ഡൗൺലോഡ് തുടരും.",
    e_model_corrupt: "ഡൗൺലോഡ് ചെയ്ത AI കേടായി. \"വീണ്ടും ശ്രമിക്കുക\" അമർത്തുക.",
    e_memory: "ഈ ഫയലിന് ഈ ഉപകരണത്തിൽ മതിയായ മെമ്മറിയില്ല. ചെറിയ ഫയൽ ഉപയോഗിക്കുക, അല്ലെങ്കിൽ കമ്പ്യൂട്ടറിൽ ReMuz ഡെസ്ക്ടോപ്പ് ഉപയോഗിക്കുക.",
    e_failed: "ഈ ഫയലിന്റെ പ്രവർത്തനം നിന്നുപോയി.", e_declined: "തുടങ്ങിയിട്ടില്ല. തയ്യാറാകുമ്പോൾ ഫയൽ വീണ്ടും ചേർക്കുക.",
    how: "എങ്ങനെ പ്രവർത്തിക്കുന്നു",
    s1: "ഫയൽ തിരഞ്ഞെടുക്കുക", s1d: "MP4, MOV, WebM, MP3, M4A, WAV തുടങ്ങിയവ. ഒരേസമയം പലതും ചേർക്കാം.",
    s2: "AI സംഗീതം നീക്കുന്നു", s2d: "നിങ്ങളുടെ ഉപകരണത്തിൽ തന്നെ സംസാരവും സംഗീതവും വേർതിരിക്കുന്നു; ഒന്നും അപ്‌ലോഡ് ചെയ്യുന്നില്ല.",
    s3: "ഡൗൺലോഡ് ചെയ്യുക", s3d: "യഥാർത്ഥവുമായി താരതമ്യം ചെയ്ത് സേവ് ചെയ്യുക. വീഡിയോയുടെ ദൃശ്യം അതേപടി, സംസാരവുമായി ഒത്തുചേർന്ന്.",
    faq: "സംശയങ്ങൾ",
    faq1_q: "എന്റെ ഫയലുകൾ എവിടെയെങ്കിലും അപ്‌ലോഡ് ചെയ്യപ്പെടുമോ?",
    faq1_a: "ഇല്ല. ReMuz പൂർണ്ണമായും നിങ്ങളുടെ ബ്രൗസറിനുള്ളിലാണ് പ്രവർത്തിക്കുന്നത്. നിങ്ങളുടെ വീഡിയോയും ഓഡിയോയും നിങ്ങളുടെ ഉപകരണത്തിൽ തന്നെ പ്രോസസ് ചെയ്യുന്നു; ഒരു സെർവറിലേക്കും അയയ്ക്കുന്നില്ല. അക്കൗണ്ടോ ട്രാക്കിംഗോ ഇല്ല.",
    faq2_q: "എത്ര ഡാറ്റ ഉപയോഗിക്കും?",
    faq2_a: "ആദ്യതവണ മാത്രം ReMuz അതിന്റെ AI ഡൗൺലോഡ് ചെയ്യും: ഏകദേശം 45 MB. തുടങ്ങുന്നതിനു മുമ്പ് അനുവാദം ചോദിക്കും. പിന്നീട് അത് നിങ്ങളുടെ ഉപകരണത്തിൽ സൂക്ഷിക്കുന്നതിനാൽ വേഗത്തിൽ തുടങ്ങും, ഓഫ്‌ലൈനിലും പ്രവർത്തിക്കും, കൂടുതൽ ഡാറ്റ ഉപയോഗിക്കില്ല. ഈ പേജിന്റെ താഴെ നിന്ന് അത് നീക്കം ചെയ്യാനും കഴിയും.",
    faq3_q: "എത്ര സമയമെടുക്കും?",
    faq3_a: "അത് നിങ്ങളുടെ ഉപകരണത്തെ ആശ്രയിച്ചിരിക്കുന്നു. ഗ്രാഫിക്സ് കാർഡുണ്ടെങ്കിൽ ഓരോ മിനിറ്റ് ഓഡിയോയ്ക്കും ഏതാനും സെക്കൻഡുകൾ; പ്രോസസർ മാത്രമാണെങ്കിൽ ഓരോ മിനിറ്റിനും ഏകദേശം ഒന്ന് മുതൽ മൂന്ന് മിനിറ്റ് വരെ. ഫോണുകളിൽ കൂടുതൽ സമയമെടുക്കും. നീണ്ട ക്ലാസുകൾക്ക് കമ്പ്യൂട്ടറിലെ ReMuz ഡെസ്ക്ടോപ്പ് ആണ് വേഗത്തിൽ.",
    faq4_q: "പാട്ടുകൾക്കും നശീദുകൾക്കും എന്ത് സംഭവിക്കും?",
    faq4_a: "പാട്ട് സംസാരമായി കണക്കാക്കുന്നതിനാൽ പാട്ട് നിലനിൽക്കും, വാദ്യോപകരണങ്ങൾ മാത്രം നീക്കം ചെയ്യപ്പെടും. വളരെ ഉച്ചത്തിലുള്ള സംഗീതത്തിന് മുകളിലുള്ള സംസാരം ചിലയിടങ്ങളിൽ അൽപ്പം നേർത്തതായി തോന്നാം.",
    footer: "ReMuz, {org} ഒരുക്കിയ സൗജന്യ ഓപ്പൺ സോഴ്സ് സോഫ്റ്റ്‌വെയറാണ്.",
    licences: "ലൈസൻസുകൾ", credits: "AI: Meta-യുടെ Demucs", delete_model: "ഈ ഉപകരണത്തിൽ സൂക്ഷിച്ച AI നീക്കം ചെയ്യുക", delete_busy: "ഇപ്പോഴത്തെ ഫയൽ പൂർത്തിയാകുന്നതുവരെ കാത്തിരിക്കുക, അല്ലെങ്കിൽ അത് റദ്ദാക്കുക.",
    deleted: "നീക്കം ചെയ്തു. വീണ്ടും ഡൗൺലോഡ് ചെയ്യുന്നതിനു മുമ്പ് ReMuz ചോദിക്കും.", nothing_saved: "ഈ ഉപകരണത്തിൽ ഒന്നും സൂക്ഷിച്ചിട്ടില്ല.",
    consent_title: "ആദ്യ ഉപയോഗത്തിന് മുമ്പ്",
    consent_text: (n) => `ReMuz-ന് അതിന്റെ AI ഒരു തവണ ഡൗൺലോഡ് ചെയ്യണം: ഏകദേശം ${n} MB. അതിനുശേഷം ഇത് ഈ ഉപകരണത്തിൽ സൂക്ഷിക്കും; ഓഫ്‌ലൈനിലും പ്രവർത്തിക്കും, പിന്നീട് ഡാറ്റ ഉപയോഗിക്കില്ല.`,
    consent_wifi: "മൊബൈൽ ഡാറ്റയിലാണോ? കഴിയുമെങ്കിൽ Wi-Fi ഉപയോഗിക്കുന്നതാണ് നല്ലത്.",
    consent_yes: (n) => `${n} MB ഡൗൺലോഡ് ചെയ്ത് തുടങ്ങുക`, consent_no: "ഇപ്പോൾ വേണ്ട",
  },
  ar: {
    h1: "احتفظ بالكلام، وتخلّص من الموسيقى.",
    lede: "أزِل الموسيقى الخلفية من الدروس والمحاضرات ومقاطعك الخاصة. مجاني، ويعمل داخل متصفحك مباشرة.",
    fact1: "مجاني دون تسجيل", fact2: "ملفاتك تبقى على جهازك", fact3: "يعمل دون إنترنت بعد أول استخدام",
    drop: "اسحب ملفات الفيديو أو الصوت إلى هنا", drop_sub: "أو اخترها من جهازك. يمكنك إضافة عدة ملفات معًا.",
    choose: "اختر الملفات", format: "يُحفظ الصوت بصيغة", engine_gpu: "يستخدم بطاقة الرسومات", engine_cpu: "يستخدم المعالج",
    unsupported_browser: "هذا المتصفح قديم ولا يدعم ReMuz. يُرجى استخدام أحدث إصدار من Chrome أو Edge أو Firefox أو Safari.",
    files: "ملفاتك", clear: "مسح المكتملة",
    st_waiting: "في الانتظار", st_model: "تنزيل الذكاء الاصطناعي (في المرة الأولى فقط)", st_reading: "قراءة الصوت",
    st_removing: "جارٍ إزالة الموسيقى", st_switching: "التحويل إلى المعالج", st_saving: "جارٍ الحفظ", st_done: "تم", st_error: "لم ينجح", st_cancelled: "أُلغي",
    cancel: "إلغاء", download: "تنزيل", compare: "قارِن", original: "الأصلي", voice: "الكلام فقط", retry: "إعادة المحاولة",
    min_left: (n) => (n < 1 ? "أقل من دقيقة متبقية" : `نحو ${n} دقيقة متبقية`),
    e_no_audio: "لا يحتوي هذا الملف على صوت.", e_unreadable: "تعذّر فتح هذا الملف. اختر ملف فيديو أو صوت.",
    e_unsupported: "لا يستطيع هذا المتصفح قراءة صيغة الصوت في هذا الملف. جرّب Chrome أو Edge، أو حوّل الملف إلى MP4 أو MP3.",
    e_model_download: "انقطع تنزيل الذكاء الاصطناعي. تحقّق من اتصالك بالإنترنت ثم اضغط \"إعادة المحاولة\"، وسيُستأنف التنزيل من حيث توقّف.",
    e_model_corrupt: "التنزيل تالف. اضغط \"إعادة المحاولة\".",
    e_memory: "ذاكرة هذا الجهاز لا تكفي لهذا الملف. جرّب ملفًا أقصر، أو استخدم ReMuz لسطح المكتب على حاسوب.",
    e_failed: "توقّفت معالجة هذا الملف.", e_declined: "لم يبدأ. أضف الملف مجددًا متى كنت مستعدًا.",
    how: "كيف يعمل",
    s1: "اختر ملفًا", s1d: "MP4 وMOV وWebM وMP3 وM4A وWAV وغيرها. يمكنك إضافة عدة ملفات معًا.",
    s2: "الذكاء الاصطناعي يزيل الموسيقى", s2d: "يفصل الكلام عن الموسيقى على جهازك، فلا يُرفع أي شيء.",
    s3: "نزّل الملف", s3d: "قارِن بالأصل ثم احفظ. يبقى الفيديو كما هو ومتزامنًا مع الكلام.",
    faq: "أسئلة شائعة",
    faq1_q: "هل تُرفع ملفاتي إلى أي مكان؟",
    faq1_a: "لا. يعمل ReMuz بالكامل داخل متصفحك. يُعالَج الفيديو أو الصوت على جهازك ولا يُرسل إلى أي خادم. لا حسابات ولا تتبّع.",
    faq2_q: "كم يستهلك من البيانات؟",
    faq2_a: "في المرة الأولى فقط ينزّل ReMuz الذكاء الاصطناعي الخاص به: نحو 45 ميغابايت، ويستأذنك قبل البدء. ثم يُحفَظ على جهازك، فيبدأ بسرعة بعد ذلك ويعمل دون إنترنت ولا يستهلك بيانات إضافية. يمكنك حذفه من أسفل هذه الصفحة.",
    faq3_q: "كم يستغرق الأمر؟",
    faq3_a: "يعتمد على جهازك. مع بطاقة رسومات: بضع ثوانٍ لكل دقيقة من الصوت؛ وعلى المعالج فقط: من دقيقة إلى ثلاث دقائق تقريبًا لكل دقيقة. الهواتف أبطأ. للمحاضرات الطويلة، ReMuz لسطح المكتب على حاسوب أسرع.",
    faq4_q: "ماذا يحدث للأغاني والأناشيد؟",
    faq4_a: "يُعدّ الغناء صوتًا بشريًا، فيبقى الغناء وتُزال الآلات فقط. قد يبدو الكلام فوق موسيقى عالية جدًا ضعيفًا قليلًا في بعض المواضع.",
    footer: "ReMuz برنامج مجاني ومفتوح المصدر من {org}.",
    licences: "التراخيص", credits: "الذكاء الاصطناعي: Demucs من Meta", delete_model: "حذف الذكاء الاصطناعي المحفوظ من هذا الجهاز", delete_busy: "انتظر حتى ينتهي الملف الحالي أو ألغِه أولًا.",
    deleted: "تم الحذف. سيستأذنك ReMuz قبل تنزيله مجددًا.", nothing_saved: "لا يوجد شيء محفوظ على هذا الجهاز.",
    consent_title: "قبل الاستخدام الأول",
    consent_text: (n) => `يحتاج ReMuz إلى تنزيل الذكاء الاصطناعي الخاص به مرة واحدة: نحو ${n} ميغابايت. بعد ذلك يُحفَظ على هذا الجهاز، ويعمل دون إنترنت، ولا يستهلك بيانات إضافية.`,
    consent_wifi: "هل تستخدم بيانات الجوال؟ الأفضل استخدام Wi-Fi إن أمكن.",
    consent_yes: (n) => `تنزيل ${n} ميغابايت والبدء`, consent_no: "ليس الآن",
  },
};

const $ = (id) => document.getElementById(id);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
let lang = store.get("remuz_lang") || (navigator.language || "en").slice(0, 2);
if (!I18N[lang]) lang = "en";
const t = (k, ...a) => { const v = I18N[lang][k] ?? I18N.en[k] ?? k; return typeof v === "function" ? v(...a) : v; };

// ---------------------------------------------------------------- service worker
// Works offline and enables multi-threading (cross-origin isolation).
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  // When a new version of ReMuz installs, show it right away (unless a file is being processed)
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloading || running || jobs.length) return;
    reloading = true;
    sessionStorage.setItem("remuz_reloaded", "1");
    location.reload();
  });
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((reg) => {
    reg.update().catch(() => {});
    if (!window.crossOriginIsolated && !sessionStorage.getItem("remuz_reloaded")) {
      navigator.serviceWorker.ready.then(() => {
        // The security headers only apply to pages loaded through the service
        // worker, so reload once (only once per visit) to switch them on.
        sessionStorage.setItem("remuz_reloaded", "1");
        if (!running && jobs.length === 0) location.reload();
      });
    }
  }).catch(() => {});
}

const supported = typeof Worker !== "undefined" && typeof WebAssembly !== "undefined" &&
  typeof AudioData !== "undefined" && typeof AudioEncoder !== "undefined" && typeof DecompressionStream !== "undefined" &&
  typeof HTMLDialogElement !== "undefined";
if (!supported) $("unsupported").classList.remove("hidden");

// ---------------------------------------------------------------- the waveform (music bars, voice inside)
(function drawWave() {
  const svg = $("wave"), n = 60, w = 480 / n;
  let s = 7;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  let html = "";
  for (let i = 0; i < n; i++) {
    const x = i * w + w * 0.18, bw = w * 0.64;
    const music = 22 + rnd() * 70;
    const env = Math.sin((i / (n - 1)) * Math.PI);
    const voice = 6 + env * (14 + 26 * Math.abs(Math.sin(i * 0.55)));
    const d = (-rnd() * 1.5).toFixed(2), d2 = (-((i * 0.09) % 1.1)).toFixed(2);   // staggered motion
    html += `<rect class="m" style="--d:${d}s" x="${x.toFixed(1)}" y="${(48 - music / 2).toFixed(1)}" width="${bw.toFixed(1)}" height="${music.toFixed(1)}" rx="${(bw / 2).toFixed(1)}"/>`;
    html += `<rect class="v" style="--d2:${d2}s" x="${x.toFixed(1)}" y="${(48 - voice / 2).toFixed(1)}" width="${bw.toFixed(1)}" height="${voice.toFixed(1)}" rx="${(bw / 2).toFixed(1)}"/>`;
  }
  svg.innerHTML = html;
})();

// ---------------------------------------------------------------- worker + queue
const jobs = [];            // {id, file, name, status, stage, progress, eta, mb, error, url, outName, isVideo}
let running = null, worker = null, engine = null;
let pendingStatus = null;   // resolver for a worker 'status' request
let aiReady = false;        // the AI is downloaded (or the person agreed to download it)

function getWorker() {
  if (worker) return worker;
  worker = new Worker("js/worker.js", { type: "module" });
  lastHeard = Date.now();
  worker.onmessage = ({ data }) => {
    lastHeard = Date.now();
    if (data.type === "alive") return;
    if (data.type === "device") { engine = data.provider; aiReady = true; renderEngine(); return; }
    if (data.type === "status") { pendingStatus?.(data.missing); pendingStatus = null; return; }
    if (data.type === "deleted") { showDeleted(); return; }
    const job = jobs.find((j) => j.id === data.id);
    if (!job) return;
    if (data.type === "progress") {
      if (data.stage !== job.stage) job.since = Date.now();
      Object.assign(job, { stage: data.stage, progress: data.progress, eta: data.eta ?? null, mb: data.mb || null,
        part: data.part ?? job.part, parts: data.parts ?? job.parts });
    } else if (data.type === "done") {
      const blob = new Blob([data.buffer], { type: data.mime });
      const base = job.name.replace(/\.[^.]+$/, "");
      Object.assign(job, { status: "done", stage: "done", url: URL.createObjectURL(blob),
        outName: `${base} - voice only.${data.ext}`, isVideo: data.isVideo });
      announce(job);
      running = null; next();
    } else if (data.type === "error") {
      let code = data.code;
      if (code === "failed" && /memory|allocation|RangeError/i.test(data.detail || "")) code = "memory";
      Object.assign(job, code === "cancelled" ? { status: "cancelled", stage: "cancelled" }
        : { status: "error", stage: "error", error: code, detail: code === "failed" ? data.detail : "" });
      announce(job);
      running = null; next();
    }
    render();
  };
  worker.onerror = (e) => {
    // A crash must not leave a pending question unanswered (the queue would wait forever)
    if (pendingStatus) { pendingStatus(null); pendingStatus = null; }
    if (running) { Object.assign(running, { status: "error", stage: "error", error: "failed", detail: e.message || "" }); announce(running); }
    worker = null; running = null; render(); next();
  };
  return worker;
}

setInterval(() => { if (running) render(); }, 1000);   // keeps the timer moving

// If the worker goes silent for 3 minutes while working, the browser has most likely
// stopped it (usually because the device ran out of memory). Say so instead of waiting forever.
let lastHeard = 0;
setInterval(() => {
  if (!running || !worker || Date.now() - lastHeard < 180000) return;
  try { worker.terminate(); } catch { /* ignore */ }
  worker.onerror?.({ message: "" });
  if (jobs.some((j) => j.status === "error" && j.error === "failed" && !j.detail)) {
    for (const j of jobs) if (j.status === "error" && j.error === "failed" && !j.detail) j.error = "memory";
    render();
  }
}, 15000);

function askWorker(type) {
  return new Promise((resolve) => { pendingStatus = resolve; getWorker().postMessage({ type }); });
}

/** Asks once before the first, one-time AI download. */
async function ensureConsent() {
  if (aiReady) return true;
  const missing = await askWorker("status");
  if (missing === 0) { aiReady = true; return true; }
  const mb = Math.max(1, Math.round((missing ?? 45e6) / 1e6));
  $("consentText").textContent = t("consent_text", mb);
  $("consentYes").textContent = t("consent_yes", mb);
  const dlg = $("consent");
  const answer = await new Promise((resolve) => {
    $("consentYes").onclick = () => { dlg.close(); resolve(true); };
    $("consentNo").onclick = () => { dlg.close(); resolve(false); };
    dlg.oncancel = () => resolve(false);
    dlg.showModal();
  });
  if (answer) aiReady = true;
  return answer;
}

let starting = false;
async function next() {
  if (running || starting) return;
  const job = jobs.find((j) => j.status === "queued");
  if (!job) return;
  starting = true;
  const ok = await ensureConsent();
  starting = false;
  if (!ok) {
    for (const j of jobs) if (j.status === "queued") Object.assign(j, { status: "error", stage: "error", error: "declined", detail: "" });
    render();
    return;
  }
  running = job;
  Object.assign(job, { status: "running", stage: "reading", progress: 0, since: Date.now(), part: 0, parts: 0 });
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

/** Tells screen-reader users when a file finishes or stops. */
function announce(j) {
  const msg = j.status === "done" ? t("st_done") : j.status === "cancelled" ? t("st_cancelled") : `${t("st_error")}: ${t("e_" + j.error)}`;
  $("announce").textContent = `${j.name}: ${msg}`;
}

// ---------------------------------------------------------------- rendering
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const open = {};

function itemHTML(j) {
  const busy = j.status === "queued" || j.status === "running";
  const label = { queued: "st_waiting", done: "st_done", error: "st_error", cancelled: "st_cancelled" }[j.status];
  let body = "";
  if (busy) {
    let right = "";
    if (j.status === "running") {
      const secs = Math.max(0, Math.floor((Date.now() - (j.since || Date.now())) / 1000));
      const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
      if (j.stage === "model" && j.mb) right = `${j.mb[0]} / ${j.mb[1]} MB`;
      else if (j.stage === "removing") {
        // Always show something moving: the part being worked on and the time so far
        const parts = j.parts ? `${Math.min((j.part || 0) + 1, j.parts)} / ${j.parts} · ` : "";
        right = j.eta != null ? `${parts}${t("min_left", Math.round(j.eta / 60))}` : `${parts}${clock}`;
      } else right = j.progress + "%";
    }
    body = `<div class="bar"><div style="width:${j.status === "running" ? j.progress : 0}%"></div></div>
      ${j.status === "running" ? `<div class="meta"><span>${t("st_" + j.stage)}</span><span>${right}</span></div>` : ""}`;
  }
  if (j.status === "error") {
    const canRetry = !["no_audio", "unreadable", "unsupported"].includes(j.error);
    body = `<div class="err">${t("e_" + j.error)}${j.detail ? `<br><small>${esc(j.detail)}</small>` : ""}</div>
      ${canRetry ? `<div class="actions"><button class="btn" data-retry="${j.id}">${t("retry")}</button></div>` : ""}`;
  }
  if (j.status === "done") {
    body = `<div class="actions">
        <a class="btn primary" href="${j.url}" download="${esc(j.outName)}">${t("download")}</a>
        <button class="btn" data-toggle="${j.id}" aria-expanded="${!!open[j.id]}">${t("compare")}</button>
      </div>
      <div class="${open[j.id] ? "" : "hidden"}" id="cmp-${j.id}"></div>`;
  }
  return `<div class="item" data-id="${j.id}">
    <div class="row"><span class="fname" title="${esc(j.name)}">${esc(j.name)}</span>
      ${label ? `<span class="state ${j.status}">${t(label)}</span>` : ""}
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
    const el = list.querySelector(`.item[data-id="${j.id}"]`);
    const tick = j.status === "running" && j.stage === "removing" && j.eta == null ? Math.floor(Date.now() / 1000) : 0;
    const sig = `${j.status}|${j.stage}|${j.progress}|${j.eta}|${j.mb}|${j.part}|${lang}|${tick}`;
    if (el && el.dataset.sig === sig) continue;
    const tmp = document.createElement("div");
    tmp.innerHTML = itemHTML(j);
    const fresh = tmp.firstElementChild;
    fresh.dataset.sig = sig;
    if (el) el.replaceWith(fresh); else list.appendChild(fresh);
    if (j.status === "done" && open[j.id]) fresh.querySelector(`#cmp-${j.id}`).innerHTML = compareHTML(j);
  }
  list.querySelectorAll(".item").forEach((el) => { if (!jobs.some((j) => j.id === el.dataset.id)) el.remove(); });
  $("listHead").classList.toggle("hidden", jobs.length === 0);
}

function renderEngine() {
  const el = $("engineInfo");
  if (!engine) { el.classList.add("hidden"); return; }
  el.textContent = t(engine === "webgpu" ? "engine_gpu" : "engine_cpu");
  el.classList.remove("hidden");
}

function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  document.querySelectorAll("[data-t]").forEach((el) => (el.textContent = t(el.dataset.t)));
  // Footer credit: "{org}" becomes a link to Arabex Tech Solutions
  const foot = document.querySelector('[data-t="footer"]');
  const [before, after = ""] = t("footer").split("{org}");
  const org = document.createElement("a");
  org.href = "https://arabexinternational.com/techsolutions/";
  org.rel = "noopener";
  org.textContent = "Arabex Tech Solutions";
  foot.replaceChildren(before, org, after);
  document.querySelectorAll(".langs button").forEach((b) => b.classList.toggle("on", b.dataset.lang === lang));
  document.querySelectorAll(".langs button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
  renderEngine(); render();
}

function showDeleted() {
  aiReady = false; engine = null; renderEngine();
  const el = $("deleted"); el.textContent = t("deleted"); el.classList.remove("hidden");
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
    tg.setAttribute("aria-expanded", String(open[id]));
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
$("deleteModel").onclick = () => {
  const note = $("deleted");
  if (running) { note.textContent = t("delete_busy"); note.classList.remove("hidden"); return; }
  getWorker().postMessage({ type: "delete" });
};
window.addEventListener("beforeunload", (e) => { if (running) { e.preventDefault(); e.returnValue = ""; } });

applyLang();
