const fs = require("fs");
const path = require("path");

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|avif)$/i;
const SKIP_IMAGE_DIRS = new Set(["og", ".git", "temp", "thumbnails"]);
const SKIP_IMAGE_NAMES = new Set(["logo.png", "favicon.png", "favicon.ico", "apple-touch-icon.png"]);

const CUSTOM_CAT_MAP = {
  "पुस्तकें एवं लेखक": { key: "books", hi: "पुस्तकें एवं लेखक", en: "Books & Author" },
  "साहित्यिक चित्र": { key: "articles", hi: "साहित्यिक चित्र", en: "Literary Art" },
  "पुस्तक विमोचन": { key: "books", hi: "पुस्तक विमोचन", en: "Book Launch" },
  "साहित्यिक आयोजन": { key: "other", hi: "साहित्यिक आयोजन", en: "Literary Event" },
  "पाठक मिलन": { key: "other", hi: "पाठक मिलन", en: "Reader Meet" },
  "रचना-यात्रा": { key: "other", hi: "रचना-यात्रा", en: "Creative Journey" },
  "विशेष संग्रह": { key: "other", hi: "विशेष संग्रह", en: "Featured Collection" },
  "विविध": { key: "other", hi: "विविध", en: "Miscellaneous" }
};

function escHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escXml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toWebImagePath(rawPath) {
  const p = String(rawPath || "").trim();
  if (!p) return "";
  if (/^https?:\/\//i.test(p)) return p;
  return `/${p.replace(/^(\.\.\/|\.\/|\/)+/, "")}`;
}

function toEncodedAbsUrl(siteUrl, webPath) {
  const p = String(webPath || "").trim();
  if (!p) return `${siteUrl}/gallery/`;
  if (/^https?:\/\//i.test(p)) return encodeURI(p);
  const encodedRel = p
    .replace(/^\/+/, "")
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  return `${siteUrl}/${encodedRel}`;
}

function getImageMimeType(src) {
  const lower = String(src || "").toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".avif")) return "image/avif";
  return "image/jpeg";
}

function imageExistsOnDisk(rootDir, webPath) {
  if (!webPath) return false;
  if (/^https?:\/\//i.test(webPath)) return true;
  const rel = webPath.replace(/^\/+/, "");
  return fs.existsSync(path.join(rootDir, rel));
}

function filenameToTitle(fileName) {
  const base = path.basename(fileName, path.extname(fileName));
  return base
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function readReviewsSafe(rootDir) {
  const filePath = path.join(rootDir, "data", "reviews.json");
  if (!fs.existsSync(filePath)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return Array.isArray(raw && raw.items) ? raw.items : [];
  } catch (e) {
    return [];
  }
}

function readGallerySettingsSafe(rootDir) {
  const filePath = path.join(rootDir, "data", "gallery-settings.json");
  const fallback = { custom_items: [], hidden: [], overrides: [] };
  if (!fs.existsSync(filePath)) return fallback;
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
    if (!raw || typeof raw !== "object") return fallback;
    return {
      custom_items: Array.isArray(raw.custom_items) ? raw.custom_items : [],
      hidden: Array.isArray(raw.hidden) ? raw.hidden : [],
      overrides: Array.isArray(raw.overrides) ? raw.overrides : []
    };
  } catch (e) {
    return fallback;
  }
}

function getReviewPhotoPathSet(rootDir) {
  const set = new Set();
  const reviews = readReviewsSafe(rootDir);
  for (const rev of reviews) {
    if (!rev || !rev.photo) continue;
    const webPath = toWebImagePath(rev.photo);
    if (webPath) set.add(webPath.toLowerCase());
  }
  return set;
}

function collectDiskImages(dir, rootDir, out = [], skipPaths = new Set()) {
  if (!fs.existsSync(dir)) return out;
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_IMAGE_DIRS.has(entry.name.toLowerCase())) {
        collectDiskImages(fullPath, rootDir, out, skipPaths);
      }
    } else if (entry.isFile() && IMAGE_EXT_RE.test(entry.name)) {
      const lower = entry.name.toLowerCase();
      if (SKIP_IMAGE_NAMES.has(lower)) continue;
      if (/^(?:favicon|icon-|pwa-|apple-touch|review-)/i.test(lower)) continue;
      const rel = path.relative(rootDir, fullPath).split(path.sep).join("/");
      const webSrc = `/${rel}`;
      if (skipPaths.has(webSrc.toLowerCase())) continue;
      out.push(webSrc);
    }
  }
  return out;
}

