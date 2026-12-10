/* =========================================
   मानस मनुज - मुख्य कार्यप्रणाली (main.js)
   ========================================= */

// Google Analytics (GA4) ट्रैकिंग - पूरी वेबसाइट के सभी पेजों के लिए
(function initGoogleAnalytics() {
  const GA_ID = "G-LQLTQRS0X0";
  if (window.__gaInitialized) return;
  window.__gaInitialized = true;

  const gaScript = document.createElement("script");
  gaScript.async = true;
  gaScript.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(gaScript);

  window.dataLayer = window.dataLayer || [];

  function gtag() {
    window.dataLayer.push(arguments);
  }
  window.gtag = gtag;
  gtag("js", new Date());
  gtag("config", GA_ID);
})();

// वास्तविक WhatsApp नंबर (91 के साथ, बिना + या स्पेस के) और आधिकारिक कस्टम ईमेल:
const AUTHOR_WHATSAPP = "919646838289";
const EMAILS = {
  booking: "booking@manasmanuj.in",
  contact: "contact@manasmanuj.in",
  guidance: "guidance@manasmanuj.in"
};

// कवर फ़ोटो व मीडिया पाथ को रूट व सब-फ़ोल्डर दोनों के लिए सुरक्षित बनाना
function normalizeSiteMediaPath(rawPath, prefix = "") {
  const p = String(rawPath || "").trim();
  if (!p) return "";
  if (/^(https?:\/\/|data:|\/)/i.test(p)) return p;
  const clean = p.replace(/^\.\//, "");
  return prefix ? `${prefix}${clean}` : clean;
}

// मोबाइल मेनू खोलने और बंद करने का कोड
function toggleMenu() {
  const navList = document.getElementById("navList");
  if (navList) {
    navList.classList.toggle("show");
  }
}

// विषय के अनुसार सही कस्टम ईमेल चुनने का हेल्पर
function getTargetEmail(topic) {
  const text = (topic || "").toLowerCase();
  if (
    text.includes("परामर्श") ||
    text.includes("मार्गदर्शन") ||
    text.includes("consultation") ||
    text.includes("guidance")
  ) {
    return EMAILS.guidance;
  }
  if (
    text.includes("पुस्तक") ||
    text.includes("ऑर्डर") ||
    text.includes("book") ||
    text.includes("order") ||
    text.includes("booking")
  ) {
    return EMAILS.booking;
  }
  return EMAILS.contact;
}

// FormSubmit के ज़रिए बैकग्राउंड में सीधे Zoho इनबॉक्स पर ईमेल भेजने का हेल्पर
function sendViaFormSubmit(targetEmail, payload) {
  return fetch(`https://formsubmit.co/ajax/${targetEmail}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json"
    },
    keepalive: true,
    body: JSON.stringify({
      ...payload,
      _template: "table",
      _captcha: "false"
    })
  });
}

// डायरेक्ट पुस्तक ऑर्डर (WhatsApp + बैकग्राउंड में booking@manasmanuj.in पर ऑटो-ईमेल)
function sendDirectBookOrder(mode = "whatsapp") {
  const nameEl = document.getElementById("buyerName");
  const phoneEl = document.getElementById("buyerPhone");
  const addressEl = document.getElementById("buyerAddress");
  const qtyEl = document.getElementById("bookQty");
  const bookEl = document.getElementById("bookSelect");

  const name = nameEl.value.trim();
  const phone = phoneEl.value.trim();
  const address = addressEl.value.trim();
  const qty = qtyEl ? qtyEl.value : "1";
  const selectedBook =
    bookEl && bookEl.value
      ? bookEl.value
      : "शिवशक्ति त्रिदेव गाथा (डायरेक्ट सेल - 10% छूट / ₹720)";
  const currentLang = localStorage.getItem("siteLang") || "hi";

  if (!name || !phone || !address) {
    alert(
      currentLang === "en"
        ? "Please enter your full name, mobile number, and complete postal address."
        : "कृपया अपना नाम, मोबाइल नंबर और पूरा पता अवश्य लिखें।"
    );
    return;
  }

  const emailPayload = {
    _subject: `नया पुस्तक ऑर्डर: ${selectedBook} (${name})`,
    "माध्यम (Mode)": mode === "email" ? "Direct Email Order" : "WhatsApp Order (Auto-Copy)",
    "पुस्तक (Book)": selectedBook,
    "नाम (Name)": name,
    "मोबाइल नंबर (Phone)": phone,
    "प्रतियाँ (Quantity)": qty,
    "पूरा पता (Address)": address
  };

  if (mode === "email") {
    sendViaFormSubmit(EMAILS.booking, emailPayload)
      .then((res) => {
        if (!res.ok) throw new Error("Network error");
        alert(
          currentLang === "en"
            ? "Thank you! Your book order has been sent directly to booking@manasmanuj.in."
            : "धन्यवाद! आपका पुस्तक ऑर्डर सफलतापूर्वक booking@manasmanuj.in पर भेज दिया गया है।"
        );
        nameEl.value = "";
        phoneEl.value = "";
        addressEl.value = "";
      })
      .catch(() => {
        alert(
          currentLang === "en"
            ? "Could not send email right now. Please try again or use WhatsApp."
            : "अभी ईमेल भेजने में तकनीकी दिक्कत आई। कृपया दोबारा प्रयास करें या WhatsApp चुनें।"
        );
      });
    return;
  }

  sendViaFormSubmit(EMAILS.booking, emailPayload).catch(() => {});

  const orderText =
    `नमस्ते मानस मनुज जी,\n` +
    `मैं आपकी पुस्तक की ऑटोग्राफ कॉपी मँगवाना चाहता/चाहती हूँ:\n\n` +
    `पुस्तक: ${selectedBook}\n` +
    `नाम: ${name}\n` +
    `मोबाइल: ${phone}\n` +
    `प्रतियों की संख्या: ${qty}\n` +
    `पूरा पता: ${address}`;

  const url = `https://wa.me/${AUTHOR_WHATSAPP}?text=${encodeURIComponent(orderText)}`;
  window.open(url, "_blank");
}

// सामान्य संपर्क फॉर्म (WhatsApp + बैकग्राउंड ईमेल रिकॉर्ड, या सीधा Email सबमिट)
function sendContactMessage(mode) {
  const nameEl = document.getElementById("visitorName");
  const topicEl = document.getElementById("visitorTopic");
  const messageEl = document.getElementById("visitorMessage");

  const name = nameEl.value.trim();
  const topic = topicEl.value;
  const message = messageEl.value.trim();
  const currentLang = localStorage.getItem("siteLang") || "hi";

  if (!name || !message) {
    alert(
      currentLang === "en"
        ? "Please enter your name and message."
        : "कृपया अपना नाम और संदेश अवश्य लिखें।"
    );
    return;
  }

  const targetEmail = getTargetEmail(topic);
  const emailPayload = {
    _subject: `वेबसाइट संदेश: ${topic} - ${name}`,
    "माध्यम (Mode)": mode === "whatsapp" ? "WhatsApp (Auto-Copy)" : "Website Contact Form",
    "नाम (Name)": name,
    "विषय (Topic)": topic,
    "संदेश (Message)": message
  };

  if (mode === "whatsapp") {
    sendViaFormSubmit(targetEmail, emailPayload).catch(() => {});

    const fullText =
      `नमस्ते मानस मनुज जी,\n` +
      `नाम: ${name}\n` +
      `विषय: ${topic}\n` +
      `संदेश: ${message}`;

    window.open(
      `https://wa.me/${AUTHOR_WHATSAPP}?text=${encodeURIComponent(fullText)}`,
      "_blank"
    );
  } else {
    sendViaFormSubmit(targetEmail, emailPayload)
      .then((res) => {
        if (!res.ok) throw new Error("Network error");
        alert(
          currentLang === "en"
            ? "Thank you! Your message has been sent successfully."
            : "धन्यवाद! आपका संदेश सफलतापूर्वक भेज दिया गया है।"
        );
        nameEl.value = "";
        messageEl.value = "";
      })
      .catch(() => {
        alert(
          currentLang === "en"
            ? "Could not send message right now. Please try again or use WhatsApp."
            : "अभी संदेश भेजने में दिक्कत आई। कृपया दोबारा प्रयास करें या WhatsApp चुनें।"
        );
      });
  }
}

// ब्राउज़र / Google Translate सक्रिय होने की पहचान (ब्रैकेट शब्द ऑटो-हाइड करने के लिए)
function syncBrowserTranslationState() {
  const htmlEl = document.documentElement;
  const isBrowserTranslated =
    htmlEl.classList.contains("translated-ltr") ||
    htmlEl.classList.contains("translated-rtl");

  htmlEl.classList.toggle("page-auto-translated", isBrowserTranslated);
}

// भाषा बदलने का कोड (Hindi / English)
function setLanguage(lang) {
  const safeLang = lang === "en" ? "en" : "hi";

  document.querySelectorAll("[data-hi]").forEach((el) => {
    const text = el.getAttribute(`data-${safeLang}`);
    if (text !== null) {
      el.innerHTML = text;
    }
  });

  document.querySelectorAll("[data-placeholder-hi]").forEach((el) => {
    const ph = el.getAttribute(`data-placeholder-${safeLang}`);
    if (ph !== null) {
      el.setAttribute("placeholder", ph);
    }
  });

  const btnHi = document.getElementById("btn-hi");
  const btnEn = document.getElementById("btn-en");
  if (btnHi) btnHi.classList.toggle("active", safeLang === "hi");
  if (btnEn) btnEn.classList.toggle("active", safeLang === "en");

  const htmlEl = document.documentElement;
  htmlEl.setAttribute("data-site-lang", safeLang);
  if (!htmlEl.classList.contains("translated-ltr") && !htmlEl.classList.contains("translated-rtl")) {
    htmlEl.lang = safeLang;
  }

  localStorage.setItem("siteLang", safeLang);
  syncBrowserTranslationState();
}

// डायनामिक कार्ड्स लोड होने के बाद सहेजी गई भाषा लागू करने का हेल्पर
function applySavedLanguage() {
  const savedLang = localStorage.getItem("siteLang") || "hi";
  setLanguage(savedLang);
}

// पेज लोड होने पर सहेजी गई भाषा, ट्रांसलेशन ऑब्ज़र्वर और मोबाइल मेनू सेट करना
window.addEventListener("DOMContentLoaded", () => {
  const savedLang = localStorage.getItem("siteLang") || "hi";
  if (savedLang !== "hi") {
    setLanguage(savedLang);
  } else {
    document.documentElement.setAttribute("data-site-lang", "hi");
    syncBrowserTranslationState();
  }

  const htmlObserver = new MutationObserver(() => {
    syncBrowserTranslationState();
  });
  htmlObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"]
  });

  const navLinks = document.querySelectorAll("#navList a");
  const navList = document.getElementById("navList");
  if (navList) {
    navLinks.forEach((link) => {
      link.addEventListener("click", () => {
        navList.classList.remove("show");
      });
    });
  }
});

