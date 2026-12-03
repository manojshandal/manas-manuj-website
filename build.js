const fs = require("fs");
const path = require("path");

const SITE_URL = "https://manasmanuj.in";
const ROOT_DIR = __dirname;
const CONTENT_ARTICLES_DIR = path.join(ROOT_DIR, "content", "articles");
const ARTICLES_JSON = path.join(ROOT_DIR, "data", "articles.json");
const ARTICLES_DIR = path.join(ROOT_DIR, "articles");

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeXml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function cleanSlugBase(rawSlug) {
  return String(rawSlug || "")
    .toLowerCase()
    .trim()
    .replace(/\.html$/i, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function makeSlug(rawSlug, idx) {
  const clean = cleanSlugBase(rawSlug);
  return clean ? `${clean}.html` : `article-${idx + 1}.html`;
}

function normalizeArticleFileName(art, idx) {
  if (art.legacyFile && art.legacyFile.trim()) {
    return art.legacyFile.trim();
  }
  return makeSlug(art.slug, idx);
}

function normalizeAssetRelPath(rawPath) {
  const p = String(rawPath || "").trim();
  if (!p) return "";
  if (/^https?:\/\//i.test(p)) return p;
  if (p.startsWith("../")) return p;
  return `../${p.replace(/^\/+/, "").replace(/^\.\//, "")}`;
}

function normalizeAssetAbsUrl(rawPath) {
  const p = String(rawPath || "").trim();
  if (!p) return `${SITE_URL}/images/logo.png`;
  if (/^https?:\/\//i.test(p)) return p;
  return `${SITE_URL}/${p.replace(/^\/+/, "").replace(/^\.\//, "")}`;
}

function isArticlePublished(art) {
  if (!art || typeof art !== "object") return false;
  const statusStr = String(art.status || "").toLowerCase();
  if (
    statusStr.includes("पेंडिंग") ||
    statusStr.includes("unpublished") ||
    statusStr.includes("draft")
  ) {
    return false;
  }
  if (art.published === false) return false;
  return true;
}

function calculateReadTime(art) {
  const rawText = `${art.title || ""} ${art.excerpt || ""} ${art.body || ""}`
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~-]/g, " ")
    .trim();
  const words = rawText ? rawText.split(/\s+/).filter(Boolean).length : 0;
  if (words < 40) {
    return art.readTime && String(art.readTime).trim()
      ? String(art.readTime).trim()
      : "4 मिनट";
  }
  const mins = Math.max(2, Math.ceil(words / 175));
  return `${mins} मिनट`;
}

function getDateSortValue(art, sourceName) {
  const rawDate = String(art.date || "").trim();
  if (rawDate) {
    const parsed = Date.parse(rawDate.replace(" ", "T"));
    if (!Number.isNaN(parsed)) return parsed;
  }
  const match = String(sourceName || "").match(/^(\d{4}-\d{2}-\d{2})(?:-(\d{2})(\d{2}))?/);
  if (match) {
    const iso = match[2] ? `${match[1]}T${match[2]}:${match[3]}:00` : `${match[1]}T00:00:00`;
    const parsed = Date.parse(iso);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

// केवल अंग्रेज़ी अक्षरों वाले ब्रैकेट को चिह्नित करना (हिंदी/संस्कृत संदर्भ सुरक्षित रहेंगे)
function wrapEnglishBrackets(escapedText) {
  return escapedText.replace(/(\s*)\(([^()]+)\)/g, (fullMatch, space, inner) => {
    const hasLatin = /[A-Za-z]/.test(inner);
    const hasDevanagari = /[\u0900-\u097F]/.test(inner);
    if (hasLatin && !hasDevanagari) {
      return `<span class="en-bracket-term notranslate" translate="no">${space}(${inner})</span>`;
    }
    return fullMatch;
  });
}

function formatInline(text, options = {}) {
  const links = [];
  const withPlaceholders = String(text || "").replace(
    /\[([^\]]+)\]\(([^)\s]+)\)/g,
    (_, label, url) => {
      const idx = links.length;
      const safeUrl = escapeHtml(url.trim());
      const isExternal = /^https?:\/\//i.test(url.trim());
      const targetAttr = isExternal ? ' target="_blank" rel="noopener noreferrer"' : "";
      links.push(
        `<a href="${safeUrl}"${targetAttr} class="article-inline-link">${escapeHtml(label)}</a>`
      );
      return `@@MMLINK_${idx}@@`;
    }
  );

  let html = escapeHtml(withPlaceholders);

  if (!options.skipBracketWrap) {
    html = wrapEnglishBrackets(html);
  }

  html = html
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, "$1<em>$2</em>");

  links.forEach((anchor, idx) => {
    html = html.replace(`@@MMLINK_${idx}@@`, anchor);
  });

  return html;
}

function markdownToHtml(md, isPoetry = false) {
  const lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
  const html = [];
  let inUl = false;
  let inOl = false;
  let quoteLines = [];

  function closeLists() {
    if (inUl) {
      html.push("</ul>");
      inUl = false;
    }
    if (inOl) {
      html.push("</ol>");
      inOl = false;
    }
  }

  function flushQuote() {
    if (quoteLines.length === 0) return;
    const content = quoteLines
      .map((l) => (l === "" ? "" : formatInline(l, { skipBracketWrap: true })))
      .join("<br />");
    html.push(
      `<blockquote class="article-verse-box notranslate" translate="no">${content}</blockquote>`
    );
    quoteLines = [];
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (line.startsWith(">")) {
      closeLists();
      quoteLines.push(line.replace(/^>\s?/, ""));
      continue;
    } else {
      flushQuote();
    }

    if (!line) {
      closeLists();
      continue;
    }

    // लेख के बीच की तस्वीर: ![कैप्शन या विवरण](पथ "वैकल्पिक शीर्षक")
    const imgMatch = line.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/);
    if (imgMatch) {
      closeLists();
      const altText = (imgMatch[1] || "").trim();
      const imgSrc = normalizeAssetRelPath(imgMatch[2]);
      const titleCaption = (imgMatch[3] || "").trim();
      const caption = titleCaption || altText;
      html.push(
        `<figure class="article-visual-figure">` +
          `<img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(altText || "लेख चित्र")}" loading="lazy" />` +
          (caption ? `<figcaption class="article-visual-caption">${formatInline(caption, { skipBracketWrap: isPoetry })}</figcaption>` : "") +
        `</figure>`
      );
      continue;
    }

    if (/^[-*_]{3,}$/.test(line)) {
      closeLists();
      html.push('<hr class="article-hr" />');
      continue;
    }

    if (line.startsWith("### ")) {
      closeLists();
      html.push(`<h3>${formatInline(line.slice(4), { skipBracketWrap: isPoetry })}</h3>`);
    } else if (line.startsWith("## ")) {
      closeLists();
      html.push(`<h2>${formatInline(line.slice(3), { skipBracketWrap: isPoetry })}</h2>`);
    } else if (line.startsWith("# ")) {
      closeLists();
      html.push(`<h2>${formatInline(line.slice(2), { skipBracketWrap: isPoetry })}</h2>`);
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      if (inOl) {
        html.push("</ol>");
        inOl = false;
      }
      if (!inUl) {
        html.push('<ul class="article-list">');
        inUl = true;
      }
      html.push(`<li>${formatInline(line.slice(2), { skipBracketWrap: isPoetry })}</li>`);
    } else if (/^\d+\.\s+/.test(line)) {
      if (inUl) {
        html.push("</ul>");
        inUl = false;
      }
      if (!inOl) {
        html.push('<ol class="article-list">');
        inOl = true;
      }
      html.push(
        `<li>${formatInline(line.replace(/^\d+\.\s+/, ""), { skipBracketWrap: isPoetry })}</li>`
      );
    } else {
      closeLists();
      html.push(`<p>${formatInline(line, { skipBracketWrap: isPoetry })}</p>`);
    }
  }

  flushQuote();
  closeLists();
  return html.join("\n      ");
}