function collectGalleryItems(rootDir, records) {
  const items = [];
  const seen = new Set();
  const reviewPhotoPaths = getReviewPhotoPathSet(rootDir);
  const settings = readGallerySettingsSafe(rootDir);

  const hiddenSet = new Set();
  for (const h of settings.hidden) {
    const rawSrc = typeof h === "string" ? h : (h && h.src ? h.src : "");
    const norm = toWebImagePath(rawSrc).toLowerCase();
    if (norm) hiddenSet.add(norm);
  }

  const overrideMap = new Map();
  for (const ov of settings.overrides) {
    if (!ov || !ov.src) continue;
    const norm = toWebImagePath(ov.src).toLowerCase();
    if (norm) overrideMap.set(norm, ov);
  }

  function addItem(entry) {
    const src = toWebImagePath(entry.src);
    if (!src) return;
    if (!imageExistsOnDisk(rootDir, src)) return;
    const normKey = src.toLowerCase();
    if (reviewPhotoPaths.has(normKey)) return;
    if (hiddenSet.has(normKey)) return;
    if (seen.has(normKey)) return;
    seen.add(normKey);

    const ov = overrideMap.get(normKey);
    let categoryKey = entry.categoryKey || "other";
    let categoryHi = entry.categoryHi || "विशेष संग्रह";
    let categoryEn = entry.categoryEn || "Featured Collection";

    if (ov && ov.categoryKey) {
      if (ov.categoryKey === "books") {
        categoryKey = "books";
        categoryHi = "पुस्तकें एवं लेखक";
        categoryEn = "Books & Author";
      } else if (ov.categoryKey === "articles") {
        categoryKey = "articles";
        categoryHi = "साहित्यिक चित्र";
        categoryEn = "Literary Art";
      } else {
        categoryKey = "other";
        categoryHi = "विशेष संग्रह";
        categoryEn = "Featured Collection";
      }
    }

    const customSourceUrl = ov && typeof ov.sourceUrl === "string" ? ov.sourceUrl.trim() : "";
    const finalSourceUrl = customSourceUrl || entry.sourceUrl || "";
    const finalLabelHi = entry.sourceLabelHi || (customSourceUrl ? "संबंधित पृष्ठ देखें →" : "");
    const finalLabelEn = entry.sourceLabelEn || (customSourceUrl ? "View Related Page →" : "");

    items.push({
      src,
      titleHi: String((ov && ov.titleHi) || entry.titleHi || "").trim() || filenameToTitle(src),
      titleEn: String((ov && ov.titleEn) || (ov && ov.titleHi) || entry.titleEn || entry.titleHi || "").trim() || filenameToTitle(src),
      categoryKey,
      categoryHi,
      categoryEn,
      sourceUrl: finalSourceUrl,
      sourceLabelHi: finalLabelHi,
      sourceLabelEn: finalLabelEn,
      pubDate: entry.pubDate || "",
      isCustom: Boolean(entry.isCustom)
    });
  }

  /* 1. प्रमुख पुस्तकें एवं लेखक परिचय */
  const bookPresets = [
    {
      src: "/images/shivshakti-front.jpg",
      titleHi: "शिवशक्ति त्रिदेव गाथा — मुख्य आवरण",
      titleEn: "ShivShakti Tridev Gatha — Front Cover",
      sourceUrl: "/books/shivshakti-tridev-gatha",
      sourceLabelHi: "पुस्तक विवरण देखें →",
      sourceLabelEn: "View Book Details →",
      pubDate: "2026-12-17T09:00:00+05:30"
    },
    {
      src: "/images/shivshakti-back.png",
      titleHi: "शिवशक्ति त्रिदेव गाथा — पिछला आवरण",
      titleEn: "ShivShakti Tridev Gatha — Back Cover",
      sourceUrl: "/books/shivshakti-tridev-gatha",
      sourceLabelHi: "पुस्तक विवरण देखें →",
      sourceLabelEn: "View Book Details →",
      pubDate: "2026-12-17T08:30:00+05:30"
    },
    {
      src: "/images/sanatan-gaurav-gatha-part-1.png",
      titleHi: "सनातन गौरव गाथा — भाग 1: ब्रह्मांड, चेतना और संस्कृति",
      titleEn: "Sanatan Gaurav Gatha — Vol. 1: Cosmos, Consciousness & Culture",
      sourceUrl: "/books/sanatan-gaurav-gatha-part-1",
      sourceLabelHi: "भाग 1 देखें →",
      sourceLabelEn: "Explore Vol. 1 →",
      pubDate: "2026-12-15T09:00:00+05:30"
    },
    {
      src: "/images/sanatan-gaurav-gatha-part-2.png",
      titleHi: "सनातन गौरव गाथा — भाग 2: वैदिक विज्ञान, तकनीक और आयुर्वेद",
      titleEn: "Sanatan Gaurav Gatha — Vol. 2: Vedic Science, Tech & Ayurveda",
      sourceUrl: "/books/sanatan-gaurav-gatha-part-2",
      sourceLabelHi: "भाग 2 देखें →",
      sourceLabelEn: "Explore Vol. 2 →",
      pubDate: "2026-12-15T08:30:00+05:30"
    },
    {
      src: "/images/sanatan-gaurav-gatha-part-3.png",
      titleHi: "सनातन गौरव गाथा — भाग 3: इतिहास, योग और विश्वगुरु भारत",
      titleEn: "Sanatan Gaurav Gatha — Vol. 3: History, Yoga & Vishwaguru Bharat",
      sourceUrl: "/books/sanatan-gaurav-gatha-part-3",
      sourceLabelHi: "भाग 3 देखें →",
      sourceLabelEn: "Explore Vol. 3 →",
      pubDate: "2026-12-15T08:00:00+05:30"
    },
    {
      src: "/images/author.jpg",
      titleHi: "मानस मनुज — लेखक एवं सनातन शोधकर्ता",
      titleEn: "Manas Manuj — Author & Independent Researcher",
      sourceUrl: "/about/",
      sourceLabelHi: "लेखक परिचय पढ़ें →",
      sourceLabelEn: "About Author →",
      pubDate: "2026-12-14T09:00:00+05:30"
    }
  ];

  for (const b of bookPresets) {
    addItem({
      ...b,
      categoryKey: "books",
      categoryHi: "पुस्तकें एवं लेखक",
      categoryEn: "Books & Author"
    });
  }

  /* 1.5. एडमिन पैनल (data/gallery-settings.json) से जोड़ी गई कस्टम फ़ोटो */
  for (const ci of settings.custom_items) {
    if (!ci || !ci.image) continue;
    const rawCat = String(ci.category || "विशेष संग्रह").trim() || "विशेष संग्रह";
    const catInfo = CUSTOM_CAT_MAP[rawCat] || { key: "other", hi: rawCat, en: rawCat };
    addItem({
      src: ci.image,
      titleHi: ci.title || "",
      titleEn: ci.title_en || ci.title || "",
      categoryKey: catInfo.key,
      categoryHi: catInfo.hi,
      categoryEn: catInfo.en,
      sourceUrl: ci.source_url || "",
      sourceLabelHi: ci.source_url ? "संबंधित पृष्ठ देखें →" : "",
      sourceLabelEn: ci.source_url ? "View Related Page →" : "",
      pubDate: ci.date || "",
      isCustom: true
    });
  }

  /* 2. प्रकाशित लेखों के कवर और अंदर प्रयुक्त सभी चित्र */
  const articleList = Array.isArray(records) ? records : [];
  for (const rec of articleList) {
    const art = rec && rec.art;
    if (!art) continue;
    const artTitle = String(art.title || "").trim();
    const artUrl = rec.cleanPath || "/articles/";
    const artDate = (rec.pubMeta && rec.pubMeta.isoDate) || "";

    if (art.cover_image) {
      addItem({
        src: art.cover_image,
        titleHi: artTitle,
        titleEn: artTitle,
        categoryKey: "articles",
        categoryHi: "साहित्यिक चित्र",
        categoryEn: "Literary Art",
        sourceUrl: artUrl,
        sourceLabelHi: "पूरा लेख पढ़ें →",
        sourceLabelEn: "Read Full Article →",
        pubDate: artDate
      });
    }

    const bodyStr = String(art.body || "");
    const imgRe = /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g;
    let m;
    while ((m = imgRe.exec(bodyStr)) !== null) {
      const alt = (m[1] || "").trim();
      const rawUrl = (m[2] || "").trim();
      const cap = (m[3] || "").trim();
      const label = cap || alt || artTitle;
      addItem({
        src: rawUrl,
        titleHi: label,
        titleEn: label,
        categoryKey: "articles",
        categoryHi: "साहित्यिक चित्र",
        categoryEn: "Literary Art",
        sourceUrl: artUrl,
        sourceLabelHi: "संबंधित लेख पढ़ें →",
        sourceLabelEn: "Read Related Article →",
        pubDate: artDate
      });
    }
  }

  /* 3. images/ फ़ोल्डर में सीधे अपलोड किए गए अन्य सभी चित्र (पाठक समीक्षा फ़ोटो छोड़कर) */
  const diskImages = collectDiskImages(path.join(rootDir, "images"), rootDir, [], reviewPhotoPaths);
  for (const webSrc of diskImages) {
    addItem({
      src: webSrc,
      titleHi: filenameToTitle(webSrc),
      titleEn: filenameToTitle(webSrc),
      categoryKey: "other",
      categoryHi: "विशेष संग्रह",
      categoryEn: "Featured Collection",
      sourceUrl: "",
      sourceLabelHi: "",
      sourceLabelEn: "",
      pubDate: ""
    });
  }

  return items;
}