/* =========================================================
   दो-पंक्ति लेख शीर्षक ऑटो-स्प्लिट एवं
   ऑटो हिंदी → अंग्रेज़ी अनुवाद (लेख पेज, होम पेज एवं लेख सूची)
   ========================================================= */
(function () {
  var CATEGORY_EN_MAP = {
    "सनातन दर्शन": "Sanatan Philosophy",
    "भारतीय ज्ञान परंपरा": "Indian Knowledge Systems",
    "साहित्यिक चिंतन": "Literary Reflections",
    "समकालीन चिंतन": "Contemporary Thought",
    "विविध": "Miscellaneous"
  };

  var runId = 0;
  var dynamicWatchTimer = null;

  function hasDevanagari(str) {
    return /[\u0900-\u097F]/.test(String(str || ""));
  }

  /* अंग्रेज़ी मुख्य हेडिंग के लिए स्मार्ट Title Case (जैसे: Glory of Navadurga) */
  function toSmartTitleCase(str) {
    var minor = {
      a: 1, an: 1, the: 1, and: 1, or: 1, but: 1, nor: 1,
      of: 1, in: 1, on: 1, at: 1, to: 1, for: 1, from: 1,
      by: 1, with: 1, as: 1, into: 1, through: 1, over: 1, per: 1
    };
    var words = String(str || "").trim().split(/\s+/);
    return words.map(function (word, idx) {
      if (!word) return word;
      var lower = word.toLowerCase();
      var isEdge = idx === 0 || idx === words.length - 1;
      var prevEndsPunct = idx > 0 && /[:\-–—?!.]$/.test(words[idx - 1]);
      if (!isEdge && !prevEndsPunct && minor[lower]) {
        return lower;
      }
      return word.replace(/^([^A-Za-z]*)([A-Za-z])/, function (_, pre, ch) {
        return pre + ch.toUpperCase();
      });
    }).join(" ");
  }

  /* उप-शीर्षक और उप-हेडिंग का पहला अक्षर हमेशा बड़ा रखना */
  function ensureFirstCapital(str) {
    return String(str || "").replace(/^([^A-Za-z]*)([A-Za-z])/, function (_, pre, ch) {
      return pre + ch.toUpperCase();
    });
  }

  /* कोलन (:) वाले लेख शीर्षकों को मुख्य हेडिंग + उप-शीर्षक में बाँटना */
  function splitTitleNode(el) {
    if (!el || el.querySelector(".title-main") || el.dataset.mmTitleChecked === "1") return;
    if (el.hasAttribute("data-hi") || el.hasAttribute("data-en")) return;
    if (el.closest(".article-book-cta, .about-bio, .quick-profile, .article-body, header, footer")) return;

    var target = el;
    if (el.children.length === 1 && el.firstElementChild.tagName === "A") {
      target = el.firstElementChild;
    } else if (el.children.length > 0) {
      return;
    }

    var raw = (target.textContent || "").trim();
    if (!raw) return;
    el.dataset.mmTitleChecked = "1";

    var match = raw.match(/^([^:：]+)[:：]\s*(.+)$/);
    if (!match) return;
    var mainPart = match[1].trim();
    var subPart = match[2].trim();
    if (!mainPart || !subPart) return;

    target.textContent = "";
    var mainSpan = document.createElement("span");
    mainSpan.className = "title-main";
    mainSpan.textContent = mainPart;

    var subSpan = document.createElement("span");
    subSpan.className = "title-sub";
    subSpan.textContent = subPart;

    target.appendChild(mainSpan);
    target.appendChild(subSpan);
  }

  function formatSplitArticleTitles() {
    var directNodes = document.querySelectorAll(
      ".article-detail-title, .series-nav-title, .home-article-card h2, .home-article-card h3, .article-card h2, .article-card h3"
    );
    for (var i = 0; i < directNodes.length; i++) {
      splitTitleNode(directNodes[i]);
    }

    var isArticlesDir = window.location.pathname.indexOf("/articles") !== -1;
    var cardHeadings = document.querySelectorAll(".card h2, .card h3");
    for (var j = 0; j < cardHeadings.length; j++) {
      var h = cardHeadings[j];
      var card = h.closest(".card");
      if (!card) continue;
      if (isArticlesDir || card.querySelector('.home-article-read-link, a[href*="articles/"]')) {
        splitTitleNode(h);
      }
    }
  }

  window.formatSplitArticleTitles = formatSplitArticleTitles;

  function injectTranslateStyles() {
    if (document.getElementById("mmAutoTranslateStyles")) return;
    var st = document.createElement("style");
    st.id = "mmAutoTranslateStyles";
    st.textContent =
      '[data-site-lang="en"] .en-bracket-term { display: none !important; }' +
      '#mmTranslateToast { position: fixed; bottom: 18px; left: 50%; transform: translateX(-50%); z-index: 99999; background: #430C10; color: #F6E6BC; border: 1.5px solid #C9A24B; padding: 8px 16px; border-radius: 999px; font-size: 0.84rem; font-weight: 600; box-shadow: 0 8px 24px rgba(0,0,0,0.28); opacity: 0; pointer-events: none; transition: opacity 0.2s ease; white-space: nowrap; }' +
      '#mmTranslateToast.show { opacity: 1; }';
    document.head.appendChild(st);
  }

  function setTranslateToast(text) {
    injectTranslateStyles();
    var el = document.getElementById("mmTranslateToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "mmTranslateToast";
      document.body.appendChild(el);
    }
    if (text) {
      el.textContent = text;
      el.classList.add("show");
    } else {
      el.classList.remove("show");
    }
  }

  function quickDictionaryTranslate(raw) {
    var t = String(raw || "").trim();
    if (CATEGORY_EN_MAP[t]) return CATEGORY_EN_MAP[t];
    var partM = t.match(/^भाग\s*(\d+)/);
    if (partM) return "Part " + partM[1];
    return null;
  }

  function splitTextChunks(text, maxLen) {
    var clean = String(text || "").replace(/\s+/g, " ").trim();
    if (!clean) return [];
    if (clean.length <= maxLen) return [clean];
    var sentences = clean.match(/[^।.!?]+[।.!?]*/g) || [clean];
    var chunks = [];
    var buf = "";
    for (var i = 0; i < sentences.length; i++) {
      var s = sentences[i].trim();
      if (!s) continue;
      if ((buf ? buf + " " + s : s).length <= maxLen) {
        buf = buf ? buf + " " + s : s;
      } else {
        if (buf) chunks.push(buf);
        if (s.length <= maxLen) {
          buf = s;
        } else {
          var words = s.split(/\s+/);
          buf = "";
          for (var w = 0; w < words.length; w++) {
            if ((buf ? buf + " " + words[w] : words[w]).length <= maxLen) {
              buf = buf ? buf + " " + words[w] : words[w];
            } else {
              if (buf) chunks.push(buf);
              buf = words[w];
            }
          }
        }
      }
    }
    if (buf) chunks.push(buf);
    return chunks;
  }

  async function translateChunkHiToEn(chunk) {
    var dictHit = quickDictionaryTranslate(chunk);
    if (dictHit) return dictHit;

    var cacheKey = "mm_en_v1_" + chunk;
    try {
      var saved = sessionStorage.getItem(cacheKey);
      if (saved) return saved;
    } catch (e) {}

    var translated = "";
    try {
      var gUrl = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=hi&tl=en&dt=t&q=" + encodeURIComponent(chunk);
      var gRes = await fetch(gUrl);
      if (gRes.ok) {
        var gData = await gRes.json();
        if (Array.isArray(gData) && Array.isArray(gData[0])) {
          translated = gData[0].map(function (seg) {
            return seg && seg[0] ? seg[0] : "";
          }).join("").trim();
        }
      }
    } catch (e1) {}

    if (!translated) {
      try {
        var mUrl = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(chunk) + "&langpair=hi|en";
        var mRes = await fetch(mUrl);
        if (mRes.ok) {
          var mData = await mRes.json();
          if (mData && mData.responseData && mData.responseData.translatedText) {
            translated = String(mData.responseData.translatedText).trim();
          }
        }
      } catch (e2) {}
    }

    if (translated) {
      try { sessionStorage.setItem(cacheKey, translated); } catch (e3) {}
      return translated;
    }
    return chunk;
  }

  async function translateLongHiToEn(text) {
    var dictHit = quickDictionaryTranslate(text);
    if (dictHit) return dictHit;
    var chunks = splitTextChunks(text, 320);
    if (!chunks.length) return text;
    var out = [];
    for (var i = 0; i < chunks.length; i++) {
      out.push(await translateChunkHiToEn(chunks[i]));
    }
    return out.join(" ");
  }

  function getCleanHindiText(el) {
    var clone = el.cloneNode(true);
    var skip = clone.querySelectorAll(".en-bracket-term, .notranslate, [translate='no']");
    for (var i = 0; i < skip.length; i++) skip[i].remove();
    return (clone.textContent || "").replace(/\s+/g, " ").trim();
  }

  function isSkippedNode(el) {
    if (!el || el.nodeType !== 1) return true;
    if (el.hasAttribute("data-en") || el.hasAttribute("data-hi")) return true;
    if (el.closest(".notranslate, [translate='no'], [data-en], [data-hi], header, footer, header nav, form, script, style, .article-verse-box, .article-poetry-body, .article-share-bar, .article-book-cta")) {
      return true;
    }
    return false;
  }

  function collectTranslatableTargets() {
    formatSplitArticleTitles();
    var list = [];
    var seen = new Set();
    var selector = [
      ".title-main",
      ".title-sub",
      ".article-detail-title",
      ".article-detail-card .book-badge",
      ".article-body h2",
      ".article-body h3",
      ".article-body h4",
      ".article-body p",
      ".article-body li",
      ".article-body figcaption",
      ".article-highlight-title",
      ".series-nav-title",
      "section .book-badge",
      "section h2",
      "section h3",
      "section p",
      "main .book-badge",
      "main h2",
      "main h3",
      "main p"
    ].join(", ");

    var nodes = document.querySelectorAll(selector);
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (seen.has(el) || isSkippedNode(el)) continue;
      if (el.dataset.mmTranslated === "en") continue;
      if (el.querySelector("[data-en], [data-hi], .title-main, .title-sub")) continue;
      var txt = getCleanHindiText(el);
      if (!txt || !hasDevanagari(txt)) continue;
      seen.add(el);
      list.push(el);
    }
    return list;
  }

  async function translateMetaTextNodes(myRunId) {
    var metas = document.querySelectorAll(".article-author-meta");
    for (var i = 0; i < metas.length; i++) {
      var meta = metas[i];
      var children = meta.childNodes;
      for (var c = 0; c < children.length; c++) {
        var n = children[c];
        if (n.nodeType !== 3 || !hasDevanagari(n.nodeValue)) continue;
        if (!n._mmOrigText) n._mmOrigText = n.nodeValue;
        var trimmed = n._mmOrigText.trim();
        var tr = await translateLongHiToEn(trimmed);
        if (myRunId !== runId) return;
        n.nodeValue = n._mmOrigText.replace(trimmed, tr);
      }
    }
  }

  async function translateSingleElement(el, myRunId) {
    if (myRunId !== runId) return;
    if (!el.dataset.mmOrigHtml) {
      el.dataset.mmOrigHtml = el.innerHTML;
    }

    /* लिंक वाले पैराग्राफ़ में लिंक सुरक्षित रखते हुए अनुवाद करें */
    if (el.querySelector("a")) {
      var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false);
      var textNodes = [];
      var tn;
      while ((tn = walker.nextNode())) {
        if (tn.parentElement && tn.parentElement.closest(".notranslate, [translate='no'], .en-bracket-term")) continue;
        if (hasDevanagari(tn.nodeValue)) textNodes.push(tn);
      }
      for (var t = 0; t < textNodes.length; t++) {
        var rawPart = textNodes[t].nodeValue.trim();
        if (!rawPart) continue;
        var trPart = await translateLongHiToEn(rawPart);
        if (myRunId !== runId) return;
        if (el.tagName === "H2" || el.tagName === "H3") {
          trPart = toSmartTitleCase(trPart);
        }
        textNodes[t].nodeValue = textNodes[t].nodeValue.replace(rawPart, trPart);
      }
      el.dataset.mmTranslated = "en";
      return;
    }

    /* बुलेट सूची (<li>) में शुरुआती बोल्ड शीर्षक सुरक्षित रखें */
    if (
      el.tagName === "LI" &&
      el.firstElementChild &&
      el.firstElementChild.tagName === "STRONG" &&
      el.querySelectorAll("strong").length === 1
    ) {
      var leadTxt = getCleanHindiText(el.firstElementChild);
      var cloneLi = el.cloneNode(true);
      if (cloneLi.firstElementChild) cloneLi.firstElementChild.remove();
      var restTxt = getCleanHindiText(cloneLi);
      var trLead = leadTxt ? ensureFirstCapital(await translateLongHiToEn(leadTxt)) : "";
      var trRest = restTxt ? await translateLongHiToEn(restTxt) : "";
      if (myRunId !== runId) return;
      el.innerHTML = "";
      if (trLead) {
        var stEl = document.createElement("strong");
        stEl.textContent = trLead;
        el.appendChild(stEl);
        if (trRest) el.appendChild(document.createTextNode(" " + trRest));
      } else {
        el.textContent = trRest;
      }
      el.dataset.mmTranslated = "en";
      return;
    }

    var cleanHi = getCleanHindiText(el);
    if (!cleanHi) return;
    var enText = await translateLongHiToEn(cleanHi);
    if (myRunId !== runId) return;

    /* मुख्य शीर्षक को स्मार्ट Title Case और उप-शीर्षक का पहला अक्षर बड़ा रखें */
    if (
      el.classList.contains("title-main") ||
      el.classList.contains("article-detail-title") ||
      el.classList.contains("series-nav-title")
    ) {
      enText = toSmartTitleCase(enText);
    } else if (
      el.classList.contains("title-sub") ||
      el.classList.contains("article-highlight-title") ||
      /^H[1-4]$/.test(el.tagName)
    ) {
      enText = ensureFirstCapital(enText);
    }

    el.textContent = enText;
    el.dataset.mmTranslated = "en";
  }

  async function translatePageToEnglish() {
    var myRunId = ++runId;
    document.documentElement.setAttribute("data-site-lang", "en");

    var targets = collectTranslatableTargets();
    var hasMetaHi = false;
    var metas = document.querySelectorAll(".article-author-meta");
    for (var m = 0; m < metas.length; m++) {
      if (hasDevanagari(metas[m].textContent)) hasMetaHi = true;
    }

    if (!targets.length && !hasMetaHi) return;

    setTranslateToast("Translating to English...");
    await translateMetaTextNodes(myRunId);

    var idx = 0;
    var concurrency = 4;
    async function worker() {
      while (idx < targets.length && myRunId === runId) {
        var current = targets[idx++];
        await translateSingleElement(current, myRunId);
      }
    }

    var pool = [];
    for (var p = 0; p < Math.min(concurrency, targets.length); p++) {
      pool.push(worker());
    }
    await Promise.all(pool);

    if (myRunId === runId) {
      setTranslateToast("");
    }
  }

  function restorePageToHindi() {
    runId++;
    setTranslateToast("");
    document.documentElement.setAttribute("data-site-lang", "hi");

    var translatedEls = document.querySelectorAll('[data-mm-translated="en"]');
    for (var i = 0; i < translatedEls.length; i++) {
      var el = translatedEls[i];
      if (el.dataset.mmOrigHtml !== undefined) {
        el.innerHTML = el.dataset.mmOrigHtml;
      }
      delete el.dataset.mmTranslated;
    }

    var metas = document.querySelectorAll(".article-author-meta");
    for (var m = 0; m < metas.length; m++) {
      var children = metas[m].childNodes;
      for (var c = 0; c < children.length; c++) {
        if (children[c].nodeType === 3 && children[c]._mmOrigText) {
          children[c].nodeValue = children[c]._mmOrigText;
        }
      }
    }
  }

  function detectActiveLang() {
    var attr = document.documentElement.getAttribute("data-site-lang");
    if (attr === "en" || attr === "hi") return attr;
    var btnEn = document.getElementById("btn-en");
    if (btnEn && btnEn.classList.contains("active")) return "en";
    try {
      var ls = localStorage.getItem("siteLang") || localStorage.getItem("lang") || localStorage.getItem("language");
      if (ls === "en") return "en";
    } catch (e) {}
    return "hi";
  }

  function syncDynamicTranslation(lang) {
    if (lang === "en") translatePageToEnglish();
    else restorePageToHindi();
  }

  function hookSetLanguage() {
    if (typeof window.setLanguage === "function" && !window.setLanguage._mmWrapped) {
      var origSetLanguage = window.setLanguage;
      var wrapped = function (lang) {
        var ret = origSetLanguage.apply(this, arguments);
        syncDynamicTranslation(lang);
        return ret;
      };
      wrapped._mmWrapped = true;
      window.setLanguage = wrapped;
    }
  }

  hookSetLanguage();

  window.addEventListener("DOMContentLoaded", function () {
    hookSetLanguage();
    formatSplitArticleTitles();
    setTimeout(formatSplitArticleTitles, 300);

    var btnEn = document.getElementById("btn-en");
    var btnHi = document.getElementById("btn-hi");
    if (btnEn) btnEn.addEventListener("click", function () { setTimeout(function () { syncDynamicTranslation("en"); }, 60); });
    if (btnHi) btnHi.addEventListener("click", function () { setTimeout(function () { syncDynamicTranslation("hi"); }, 60); });

    if (detectActiveLang() === "en") {
      setTimeout(translatePageToEnglish, 150);
    }

    /* होम पेज और /articles/ पर JSON से लोड होने वाले कार्ड्स का शीर्षक स्प्लिट व अनुवाद */
    var mo = new MutationObserver(function () {
      formatSplitArticleTitles();
      if (detectActiveLang() !== "en") return;
      if (dynamicWatchTimer) clearTimeout(dynamicWatchTimer);
      dynamicWatchTimer = setTimeout(function () {
        if (detectActiveLang() === "en" && collectTranslatableTargets().length > 0) {
          translatePageToEnglish();
        }
      }, 280);
    });
    if (document.body) mo.observe(document.body, { childList: true, subtree: true });
  });
})();