function getBookCtaConfig(relatedBook) {
  const key = String(relatedBook || "शिवशक्ति त्रिदेव गाथा").trim();
  if (key === "कोई नहीं" || key.toLowerCase() === "none") {
    return null;
  }

  const shivshaktiBook = {
    badgeHi: "संबंधित प्रकाशित कृति • भारतीय साहित्य संग्रह",
    badgeEn: "Related Published Work • Bhartiya Sahitya Sangrah",
    titleHi: "शिवशक्ति त्रिदेव गाथा",
    titleEn: "ShivShakti Tridev Gatha",
    descHi:
      "महा-मंगलाचरण एवं 6 खंडों (109 अध्याय) में रचित यह काव्य ग्रंथ श्लोक, दोहा-चौपाई और सरल हिंदी भावार्थ में सृष्टि, आदिशक्ति तथा त्रिदेवों की एकता प्रस्तुत करता है।",
    descEn:
      "Structured across 6 Khands (109 Chapters), this poetic treatise presents cosmic creation, Adishakti, and the unity of the Tridev in Shlokas, Doha-Chaupai verses, and lucid Hindi commentary.",
    img: "../images/shivshakti-front.jpg",
    detailUrl: "../books/shivshakti-tridev-gatha.html",
    orderUrl: "../index.html#direct-order",
    detailBtnHi: "पुस्तक का विवरण पढ़ें →",
    detailBtnEn: "Read Book Details →",
    orderBtnHi: "ऑटोग्राफ कॉपी खरीदें (₹720)",
    orderBtnEn: "Order Autographed Copy (₹720)"
  };

  const sggPart1 = {
    badgeHi: "आगामी त्रयी • भाग 1",
    badgeEn: "Upcoming Trilogy • Volume 1",
    titleHi: "सनातन गौरव गाथा — भाग 1: ब्रह्मांड, चेतना और संस्कृति",
    titleEn: "Sanatan Gaurav Gatha — Vol. 1: Cosmos, Consciousness & Culture",
    descHi:
      "महाशून्य, नाद-ब्रह्म, बहु-ब्रह्मांड (Multiverse), 14 लोकों और वैदिक काल-गणना का आधुनिक विज्ञान के साथ तार्किक समन्वय।",
    descEn:
      "A logical synthesis of Vedic cosmology, Nada-Brahma, Multiverse concepts, the 14 Lokas, and cyclical timekeeping with modern science.",
    img: "../images/sanatan-gaurav-gatha-part-1.png",
    detailUrl: "../books/sanatan-gaurav-gatha.html",
    orderUrl: "../index.html#direct-order",
    detailBtnHi: "भाग 1 की विषय-संरचना देखें →",
    detailBtnEn: "View Volume 1 Blueprint →",
    orderBtnHi: "अग्रिम बुकिंग / सूचना पाएँ",
    orderBtnEn: "Pre-Book / Get Alert"
  };

  const sggPart2 = {
    badgeHi: "आगामी त्रयी • भाग 2",
    badgeEn: "Upcoming Trilogy • Volume 2",
    titleHi: "सनातन गौरव गाथा — भाग 2: वैदिक विज्ञान, तकनीक और आयुर्वेद",
    titleEn: "Sanatan Gaurav Gatha — Vol. 2: Vedic Science, Technology & Ayurveda",
    descHi:
      "मंदिर वास्तुकला, महर्षि कणाद का परमाणु दर्शन, प्राचीन चिकित्सा (चरक-सुश्रुत), वैदिक गणित और भारतीय तकनीक की प्रामाणिक खोज।",
    descEn:
      "An evidence-oriented exploration of temple engineering, Maharshi Kanada's atomic theory, Ayurveda and surgery, Vedic mathematics, and ancient Indian technology.",
    img: "../images/sanatan-gaurav-gatha-part-2.png",
    detailUrl: "../books/sanatan-gaurav-gatha.html",
    orderUrl: "../index.html#direct-order",
    detailBtnHi: "भाग 2 की विषय-संरचना देखें →",
    detailBtnEn: "View Volume 2 Blueprint →",
    orderBtnHi: "अग्रिम बुकिंग / सूचना पाएँ",
    orderBtnEn: "Pre-Book / Get Alert"
  };

  const sggPart3 = {
    badgeHi: "आगामी त्रयी • भाग 3",
    badgeEn: "Upcoming Trilogy • Volume 3",
    titleHi: "सनातन गौरव गाथा — भाग 3: इतिहास, योग और विश्वगुरु भारत",
    titleEn: "Sanatan Gaurav Gatha — Vol. 3: History, Yoga & Vishwaguru Bharat",
    descHi:
      "भारतीय ज्ञान परंपरा, योग-मनोविज्ञान, पर्यावरण-दर्शन और वैश्विक संस्कृति में सनातन भारत के कालजयी योगदान का विमर्श।",
    descEn:
      "Reflections on Indian Knowledge Systems, Yoga psychology, ecological philosophy, and India's timeless contribution to global civilization.",
    img: "../images/sanatan-gaurav-gatha-part-3.png",
    detailUrl: "../books/sanatan-gaurav-gatha.html",
    orderUrl: "../index.html#direct-order",
    detailBtnHi: "भाग 3 की विषय-संरचना देखें →",
    detailBtnEn: "View Volume 3 Blueprint →",
    orderBtnHi: "अग्रिम बुकिंग / सूचना पाएँ",
    orderBtnEn: "Pre-Book / Get Alert"
  };

  if (key.includes("भाग 1")) return sggPart1;
  if (key.includes("भाग 2")) return sggPart2;
  if (key.includes("भाग 3")) return sggPart3;
  return shivshaktiBook;
}