/* Pinterest, Instagram एवं RSS पाठकों के लिए समर्पित gallery-rss.xml फ़ीड बनाना */
function buildGalleryRssFeed(rootDir, siteUrl, allItems) {
  const nowRfc = new Date().toUTCString();
  const feedItems = (Array.isArray(allItems) ? allItems : []).slice(0, 100);

  const itemsXml = feedItems.map((item) => {
    const absImgUrl = toEncodedAbsUrl(siteUrl, item.src);
    const destUrl = item.sourceUrl
      ? `${siteUrl}${item.sourceUrl.startsWith("/") ? item.sourceUrl : `/${item.sourceUrl}`}`
      : `${siteUrl}/gallery/`;
    const mimeType = getImageMimeType(item.src);

    let byteLen = 0;
    let fallbackDate = nowRfc;
    if (!/^https?:\/\//i.test(item.src)) {
      const localPath = path.join(rootDir, item.src.replace(/^\/+/, ""));
      try {
        if (fs.existsSync(localPath)) {
          const st = fs.statSync(localPath);
          byteLen = st.size || 0;
          fallbackDate = st.mtime.toUTCString();
        }
      } catch (e) {}
    }

    let pubDateRfc = fallbackDate;
    if (item.pubDate) {
      const parsed = Date.parse(item.pubDate);
      if (!Number.isNaN(parsed)) {
        pubDateRfc = new Date(parsed).toUTCString();
      }
    }

    const titleText = `${item.titleHi} — मानस मनुज`;
    const descText = `${item.titleHi} | ${item.categoryHi} — मानस मनुज (Manas Manuj) की आधिकारिक फ़ोटो गैलरी एवं साहित्यिक मंच।`;

    return `    <item>
      <title>${escXml(titleText)}</title>
      <link>${escXml(destUrl)}</link>
      <guid isPermaLink="false">${escXml(absImgUrl)}</guid>
      <pubDate>${escXml(pubDateRfc)}</pubDate>
      <category>${escXml(item.categoryHi)}</category>
      <description>${escXml(descText)}</description>
      <enclosure url="${escXml(absImgUrl)}" length="${byteLen}" type="${mimeType}" />
      <media:content url="${escXml(absImgUrl)}" medium="image" type="${mimeType}" />
    </item>`;
  }).join("\n");

  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>मानस मनुज — फ़ोटो गैलरी एवं सनातन चित्र संग्रह (Photo Gallery)</title>
    <link>${siteUrl}/gallery/</link>
    <description>लेखक एवं शोधकर्ता मानस मनुज की पुस्तकों, पौराणिक साहित्य और वैदिक विज्ञान चित्रों की आधिकारिक फ़ोटो फ़ीड।</description>
    <language>hi</language>
    <lastBuildDate>${escXml(nowRfc)}</lastBuildDate>
    <atom:link href="${siteUrl}/gallery-rss.xml" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>`;

  fs.writeFileSync(path.join(rootDir, "gallery-rss.xml"), rssXml, "utf8");
  return feedItems.length;
}

function selectHomeGalleryItems(allItems, maxCount = 8) {
  if (!Array.isArray(allItems) || allItems.length <= maxCount) {
    return allItems.slice();
  }
  const picked = [];
  const pickedSet = new Set();

  function takeFrom(predicate, limit) {
    let added = 0;
    for (const item of allItems) {
      if (picked.length >= maxCount || added >= limit) break;
      if (pickedSet.has(item.src)) continue;
      if (predicate(item)) {
        picked.push(item);
        pickedSet.add(item.src);
        added++;
      }
    }
  }

  /* संतुलित होमपेज चयन: 2 मुख्य पुस्तक आवरण + 6 नवीनतम साहित्यिक चित्र */
  takeFrom((i) => i.src === "/images/shivshakti-front.jpg", 1);
  takeFrom((i) => i.src === "/images/sanatan-gaurav-gatha-part-1.png", 1);
  takeFrom((i) => i.categoryKey === "articles", 6);
  takeFrom(() => true, maxCount - picked.length);

  return picked;
}

function renderGalleryCardHtml(item, idx, onclickFnName) {
  const safeSrc = escHtml(encodeURI(item.src));
  const safeTitleHi = escHtml(item.titleHi);
  const safeTitleEn = escHtml(item.titleEn);
  const isBook = item.categoryKey === "books";
  const imgClass = isBook ? "mm-gal-img mm-gal-img-book" : "mm-gal-img";
  const titleAttrs = item.titleHi !== item.titleEn
    ? ` data-hi="${safeTitleHi}" data-en="${safeTitleEn}"`
    : "";

  return `
          <button type="button" class="mm-gal-card" data-cat="${escHtml(item.categoryKey)}" onclick="${onclickFnName}(${idx})" aria-label="${safeTitleHi}">
            <span class="mm-gal-thumb">
              <img src="${safeSrc}" alt="${safeTitleHi}" class="${imgClass}" width="400" height="400" loading="lazy" decoding="async" />
              <span class="mm-gal-cat-pill" data-hi="${escHtml(item.categoryHi)}" data-en="${escHtml(item.categoryEn)}">${escHtml(item.categoryHi)}</span>
              <span class="mm-gal-zoom-pill" aria-hidden="true">🔍</span>
            </span>
            <span class="mm-gal-caption"${titleAttrs}>${safeTitleHi}</span>
          </button>`;
}

function getSharedGalleryStyles() {
  return `
    .mm-gal-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 1.05rem;
    }
    .mm-gal-card {
      margin: 0;
      padding: 0;
      width: 100%;
      font-family: inherit;
      text-align: left;
      appearance: none;
      -webkit-appearance: none;
      display: flex;
      flex-direction: column;
      align-items: stretch;
      background: #FFFDF9;
      border: 1px solid rgba(200, 155, 60, 0.42);
      border-radius: 14px;
      overflow: hidden;
      cursor: pointer;
      box-shadow: 0 6px 18px rgba(94, 20, 25, 0.06);
      transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
    }
    .mm-gal-card:hover,
    .mm-gal-card:focus-visible {
      transform: translateY(-3px);
      border-color: #C89B3C;
      box-shadow: 0 12px 26px rgba(94, 20, 25, 0.14);
      outline: none;
    }
    .mm-gal-thumb {
      display: block;
      position: relative;
      width: 100%;
      aspect-ratio: 1 / 1;
      overflow: hidden;
      background: linear-gradient(145deg, #F7ECDA 0%, #EFE0C4 100%);
    }
    .mm-gal-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: center 20%;
      display: block;
      transition: transform 0.32s ease;
    }
    .mm-gal-img-book {
      object-position: center 12%;
    }
    .mm-gal-card:hover .mm-gal-img {
      transform: scale(1.05);
    }
    .mm-gal-cat-pill {
      position: absolute;
      left: 8px;
      top: 8px;
      padding: 0.2rem 0.58rem;
      border-radius: 999px;
      background: rgba(67, 12, 16, 0.84);
      color: #F6E6BC;
      border: 1px solid rgba(212, 169, 78, 0.55);
      font-size: 0.7rem;
      font-weight: 600;
      line-height: 1.25;
      backdrop-filter: blur(4px);
      max-width: calc(100% - 48px);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .mm-gal-zoom-pill {
      position: absolute;
      right: 8px;
      bottom: 8px;
      width: 30px;
      height: 30px;
      border-radius: 50%;
      background: rgba(0, 0, 0, 0.64);
      color: #FFFFFF;
      font-size: 0.82rem;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      opacity: 0.9;
    }
    .mm-gal-caption {
      width: 100%;
      box-sizing: border-box;
      text-align: left;
      padding: 0.68rem 0.78rem 0.75rem;
      font-size: 0.86rem;
      font-weight: 600;
      line-height: 1.42;
      color: #3D231A;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      min-height: 2.45em;
    }
    /* फुल-साइज़ फ़ोटो लाइटबॉक्स */
    .mm-gal-lightbox {
      position: fixed;
      inset: 0;
      z-index: 10050;
      background: rgba(12, 4, 5, 0.94);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      display: none;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 1rem;
      box-sizing: border-box;
    }
    .mm-gal-lightbox.open {
      display: flex;
    }
    .mm-gal-lb-top {
      position: fixed;
      top: 12px;
      left: 14px;
      right: 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      z-index: 2;
    }
    .mm-gal-lb-counter {
      padding: 0.34rem 0.82rem;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.14);
      color: #F6E6BC;
      border: 1px solid rgba(212, 169, 78, 0.45);
      font-size: 0.84rem;
      font-weight: 700;
    }
    .mm-gal-lb-close {
      padding: 0.38rem 0.9rem;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.36);
      background: rgba(94, 20, 25, 0.88);
      color: #FFFFFF;
      font-family: inherit;
      font-size: 0.86rem;
      font-weight: 700;
      cursor: pointer;
    }
    .mm-gal-lb-close:hover {
      background: #7A1C1C;
    }
    .mm-gal-lb-stage {
      position: relative;
      width: 100%;
      max-width: 1080px;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.85rem;
      margin-top: 2.2rem;
    }
    .mm-gal-lb-img {
      max-width: min(86vw, 920px);
      max-height: 70dvh;
      width: auto;
      height: auto;
      object-fit: contain;
      border-radius: 10px;
      border: 1.5px solid rgba(212, 169, 78, 0.45);
      box-shadow: 0 18px 46px rgba(0, 0, 0, 0.65);
      background: #1B090B;
      user-select: none;
    }
    .mm-gal-lb-nav {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      border: 1px solid rgba(212, 169, 78, 0.55);
      background: rgba(67, 12, 16, 0.85);
      color: #FFF8EC;
      font-size: 1.45rem;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
      transition: background 0.18s ease, transform 0.15s ease;
    }
    .mm-gal-lb-nav:hover {
      background: #8B242B;
      transform: scale(1.06);
    }
    .mm-gal-lb-meta {
      margin-top: 0.9rem;
      text-align: center;
      max-width: 720px;
      padding: 0 0.5rem;
    }
    .mm-gal-lb-title {
      margin: 0 0 0.55rem;
      color: #FFFDF8;
      font-size: 0.98rem;
      font-weight: 600;
      line-height: 1.5;
    }
    .mm-gal-lb-actions {
      display: flex;
      align-items: center;
      justify-content: center;
      flex-wrap: wrap;
      gap: 0.55rem;
    }
    .mm-gal-lb-link {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      padding: 0.38rem 0.92rem;
      border-radius: 999px;
      background: linear-gradient(135deg, #C89B3C 0%, #A97B23 100%);
      color: #2A090B !important;
      font-size: 0.83rem;
      font-weight: 700;
      text-decoration: none !important;
    }
    .mm-gal-lb-pin {
      display: inline-flex;
      align-items: center;
      gap: 0.32rem;
      padding: 0.38rem 0.92rem;
      border-radius: 999px;
      background: #BD081C;
      color: #FFFFFF !important;
      border: 1px solid rgba(255, 255, 255, 0.25);
      font-size: 0.83rem;
      font-weight: 700;
      text-decoration: none !important;
    }
    .mm-gal-lb-pin:hover {
      background: #9B0617;
    }
    .mm-gal-lb-mobile-nav {
      display: none;
      align-items: center;
      justify-content: center;
      gap: 0.8rem;
      margin-top: 0.75rem;
    }
    @media (max-width: 960px) {
      .mm-gal-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    }
    @media (max-width: 640px) {
      .mm-gal-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.72rem;
      }
      .mm-gal-caption {
        padding: 0.55rem 0.6rem 0.62rem;
        font-size: 0.8rem;
      }
      .mm-gal-cat-pill {
        font-size: 0.65rem;
        padding: 0.16rem 0.45rem;
      }
      .mm-gal-lb-stage > .mm-gal-lb-nav {
        display: none;
      }
      .mm-gal-lb-mobile-nav {
        display: flex;
      }
      .mm-gal-lb-img {
        max-width: 94vw;
        max-height: 60dvh;
      }
    }
  `;
}

function renderLightboxMarkupAndScript(items, config) {
  const safeJson = JSON.stringify(items).replace(/<\//g, "<\\/");
  const lbId = config.lightboxId;
  const openFn = config.openFn;
  const closeFn = config.closeFn;
  const stepFn = config.stepFn;
  const siteUrlJs = JSON.stringify(config.siteUrl || "https://manasmanuj.in").replace(/<\//g, "<\\/");

  return `
  <div id="${lbId}" class="mm-gal-lightbox" role="dialog" aria-modal="true" aria-label="फ़ोटो प्रीव्यू" onclick="if(event.target.id==='${lbId}') ${closeFn}()">
    <div class="mm-gal-lb-top">
      <span id="${lbId}Counter" class="mm-gal-lb-counter">1 / 1</span>
      <button type="button" class="mm-gal-lb-close" onclick="${closeFn}()" data-hi="✕ बंद करें" data-en="✕ Close">✕ बंद करें</button>
    </div>
    <div class="mm-gal-lb-stage">
      <button type="button" class="mm-gal-lb-nav" onclick="${stepFn}(-1)" aria-label="पिछली फ़ोटो">‹</button>
      <img id="${lbId}Img" class="mm-gal-lb-img" src="" alt="" />
      <button type="button" class="mm-gal-lb-nav" onclick="${stepFn}(1)" aria-label="अगली फ़ोटो">›</button>
    </div>
    <div class="mm-gal-lb-mobile-nav">
      <button type="button" class="mm-gal-lb-nav" onclick="${stepFn}(-1)" aria-label="पिछली फ़ोटो">‹</button>
      <button type="button" class="mm-gal-lb-nav" onclick="${stepFn}(1)" aria-label="अगली फ़ोटो">›</button>
    </div>
    <div class="mm-gal-lb-meta">
      <p id="${lbId}Title" class="mm-gal-lb-title"></p>
      <div class="mm-gal-lb-actions">
        <a id="${lbId}Link" href="#" class="mm-gal-lb-link" style="display:none;"></a>
        <a id="${lbId}Pin" href="#" target="_blank" rel="noopener noreferrer" class="mm-gal-lb-pin" data-hi="📌 Pinterest पर सेव करें" data-en="📌 Save to Pinterest">📌 Pinterest पर सेव करें</a>
      </div>
    </div>
  </div>
  <script>
    (function () {
      var siteOrigin = ${siteUrlJs};
      var allItems = ${safeJson};
      var visibleIndexes = allItems.map(function (_, i) { return i; });
      var activePos = 0;
      var touchStartX = 0;

      function getLang() {
        return document.documentElement.getAttribute("data-site-lang") === "en" ? "en" : "hi";
      }

      function renderActive() {
        if (!visibleIndexes.length) return;
        var item = allItems[visibleIndexes[activePos]];
        if (!item) return;
        var lang = getLang();
        var titleText = lang === "en" ? (item.titleEn || item.titleHi) : item.titleHi;
        var imgEl = document.getElementById("${lbId}Img");
        var titleEl = document.getElementById("${lbId}Title");
        var counterEl = document.getElementById("${lbId}Counter");
        var linkEl = document.getElementById("${lbId}Link");
        var pinEl = document.getElementById("${lbId}Pin");

        var encodedSrc = encodeURI(item.src);
        var absImg = /^https?:\\/\\//i.test(encodedSrc) ? encodedSrc : (siteOrigin + encodedSrc);
        var destPage = item.sourceUrl ? (siteOrigin + item.sourceUrl) : (siteOrigin + "/gallery/");

        if (imgEl) {
          imgEl.src = encodedSrc;
          imgEl.alt = titleText;
        }
        if (titleEl) {
          titleEl.textContent = titleText;
        }
        if (counterEl) {
          counterEl.textContent = (activePos + 1) + " / " + visibleIndexes.length;
        }
        if (linkEl) {
          if (item.sourceUrl) {
            linkEl.href = item.sourceUrl;
            linkEl.textContent = lang === "en"
              ? (item.sourceLabelEn || "View Source →")
              : (item.sourceLabelHi || "संबंधित पृष्ठ देखें →");
            linkEl.style.display = "inline-flex";
          } else {
            linkEl.style.display = "none";
          }
        }
        if (pinEl) {
          pinEl.href =
            "https://www.pinterest.com/pin/create/button/?url=" +
            encodeURIComponent(destPage) +
            "&media=" +
            encodeURIComponent(absImg) +
            "&description=" +
            encodeURIComponent(titleText + " — मानस मनुज (Manas Manuj)");
          pinEl.textContent = lang === "en" ? "📌 Save to Pinterest" : "📌 Pinterest पर सेव करें";
        }
      }

      window["${openFn}"] = function (itemIdx) {
        var pos = visibleIndexes.indexOf(itemIdx);
        if (pos === -1) {
          visibleIndexes = allItems.map(function (_, i) { return i; });
          pos = Math.max(0, visibleIndexes.indexOf(itemIdx));
        }
        activePos = pos;
        renderActive();
        var box = document.getElementById("${lbId}");
        if (box) {
          box.classList.add("open");
          document.body.style.overflow = "hidden";
        }
      };

      window["${closeFn}"] = function () {
        var box = document.getElementById("${lbId}");
        if (box) {
          box.classList.remove("open");
          document.body.style.overflow = "";
        }
      };

      window["${stepFn}"] = function (delta) {
        if (!visibleIndexes.length) return;
        activePos = (activePos + delta + visibleIndexes.length) % visibleIndexes.length;
        renderActive();
      };

      window["__setVisible_${lbId}"] = function (idxList) {
        visibleIndexes = Array.isArray(idxList) && idxList.length
          ? idxList
          : allItems.map(function (_, i) { return i; });
      };

      var lbBox = document.getElementById("${lbId}");
      if (lbBox) {
        lbBox.addEventListener("touchstart", function (e) {
          if (e.changedTouches && e.changedTouches[0]) {
            touchStartX = e.changedTouches[0].clientX;
          }
        }, { passive: true });
        lbBox.addEventListener("touchend", function (e) {
          if (!lbBox.classList.contains("open")) return;
          if (e.changedTouches && e.changedTouches[0]) {
            var diff = e.changedTouches[0].clientX - touchStartX;
            if (Math.abs(diff) > 45) {
              window["${stepFn}"](diff < 0 ? 1 : -1);
            }
          }
        }, { passive: true });
      }

      document.addEventListener("keydown", function (e) {
        var box = document.getElementById("${lbId}");
        if (!box || !box.classList.contains("open")) return;
        if (e.key === "Escape") window["${closeFn}"]();
        else if (e.key === "ArrowRight") window["${stepFn}"](1);
        else if (e.key === "ArrowLeft") window["${stepFn}"](-1);
      });
    })();
  </script>`;
}

function renderGalleryPageHtml(siteUrl, allItems) {
  const counts = { all: allItems.length, articles: 0, books: 0, other: 0 };
  for (const it of allItems) {
    if (counts[it.categoryKey] !== undefined) counts[it.categoryKey]++;
  }

  const tabs = [
    { key: "all", hi: `सभी (${counts.all})`, en: `All (${counts.all})` },
    { key: "articles", hi: `साहित्यिक चित्र (${counts.articles})`, en: `Literary Art (${counts.articles})`, show: counts.articles > 0 },
    { key: "books", hi: `पुस्तकें एवं लेखक (${counts.books})`, en: `Books & Author (${counts.books})`, show: counts.books > 0 },
    { key: "other", hi: `विशेष संग्रह (${counts.other})`, en: `Collection (${counts.other})`, show: counts.other > 0 }
  ].filter((t) => t.key === "all" || t.show);

  const tabsHtml = tabs.map((t, i) =>
    `<button type="button" class="mm-gal-tab${i === 0 ? " active" : ""}" data-filter="${t.key}" onclick="filterMmGallery('${t.key}', this)" data-hi="${escHtml(t.hi)}" data-en="${escHtml(t.en)}">${escHtml(t.hi)}</button>`
  ).join("\n        ");

  const cardsHtml = allItems
    .map((item, idx) => renderGalleryCardHtml(item, idx, "openMmPageGalleryLb"))
    .join("");

  const previewImg = allItems.length
    ? toEncodedAbsUrl(siteUrl, allItems[0].src)
    : `${siteUrl}/images/shivshakti-front.jpg`;

  const schemaJson = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ImageGallery",
        "@id": `${siteUrl}/gallery/#gallery`,
        url: `${siteUrl}/gallery/`,
        name: "फ़ोटो गैलरी — मानस मनुज (Photo Gallery)",
        description: "मानस मनुज की पुस्तकों, सनातन दर्शन, पौराणिक चित्रों एवं साहित्यिक लेखों की आधिकारिक फ़ोटो गैलरी।",
        inLanguage: ["hi", "en"],
        author: { "@id": `${siteUrl}/#author` },
        associatedMedia: allItems.slice(0, 30).map((it) => ({
          "@type": "ImageObject",
          contentUrl: toEncodedAbsUrl(siteUrl, it.src),
          name: it.titleHi,
          description: it.titleHi
        }))
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "मुख्य पृष्ठ", item: `${siteUrl}/` },
          { "@type": "ListItem", position: 2, name: "फ़ोटो गैलरी", item: `${siteUrl}/gallery/` }
        ]
      }
    ]
  }).replace(/<\//g, "<\\/");

  const lightboxBlock = renderLightboxMarkupAndScript(allItems, {
    siteUrl,
    lightboxId: "mmPageGalleryLb",
    openFn: "openMmPageGalleryLb",
    closeFn: "closeMmPageGalleryLb",
    stepFn: "stepMmPageGalleryLb"
  });

  return `<!DOCTYPE html>
<html lang="hi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>फ़ोटो गैलरी (Photo Gallery) | मानस मनुज • लेखक एवं शोधकर्ता</title>

  <link rel="icon" type="image/png" href="../images/logo.png" />
  <link rel="apple-touch-icon" href="../images/logo.png" />
  <link rel="manifest" href="/manifest.json" />
  <meta name="theme-color" content="#5E1419" />

  <meta name="description" content="मानस मनुज की आधिकारिक फ़ोटो गैलरी — शिवशक्ति त्रिदेव गाथा, सनातन गौरव गाथा एवं पौराणिक-वैदिक विज्ञान चित्र संग्रह।" />
  <meta name="keywords" content="मानस मनुज फ़ोटो गैलरी, Manas Manuj Photo Gallery, शिवशक्ति त्रिदेव गाथा चित्र, सनातन चित्र, पौराणिक कला" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <link rel="canonical" href="${siteUrl}/gallery/" />
  <link rel="alternate" type="application/rss+xml" title="मानस मनुज — साहित्यिक लेख (RSS)" href="${siteUrl}/rss.xml" />
  <link rel="alternate" type="application/rss+xml" title="मानस मनुज — फ़ोटो गैलरी (RSS)" href="${siteUrl}/gallery-rss.xml" />

  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="मानस मनुज | Manas Manuj" />
  <meta property="og:title" content="फ़ोटो गैलरी (Photo Gallery) | मानस मनुज" />
  <meta property="og:description" content="पुस्तक आवरण एवं पौराणिक-वैदिक शोध चित्रों का संपूर्ण दृश्य संग्रह।" />
  <meta property="og:url" content="${siteUrl}/gallery/" />
  <meta property="og:image" content="${escHtml(previewImg)}" />
  <meta property="og:image:secure_url" content="${escHtml(previewImg)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="फ़ोटो गैलरी | मानस मनुज" />
  <meta name="twitter:image" content="${escHtml(previewImg)}" />

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Noto+Serif+Devanagari:wght@500;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../css/style.css?v=20261214-8" />

  <style>
    .brand-title.brand-with-logo { display:inline-flex; flex-direction:row; align-items:center; gap:0.65rem; }
    .brand-logo-img { width:44px; height:44px; border-radius:10px; object-fit:contain; border:1.5px solid #C89B3C; background:#430C10; flex-shrink:0; display:block; }
    .brand-text-wrap { display:flex; flex-direction:column; line-height:1.25; }
    @media (max-width:640px) { .brand-logo-img { width:38px; height:38px; border-radius:8px; } }

    .mm-gal-hero {
      text-align: center;
      max-width: 780px;
      margin: 0 auto 1.6rem;
    }
    .mm-gal-hero h1 {
      margin: 0.45rem 0 0.5rem;
      font-family: "Noto Serif Devanagari", Georgia, serif;
      font-size: clamp(1.65rem, 3.2vw, 2.3rem);
      color: #4A0E12;
    }
    .mm-gal-hero p {
      margin: 0;
      color: var(--text-muted, #5C4638);
      line-height: 1.7;
    }
    .mm-gal-tabs {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0.55rem;
      margin: 0 auto 1.6rem;
    }
    .mm-gal-tab {
      padding: 0.48rem 1rem;
      border-radius: 999px;
      border: 1px solid rgba(200, 155, 60, 0.55);
      background: #FFFDF9;
      color: #4A0E12;
      font-family: inherit;
      font-size: 0.88rem;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.18s ease, color 0.18s ease, border-color 0.18s ease;
    }
    .mm-gal-tab:hover,
    .mm-gal-tab.active {
      background: #5E1419;
      color: #FFF8EC;
      border-color: #C89B3C;
    }
    ${getSharedGalleryStyles()}
  </style>
  <script type="application/ld+json">${schemaJson}</script>
</head>
<body>

  <header>
    <div class="nav-container">
      <a href="/" class="brand-title brand-with-logo">
        <img src="../images/logo.png" alt="मानस मनुज लोगो" class="brand-logo-img" />
        <span class="brand-text-wrap">
          <span class="brand-name-row">
            <span data-hi="मानस मनुज" data-en="Manas Manuj">मानस मनुज</span>
            <span class="brand-role" data-hi="• लेखक एवं शोधकर्ता" data-en="• Author & Researcher">• लेखक एवं शोधकर्ता</span>
          </span>
          <span class="brand-sub" data-hi="सनातन दर्शन • पौराणिक साहित्य एवं वैदिक विज्ञान" data-en="Sanatan Philosophy • Pauranik Literature & Vedic Science">सनातन दर्शन • पौराणिक साहित्य एवं वैदिक विज्ञान</span>
        </span>
      </a>

      <div class="lang-switch">
        <button type="button" id="btn-hi" class="lang-btn active" onclick="setLanguage('hi')">हिंदी</button>
        <button type="button" id="btn-en" class="lang-btn" onclick="setLanguage('en')">English</button>
      </div>

      <button class="menu-toggle" onclick="toggleMenu()">☰</button>

      <nav>
        <ul id="navList">
          <li><a href="/" data-hi="मुख्य पृष्ठ" data-en="Home">मुख्य पृष्ठ</a></li>
          <li><a href="/about/" data-hi="लेखक परिचय" data-en="About">लेखक परिचय</a></li>
          <li><a href="/books/" data-hi="पुस्तकें" data-en="Books">पुस्तकें</a></li>
          <li><a href="/articles/" data-hi="लेख" data-en="Articles">लेख</a></li>
          <li><a href="/videos/" data-hi="वीडियो" data-en="Videos">वीडियो</a></li>
          <li><a href="/podcast/" data-hi="पॉडकास्ट" data-en="Podcast">पॉडकास्ट</a></li>
          <li><a href="/reviews/" data-hi="समीक्षाएँ" data-en="Reviews">समीक्षाएँ</a></li>
          <li><a href="/gallery/" class="active" data-hi="फ़ोटो गैलरी" data-en="Gallery">फ़ोटो गैलरी</a></li>
          <li><a href="/contact/" class="nav-contact-btn" data-hi="संपर्क करें" data-en="Contact Us">संपर्क करें</a></li>
        </ul>
      </nav>
    </div>
  </header>

  <main>
    <section>
      <div class="mm-gal-hero">
        <div class="sacred-badge" data-hi="✦ दृश्य संग्रह • मानस मनुज ✦" data-en="✦ Visual Archive • Manas Manuj ✦">✦ दृश्य संग्रह • मानस मनुज ✦</div>
        <h1 data-hi="फ़ोटो गैलरी (Photo Gallery)" data-en="Photo Gallery">फ़ोटो गैलरी (Photo Gallery)</h1>
        <p data-hi="पुस्तक आवरण एवं पौराणिक-वैदिक शोध चित्रों का आधिकारिक संग्रह। किसी भी चित्र को फुल-साइज़ में देखने के लिए उस पर क्लिक करें।" data-en="Explore book covers and Pauranik-Vedic illustrations. Click any photo to view full-size.">
          पुस्तक आवरण एवं पौराणिक-वैदिक शोध चित्रों का आधिकारिक संग्रह। किसी भी चित्र को फुल-साइज़ में देखने के लिए उस पर क्लिक करें।
        </p>
      </div>

      <div class="mm-gal-tabs" role="tablist" aria-label="गैलरी श्रेणियाँ">
        ${tabsHtml}
      </div>

      <div class="mm-gal-grid" id="mmFullGalleryGrid">
        ${cardsHtml}
      </div>
    </section>
  </main>

  ${lightboxBlock}

  <footer>
    <div class="brand-title" style="font-size:1.35rem;" data-hi="मानस मनुज • लेखक एवं शोधकर्ता" data-en="Manas Manuj • Author & Researcher">मानस मनुज • लेखक एवं शोधकर्ता</div>
    <div class="footer-links">
      <a href="https://www.youtube.com/@ManasManuj" target="_blank" rel="noopener noreferrer">YouTube</a>
      <a href="https://www.facebook.com/manasmanuj" target="_blank" rel="noopener noreferrer">Facebook</a>
      <a href="https://www.instagram.com/manasmanuj/" target="_blank" rel="noopener noreferrer">Instagram</a>
      <a href="https://www.threads.com/@manasmanuj" target="_blank" rel="noopener noreferrer">Threads</a>
    </div>
    <div class="footer-links" style="margin-top:0.5rem;">
      <a href="/about/" data-hi="लेखक परिचय (About)" data-en="About Author">लेखक परिचय (About)</a>
      <a href="/books/" data-hi="पुस्तकें (Books)" data-en="Books">पुस्तकें (Books)</a>
      <a href="/reviews/" data-hi="पाठक समीक्षाएँ (Reviews)" data-en="Reader Reviews">पाठक समीक्षाएँ (Reviews)</a>
      <a href="/contact/" data-hi="संपर्क करें (Contact Us)" data-en="Contact Us">संपर्क करें (Contact Us)</a>
    </div>
    <div class="footer-links" style="margin-top:0.4rem;">
      <a href="/legal/privacy-policy" data-hi="गोपनीयता नीति (Privacy Policy)" data-en="Privacy Policy">गोपनीयता नीति (Privacy Policy)</a>
      <a href="/legal/terms" data-hi="नियम एवं शर्तें (Terms)" data-en="Terms & Conditions">नियम एवं शर्तें (Terms)</a>
      <a href="/legal/disclaimer" data-hi="अस्वीकरण (Disclaimer)" data-en="Disclaimer">अस्वीकरण (Disclaimer)</a>
    </div>
    <p style="font-size:0.88rem; margin-top:0.8rem;" data-hi="© 2026 मानस मनुज। सर्वाधिकार सुरक्षित।" data-en="© 2026 Manas Manuj. All rights reserved.">© 2026 मानस मनुज। सर्वाधिकार सुरक्षित।</p>
  </footer>

  <script src="../js/main.js"></script>
  <script>
    window.filterMmGallery = function (catKey, btnEl) {
      document.querySelectorAll(".mm-gal-tab").forEach(function (b) {
        b.classList.toggle("active", b === btnEl);
      });
      var cards = document.querySelectorAll("#mmFullGalleryGrid .mm-gal-card");
      var visible = [];
      cards.forEach(function (card, idx) {
        var match = catKey === "all" || card.getAttribute("data-cat") === catKey;
        card.style.display = match ? "flex" : "none";
        if (match) visible.push(idx);
      });
      if (typeof window.__setVisible_mmPageGalleryLb === "function") {
        window.__setVisible_mmPageGalleryLb(visible);
      }
    };
  </script>
</body>
</html>`;
}