function renderBookCtaHtml(relatedBook) {
  const book = getBookCtaConfig(relatedBook);
  if (!book) return "";

  return `
      <div class="article-book-cta">
        <div class="article-book-cta-cover">
          <a href="${escapeHtml(book.detailUrl)}">
            <img src="${escapeHtml(book.img)}" alt="${escapeHtml(book.titleHi)}" loading="lazy" />
          </a>
        </div>
        <div class="article-book-cta-content">
          <div class="sacred-badge" style="margin-bottom:0.55rem;" data-hi="${escapeHtml(book.badgeHi)}" data-en="${escapeHtml(book.badgeEn)}">${escapeHtml(book.badgeHi)}</div>
          <h3 style="margin:0.2rem 0 0.55rem;" data-hi="${escapeHtml(book.titleHi)}" data-en="${escapeHtml(book.titleEn)}">${escapeHtml(book.titleHi)}</h3>
          <p style="color:var(--text-muted); margin-bottom:1.15rem;" data-hi="${escapeHtml(book.descHi)}" data-en="${escapeHtml(book.descEn)}">${escapeHtml(book.descHi)}</p>
          <div class="article-book-cta-actions">
            <a href="${escapeHtml(book.orderUrl)}" class="btn btn-primary" data-hi="${escapeHtml(book.orderBtnHi)}" data-en="${escapeHtml(book.orderBtnEn)}">${escapeHtml(book.orderBtnHi)}</a>
            <a href="${escapeHtml(book.detailUrl)}" class="btn btn-outline" data-hi="${escapeHtml(book.detailBtnHi)}" data-en="${escapeHtml(book.detailBtnEn)}">${escapeHtml(book.detailBtnHi)}</a>
          </div>
        </div>
      </div>`;
}

function renderSeriesNavHtml(seriesLink) {
  if (!seriesLink || (!seriesLink.prev && !seriesLink.next)) return "";

  const prevHtml = seriesLink.prev
    ? `<a href="${escapeHtml(seriesLink.prev.fileName)}" class="series-nav-card series-nav-prev">
         <span class="series-nav-label" data-hi="← पिछला भाग पढ़ें" data-en="← Read Previous Part">← पिछला भाग पढ़ें</span>
         <strong class="series-nav-title">${escapeHtml(seriesLink.prev.title)}</strong>
       </a>`
    : `<div class="series-nav-spacer"></div>`;

  const nextHtml = seriesLink.next
    ? `<a href="${escapeHtml(seriesLink.next.fileName)}" class="series-nav-card series-nav-next">
         <span class="series-nav-label" data-hi="अगला भाग पढ़ें →" data-en="Read Next Part →">अगला भाग पढ़ें →</span>
         <strong class="series-nav-title">${escapeHtml(seriesLink.next.title)}</strong>
       </a>`
    : `<div class="series-nav-spacer"></div>`;

  return `
      <nav class="article-series-nav" aria-label="श्रृंखला के अन्य भाग">
        <div class="series-nav-heading" data-hi="✦ इस श्रृंखला के अन्य भाग ✦" data-en="✦ Other Parts in This Series ✦">✦ इस श्रृंखला के अन्य भाग ✦</div>
        <div class="series-nav-grid">
          ${prevHtml}
          ${nextHtml}
        </div>
      </nav>`;
}