function injectHomeGallerySection(rootDir, siteUrl, allItems) {
  const homePath = path.join(rootDir, "index.html");
  if (!fs.existsSync(homePath)) return;

  const homeItems = selectHomeGalleryItems(allItems, 8);
  if (!homeItems.length) return;

  const cardsHtml = homeItems
    .map((item, idx) => renderGalleryCardHtml(item, idx, "openMmHomeGalleryLb"))
    .join("");

  const lightboxBlock = renderLightboxMarkupAndScript(homeItems, {
    siteUrl,
    lightboxId: "mmHomeGalleryLb",
    openFn: "openMmHomeGalleryLb",
    closeFn: "closeMmHomeGalleryLb",
    stepFn: "stepMmHomeGalleryLb"
  });

  const sectionHtml = `<!-- MM_GALLERY_HOME_START -->
    <style>${getSharedGalleryStyles()}</style>
    <section id="gallery">
      <div class="section-header">
        <h2 data-hi="फ़ोटो गैलरी (Photo Gallery)" data-en="Photo Gallery">फ़ोटो गैलरी (Photo Gallery)</h2>
        <div class="divider"></div>
      </div>
      <div class="mm-gal-grid">
        ${cardsHtml}
      </div>
      <div class="section-more-wrap">
        <a href="/gallery/" class="btn btn-primary" data-hi="पूरी फ़ोटो गैलरी देखें (${allItems.length} चित्र) →" data-en="Explore Full Photo Gallery (${allItems.length} Photos) →">पूरी फ़ोटो गैलरी देखें (${allItems.length} चित्र) →</a>
      </div>
      ${lightboxBlock}
    </section>
    <!-- MM_GALLERY_HOME_END -->`;

  let html = fs.readFileSync(homePath, "utf8");
  const markerRe = /<!-- MM_GALLERY_HOME_START -->[\s\S]*?<!-- MM_GALLERY_HOME_END -->/m;

  if (markerRe.test(html)) {
    html = html.replace(markerRe, () => sectionHtml);
  } else if (/<section\s+id="reviews"/i.test(html)) {
    html = html.replace(/<section\s+id="reviews"/i, (m) => `${sectionHtml}\n\n    ${m}`);
  } else if (/<!-- MM_SUBSCRIBE_START -->/i.test(html)) {
    html = html.replace(/<!-- MM_SUBSCRIBE_START -->/i, (m) => `${sectionHtml}\n\n    ${m}`);
  } else if (/<\/main>/i.test(html)) {
    html = html.replace(/<\/main>/i, () => `    ${sectionHtml}\n  </main>`);
  }

  fs.writeFileSync(homePath, html, "utf8");
}