function renderArticlePage(art, fileName, seriesLink, readTime) {
  const title = art.title || "साहित्यिक लेख";
  const category = art.category || "साहित्यिक चिंतन";
  const excerpt = art.excerpt || title;
  const isPoetry = art.is_poetry === true;
  const coverRel = normalizeAssetRelPath(art.cover_image);
  const ogImageUrl = normalizeAssetAbsUrl(art.cover_image);
  const bodyHtml = markdownToHtml(art.body || art.excerpt || "", isPoetry);
  const canonicalUrl = `${SITE_URL}/articles/${fileName}`;
  const seriesNavHtml = renderSeriesNavHtml(seriesLink);
  const bookCtaHtml = renderBookCtaHtml(art.related_book);

  const coverHtml = coverRel
    ? `
      <figure class="article-cover-figure">
        <img src="${escapeHtml(coverRel)}" alt="${escapeHtml(title)}" />
      </figure>`
    : "";

  const poetryNoticeHtml = isPoetry
    ? `
      <div class="poetry-lang-note" data-hi="✦ यह काव्य रचना अपनी मूल हिंदी/संस्कृत लय और छंद में सुरक्षित रखी गई है।" data-en="✦ This poetic composition is preserved in its original Hindi/Sanskrit rhythm and meter.">
        ✦ यह काव्य रचना अपनी मूल हिंदी/संस्कृत लय और छंद में सुरक्षित रखी गई है।
      </div>`
    : "";

  const bodyWrapAttrs = isPoetry
    ? 'class="article-body article-poetry-body notranslate" translate="no"'
    : 'class="article-body"';

  const schemaData = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Article",
    headline: title,
    description: excerpt,
    image: [ogImageUrl],
    inLanguage: "hi",
    author: {
      "@type": "Person",
      name: "मानस मनुज (Manas Manuj)",
      url: SITE_URL
    },
    publisher: {
      "@type": "Organization",
      name: "मानस मनुज",
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/images/logo.png`
      }
    },
    mainEntityOfPage: canonicalUrl
  }).replace(/<\//g, "<\\/");

  return `<!DOCTYPE html>
<html lang="hi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)} | मानस मनुज • लेखक एवं शोधकर्ता</title>

  <!-- Favicon -->
  <link rel="icon" type="image/png" href="../images/logo.png" />
  <link rel="apple-touch-icon" href="../images/logo.png" />
  <meta name="theme-color" content="#5E1419" />

  <meta name="description" content="${escapeHtml(excerpt)}" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />

  <!-- Open Graph & Twitter (WhatsApp / Facebook / X Share) -->
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${escapeHtml(title)} | मानस मनुज" />
  <meta property="og:description" content="${escapeHtml(excerpt)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:image" content="${escapeHtml(ogImageUrl)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)} | मानस मनुज" />
  <meta name="twitter:description" content="${escapeHtml(excerpt)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Noto+Serif+Devanagari:wght@500;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../css/style.css" />
  <style>
    .brand-title.brand-with-logo { display:inline-flex; flex-direction:row; align-items:center; gap:0.65rem; }
    .brand-logo-img { width:44px; height:44px; border-radius:10px; object-fit:cover; border:1.5px solid #C89B3C; background:#430C10; flex-shrink:0; display:block; }
    .brand-text-wrap { display:flex; flex-direction:column; line-height:1.25; }
    @media (max-width:640px) { .brand-logo-img { width:38px; height:38px; border-radius:8px; } }
  </style>
  <script type="application/ld+json">${schemaData}</script>
</head>
<body>

  <header>
    <div class="nav-container">
      <a href="../index.html" class="brand-title brand-with-logo">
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
          <li><a href="../index.html" data-hi="मुख्य पृष्ठ" data-en="Home">मुख्य पृष्ठ</a></li>
          <li><a href="../index.html#about" data-hi="लेखक परिचय" data-en="About">लेखक परिचय</a></li>
          <li><a href="../index.html#books" data-hi="पुस्तकें" data-en="Books">पुस्तकें</a></li>
          <li><a href="index.html" class="active" data-hi="लेख" data-en="Articles">लेख</a></li>
          <li><a href="../videos/index.html" data-hi="वीडियो" data-en="Videos">वीडियो</a></li>
          <li><a href="../podcast/index.html" data-hi="पॉडकास्ट" data-en="Podcast">पॉडकास्ट</a></li>
          <li><a href="../reviews/index.html" data-hi="समीक्षाएँ" data-en="Reviews">समीक्षाएँ</a></li>
          <li><a href="../contact/index.html" class="nav-contact-btn" data-hi="संपर्क करें" data-en="Contact Us">संपर्क करें</a></li>
        </ul>
      </nav>
    </div>
  </header>

  <section>
    <p style="margin-bottom:1.2rem;">
      <a href="index.html" style="color:var(--maroon); font-weight:600;" data-hi="← सभी लेखों पर वापस जाएँ" data-en="← Back to All Articles">← सभी लेखों पर वापस जाएँ</a>
    </p>

    <article class="card about-bio article-detail-card" style="max-width:860px; margin:auto;">
      <span class="book-badge">${escapeHtml(category)} • पढ़ने का समय: ${escapeHtml(readTime)}</span>
      <h1 style="font-size:clamp(1.65rem, 3.4vw, 2.25rem); margin:0.4rem 0 0.7rem; line-height:1.35;">${escapeHtml(title)}</h1>
      <p style="font-size:0.92rem; color:var(--text-muted); border-bottom:1px solid rgba(122,28,28,0.12); padding-bottom:0.9rem; margin-bottom:1.3rem;">
        <span data-hi="लेखक:" data-en="Author:">लेखक:</span> <strong data-hi="मानस मनुज" data-en="Manas Manuj">मानस मनुज</strong> • <span data-hi="श्रेणी:" data-en="Category:">श्रेणी:</span> ${escapeHtml(category)}
      </p>
      ${coverHtml}
      ${poetryNoticeHtml}

      <div ${bodyWrapAttrs}>
      ${bodyHtml}
      </div>
      ${seriesNavHtml}
      ${bookCtaHtml}
    </article>
  </section>

  <footer>
    <div class="brand-title" style="font-size:1.35rem;" data-hi="मानस मनुज • लेखक एवं शोधकर्ता" data-en="Manas Manuj • Author & Researcher">मानस मनुज • लेखक एवं शोधकर्ता</div>
    <div class="footer-links">
      <a href="https://www.youtube.com/@ManasManuj" target="_blank" rel="noopener noreferrer">YouTube</a>
      <a href="https://www.facebook.com/manasmanuj" target="_blank" rel="noopener noreferrer">Facebook</a>
      <a href="https://www.instagram.com/manasmanuj/" target="_blank" rel="noopener noreferrer">Instagram</a>
      <a href="https://www.threads.com/@manasmanuj" target="_blank" rel="noopener noreferrer">Threads</a>
    </div>
    <div class="footer-links" style="margin-top:0.5rem;">
      <a href="../reviews/index.html" data-hi="पाठक समीक्षाएँ (Reviews)" data-en="Reader Reviews">पाठक समीक्षाएँ (Reviews)</a>
      <a href="../contact/index.html" data-hi="संपर्क करें (Contact Us)" data-en="Contact Us">संपर्क करें (Contact Us)</a>
    </div>
    <div class="footer-links" style="margin-top:0.4rem;">
      <a href="../legal/privacy-policy.html" data-hi="गोपनीयता नीति (Privacy Policy)" data-en="Privacy Policy">गोपनीयता नीति (Privacy Policy)</a>
      <a href="../legal/terms.html" data-hi="नियम एवं शर्तें (Terms)" data-en="Terms & Conditions">नियम एवं शर्तें (Terms)</a>
      <a href="../legal/disclaimer.html" data-hi="अस्वीकरण (Disclaimer)" data-en="Disclaimer">अस्वीकरण (Disclaimer)</a>
    </div>
    <p style="font-size:0.88rem; margin-top:0.8rem;" data-hi="© 2026 मानस मनुज। सर्वाधिकार सुरक्षित।" data-en="© 2026 Manas Manuj. All rights reserved.">© 2026 मानस मनुज। सर्वाधिकार सुरक्षित।</p>
  </footer>

  <script src="../js/main.js"></script>
</body>
</html>`;
}

function loadRawArticles() {
  if (fs.existsSync(CONTENT_ARTICLES_DIR)) {
    const files = fs
      .readdirSync(CONTENT_ARTICLES_DIR)
      .filter((f) => f.endsWith(".json"))
      .sort();

    if (files.length > 0) {
      return files.map((file) => {
        const raw = JSON.parse(
          fs.readFileSync(path.join(CONTENT_ARTICLES_DIR, file), "utf8")
        );
        return { art: raw, sourceName: file };
      });
    }
  }

  if (fs.existsSync(ARTICLES_JSON)) {
    const data = JSON.parse(fs.readFileSync(ARTICLES_JSON, "utf8"));
    const items = Array.isArray(data.items) ? data.items : [];
    return items.map((art, idx) => ({ art, sourceName: `legacy-${idx}` }));
  }

  return [];
}

function buildArticles() {
  const loaded = loadRawArticles();
  if (loaded.length === 0) return;

  // पेंडिंग (Unpublished) लेखों का HTML पेज सार्वजनिक न रहने दें
  loaded.forEach(({ art }, idx) => {
    if (!isArticlePublished(art)) {
      const fileName = normalizeArticleFileName(art, idx);
      if (fileName && fileName !== "index.html") {
        const draftOutPath = path.join(ARTICLES_DIR, fileName);
        if (fs.existsSync(draftOutPath)) {
          fs.unlinkSync(draftOutPath);
        }
      }
    }
  });

  // केवल प्रकाशित (Published) लेख चुनें और समय के अनुसार सबसे नया सबसे ऊपर रखें
  const published = loaded
    .filter(({ art }) => isArticlePublished(art) && art.title && art.title.trim())
    .sort((a, b) => {
      const diff = getDateSortValue(b.art, b.sourceName) - getDateSortValue(a.art, a.sourceName);
      return diff !== 0 ? diff : b.sourceName.localeCompare(a.sourceName);
    });

  const records = published.map(({ art }, idx) => {
    const fileName = normalizeArticleFileName(art, idx);
    const slugKey = cleanSlugBase(art.slug || fileName);
    const titleKey = String(art.title || "").trim().toLowerCase();
    const readTime = calculateReadTime(art);
    return { art, idx, fileName, slugKey, titleKey, readTime };
  });

  const seriesLinks = records.map(() => ({ prev: null, next: null }));

  records.forEach((rec, i) => {
    const rawPrev = String(rec.art.prev_article || "").trim();
    if (!rawPrev) return;

    const prevSlugCandidate = cleanSlugBase(rawPrev);
    const prevLower = rawPrev.toLowerCase();

    const prevIndex = records.findIndex((cand, j) => {
      if (j === i) return false;
      return (
        (prevSlugCandidate && cand.slugKey === prevSlugCandidate) ||
        cand.fileName.toLowerCase() === prevLower ||
        cand.titleKey === prevLower
      );
    });

    if (prevIndex !== -1) {
      const prevRec = records[prevIndex];
      seriesLinks[i].prev = {
        fileName: prevRec.fileName,
        title: prevRec.art.title || "पिछला भाग"
      };
      if (!seriesLinks[prevIndex].next) {
        seriesLinks[prevIndex].next = {
          fileName: rec.fileName,
          title: rec.art.title || "अगला भाग"
        };
      }
    }
  });

  records.forEach((rec, i) => {
    const outPath = path.join(ARTICLES_DIR, rec.fileName);
    const hasBody = Boolean(rec.art.body && String(rec.art.body).trim());
    if (!hasBody && fs.existsSync(outPath)) {
      return;
    }
    fs.writeFileSync(
      outPath,
      renderArticlePage(rec.art, rec.fileName, seriesLinks[i], rec.readTime),
      "utf8"
    );
  });

  // होम पेज और articles/index.html के लिए data/articles.json ऑटो-अपडेट करें
  const publicItems = records.map((rec) => ({
    title: rec.art.title || "",
    slug: rec.slugKey,
    category: rec.art.category || "साहित्यिक चिंतन",
    readTime: rec.readTime,
    cover_image: rec.art.cover_image || "",
    excerpt: rec.art.excerpt || "",
    is_series: rec.art.is_series === true,
    featured: rec.art.featured !== false,
    date: rec.art.date || ""
  }));

  fs.writeFileSync(
    ARTICLES_JSON,
    JSON.stringify({ items: publicItems }, null, 2),
    "utf8"
  );
}

function collectHtmlFiles(dir, list = []) {
  const skipDirs = new Set([
    ".git",
    "node_modules",
    "admin",
    "netlify",
    "functions",
    "css",
    "js",
    "images",
    "data",
    "content"
  ]);
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!skipDirs.has(entry.name)) {
        collectHtmlFiles(fullPath, list);
      }
    } else if (
      entry.isFile() &&
      entry.name.endsWith(".html") &&
      entry.name !== "404.html" &&
      !/^google[a-z0-9]+\.html$/i.test(entry.name)
    ) {
      list.push(fullPath);
    }
  }
  return list;
}

function buildSitemap() {
  const htmlFiles = collectHtmlFiles(ROOT_DIR);
  const today = new Date().toISOString().split("T")[0];

  const entries = htmlFiles.map((fullPath) => {
    const rel = path.relative(ROOT_DIR, fullPath).split(path.sep).join("/");
    let loc = `${SITE_URL}/${rel}`;
    let priority = "0.7";

    if (rel === "index.html") {
      loc = `${SITE_URL}/`;
      priority = "1.0";
    } else if (rel.endsWith("/index.html")) {
      loc = `${SITE_URL}/${rel.slice(0, -10)}`;
      priority = rel.startsWith("articles/") ? "0.9" : "0.8";
    } else if (rel.startsWith("books/")) {
      priority = "0.9";
    } else if (rel.startsWith("articles/")) {
      priority = "0.85";
    } else if (rel.startsWith("legal/")) {
      priority = "0.4";
    }

    return { loc: encodeURI(loc), lastmod: today, priority };
  });

  entries.sort((a, b) => Number(b.priority) - Number(a.priority) || a.loc.localeCompare(b.loc));

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map(
      (e) =>
        `  <url>\n    <loc>${escapeXml(e.loc)}</loc>\n    <lastmod>${e.lastmod}</lastmod>\n    <priority>${e.priority}</priority>\n  </url>`
    ),
    "</urlset>"
  ].join("\n");

  fs.writeFileSync(path.join(ROOT_DIR, "sitemap.xml"), xml, "utf8");
}

buildArticles();
buildSitemap();
console.log("Build complete: articles, data/articles.json, and sitemap.xml updated.");