function collectAllSiteHtml(dir, list = []) {
  const skipDirs = new Set([
    ".git", "node_modules", "admin", "netlify", "functions",
    "css", "js", "images", "data", "content"
  ]);
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!skipDirs.has(entry.name)) collectAllSiteHtml(fullPath, list);
    } else if (
      entry.isFile() &&
      entry.name.endsWith(".html") &&
      !/^google[a-z0-9]+\.html$/i.test(entry.name)
    ) {
      list.push(fullPath);
    }
  }
  return list;
}

function injectGalleryNavLinkAcrossPages(rootDir) {
  const htmlFiles = collectAllSiteHtml(rootDir);
  let count = 0;

  for (const fullPath of htmlFiles) {
    const rel = path.relative(rootDir, fullPath).split(path.sep).join("/");
    const isGalleryPage = rel === "gallery/index.html";
    let html = fs.readFileSync(fullPath, "utf8");
    const orig = html;

    html = html.replace(/<ul\b[^>]*id="navList"[^>]*>[\s\S]*?<\/ul>/i, (ulBlock) => {
      if (/href=["']\/gallery\/?["']/i.test(ulBlock)) {
        return ulBlock;
      }
      const clsAttr = isGalleryPage ? ' class="active"' : "";
      const liHtml = `<li><a href="/gallery/"${clsAttr} data-hi="फ़ोटो गैलरी" data-en="Gallery">फ़ोटो गैलरी</a></li>`;
      const contactLiRe = /(\s*<li>\s*<a\b[^>]*(?:nav-contact-btn|\/contact)[^>]*>[\s\S]*?<\/a>\s*<\/li>)/i;
      if (contactLiRe.test(ulBlock)) {
        return ulBlock.replace(contactLiRe, `\n          ${liHtml}$1`);
      }
      return ulBlock.replace(/<\/ul>/i, `  ${liHtml}\n        </ul>`);
    });

    if (html !== orig) {
      fs.writeFileSync(fullPath, html, "utf8");
      count++;
    }
  }

  return count;
}

function injectGalleryNavIconCssAcrossPages(rootDir) {
  const htmlFiles = collectAllSiteHtml(rootDir);
  const iconCssBlock = `<!-- MM_GALLERY_ICON_START -->
  <style>
    header nav ul li a[data-en="Gallery"]::before,
    header nav ul li a[href*="/gallery"]::before,
    header nav a[data-en="Gallery"]::before,
    header nav a[href*="/gallery"]::before {
      display: inline-block !important;
      -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23000'%3E%3Cpath fill-rule='evenodd' d='M1.5 6a2.25 2.25 0 0 1 2.25-2.25h16.5A2.25 2.25 0 0 1 22.5 6v12a2.25 2.25 0 0 1-2.25 2.25H3.75A2.25 2.25 0 0 1 1.5 18V6ZM3 16.06V18c0 .414.336.75.75.75h16.5A.75.75 0 0 0 21 18v-1.94l-2.69-2.689a1.5 1.5 0 0 0-2.12 0l-.88.879.97.97a.75.75 0 1 1-1.06 1.06l-5.16-5.159a1.5 1.5 0 0 0-2.12 0L3 16.061Zm10.125-7.81a1.125 1.125 0 1 1 2.25 0 1.125 1.125 0 0 1-2.25 0Z' clip-rule='evenodd'/%3E%3C/svg%3E") !important;
      mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23000'%3E%3Cpath fill-rule='evenodd' d='M1.5 6a2.25 2.25 0 0 1 2.25-2.25h16.5A2.25 2.25 0 0 1 22.5 6v12a2.25 2.25 0 0 1-2.25 2.25H3.75A2.25 2.25 0 0 1 1.5 18V6ZM3 16.06V18c0 .414.336.75.75.75h16.5A.75.75 0 0 0 21 18v-1.94l-2.69-2.689a1.5 1.5 0 0 0-2.12 0l-.88.879.97.97a.75.75 0 1 1-1.06 1.06l-5.16-5.159a1.5 1.5 0 0 0-2.12 0L3 16.061Zm10.125-7.81a1.125 1.125 0 1 1 2.25 0 1.125 1.125 0 0 1-2.25 0Z' clip-rule='evenodd'/%3E%3C/svg%3E") !important;
    }
  </style>
  <!-- MM_GALLERY_ICON_END -->`;

  const markerRe = /<!-- MM_GALLERY_ICON_START -->[\s\S]*?<!-- MM_GALLERY_ICON_END -->/m;
  for (const fullPath of htmlFiles) {
    let html = fs.readFileSync(fullPath, "utf8");
    const orig = html;
    if (markerRe.test(html)) {
      html = html.replace(markerRe, () => iconCssBlock);
    } else if (/<\/body>/i.test(html)) {
      html = html.replace(/<\/body>/i, () => `  ${iconCssBlock}\n</body>`);
    }
    if (html !== orig) {
      fs.writeFileSync(fullPath, html, "utf8");
    }
  }
}

function buildPhotoGallery(rootDir, siteUrl, records) {
  const allItems = collectGalleryItems(rootDir, records);

  const dataDir = path.join(rootDir, "data");
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(
    path.join(dataDir, "gallery.json"),
    JSON.stringify({ updatedAt: new Date().toISOString(), count: allItems.length, items: allItems }, null, 2),
    "utf8"
  );

  const galleryDir = path.join(rootDir, "gallery");
  if (!fs.existsSync(galleryDir)) fs.mkdirSync(galleryDir, { recursive: true });
  fs.writeFileSync(
    path.join(galleryDir, "index.html"),
    renderGalleryPageHtml(siteUrl, allItems),
    "utf8"
  );

  const rssCount = buildGalleryRssFeed(rootDir, siteUrl, allItems);
  injectHomeGallerySection(rootDir, siteUrl, allItems);
  const navUpdated = injectGalleryNavLinkAcrossPages(rootDir);
  console.log(`Photo Gallery generated: ${allItems.length} photos in /gallery/ & data/gallery.json, ${rssCount} items in gallery-rss.xml, 8-card Home section injected, Gallery menu synced on ${navUpdated} pages.`);
  return allItems;
}

function syncGalleryMeta(rootDir, siteUrl, galleryItems) {
  const count = Array.isArray(galleryItems) ? galleryItems.length : 0;

  /* 1. सभी पेजों पर गैलरी मेनू का सुनहरा वेक्टर आइकन जोड़ना */
  injectGalleryNavIconCssAcrossPages(rootDir);

  /* 2. search-index.json में /gallery/ जोड़ना */
  const searchPath = path.join(rootDir, "data", "search-index.json");
  if (fs.existsSync(searchPath)) {
    try {
      const data = JSON.parse(fs.readFileSync(searchPath, "utf8"));
      if (data && Array.isArray(data.items)) {
        data.items = data.items.filter((it) => it && it.url !== "/gallery/");
        data.items.push({
          type: "page",
          title: `फ़ोटो गैलरी (${count} चित्र) — मानस मनुज`,
          titleEn: `Photo Gallery (${count} Photos) — Manas Manuj`,
          url: "/gallery/",
          category: "फ़ोटो गैलरी",
          excerpt: "पुस्तकों के आवरण एवं पौराणिक-वैदिक विज्ञान चित्रों की आधिकारिक गैलरी।",
          body: "फ़ोटो गैलरी photo gallery images chitra shivshakti tridev gatha sanatan gaurav gatha navdurga",
          roman: "photo gallery images pictures chitra tasveer shivshakti tridev gatha sanatan gaurav gatha",
          image: (galleryItems && galleryItems[0] && galleryItems[0].src) || "/images/shivshakti-front.jpg",
          date: ""
        });
        fs.writeFileSync(searchPath, JSON.stringify(data, null, 2), "utf8");
      }
    } catch (e) {}
  }

  /* 3. llms.txt में /gallery/ और /gallery-rss.xml जोड़ना */
  const llmsPath = path.join(rootDir, "llms.txt");
  if (fs.existsSync(llmsPath)) {
    let txt = fs.readFileSync(llmsPath, "utf8");
    const galleryLine = `- [फ़ोटो गैलरी (Photo Gallery)](${siteUrl}/gallery/): पुस्तकों एवं पौराणिक-वैदिक चित्रों के ${count} चित्रों का आधिकारिक दृश्य संग्रह।`;
    const galleryRssLine = `- [Photo Gallery RSS Feed](${siteUrl}/gallery-rss.xml): फ़ोटो गैलरी एवं सोशल ऑटो-पब्लिश हेतु स्वचालित चित्र फ़ीड।`;

    if (!txt.includes(`${siteUrl}/gallery/`)) {
      const reviewsAnchor = `- [पाठक समीक्षाएँ (Reader Reviews)](${siteUrl}/reviews/)`;
      if (txt.includes(reviewsAnchor)) {
        txt = txt.replace(
          new RegExp(`(${reviewsAnchor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^\\n]*)`),
          `$1\n${galleryLine}`
        );
      } else {
        txt = `${txt.trimEnd()}\n${galleryLine}\n`;
      }
    }

    if (!txt.includes(`${siteUrl}/gallery-rss.xml`)) {
      const rssAnchor = `- [RSS Feed](${siteUrl}/rss.xml)`;
      if (txt.includes(rssAnchor)) {
        txt = txt.replace(
          new RegExp(`(${rssAnchor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^\\n]*)`),
          `$1\n${galleryRssLine}`
        );
      } else {
        txt = `${txt.trimEnd()}\n${galleryRssLine}\n`;
      }
    }

    fs.writeFileSync(llmsPath, txt, "utf8");
  }
}

module.exports = { buildPhotoGallery, syncGalleryMeta };
