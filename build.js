const fs = require("fs");
const path = require("path");

const SITE_URL = "https://manasmanuj.in";
const GA_MEASUREMENT_ID = "G-LQLTQRS0X0";
const SUBSCRIBE_API_URL = "/api/subscribe";
const WHATSAPP_CHANNEL_URL = "https://whatsapp.com/channel/0029VbEsjGfKQuJNit5P151H";
const BOOK_SHIVSHAKTI_ISBN = "9781613018972";
const AUTHOR_SAME_AS = [
  `${SITE_URL}/`,
  "https://www.youtube.com/@ManasManuj",
  "https://www.facebook.com/manasmanuj",
  "https://www.instagram.com/manasmanuj/",
  "https://www.threads.com/@manasmanuj",
  WHATSAPP_CHANNEL_URL,
  "https://x.com/Manas_manuj",
  "https://www.pinterest.com/manasmanuj/",
  "https://www.linkedin.com/in/manasmanuj",
  "https://medium.com/@manasmanuj",
  "https://hi.quora.com/profile/Manas-Manuj",
  "https://www.quora.com/profile/Manas-Manuj",
  "https://www.goodreads.com/manasmanuj",
  "https://openlibrary.org/authors/OL17113939A/Manas_Manuj"
];
const BOOK_SHIVSHAKTI_SAME_AS = [
  "https://openlibrary.org/books/OL64072150M",
  "https://openlibrary.org/works/OL47284478W"
];
const CATEGORY_EN_MAP = {
  "सनातन दर्शन": "Sanatan Philosophy",
  "भारतीय ज्ञान परंपरा": "Indian Knowledge Systems",
  "साहित्यिक चिंतन": "Literary Reflections",
  "समकालीन चिंतन": "Contemporary Thought",
  "विविध": "Miscellaneous"
};
const WHATSAPP_ICON_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2zm5.8 14.01c-.24.68-1.41 1.3-1.95 1.38-.51.08-1.16.11-1.87-.12-.43-.14-.99-.32-1.7-.63-2.99-1.29-4.94-4.32-5.09-4.52-.15-.2-1.21-1.61-1.21-3.08 0-1.46.77-2.18 1.04-2.48.27-.3.59-.37.79-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.25.6.84 2.05.91 2.2.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.39-.45.52-.15.15-.3.31-.13.61.17.3.77 1.27 1.65 2.05 1.13 1.01 2.09 1.32 2.39 1.47.3.15.47.12.65-.07.17-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.35.08.12.08.72-.16 1.4z"/></svg>';

const SOCIAL_ICONS = {
  youtube: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/></svg>',
  whatsapp: WHATSAPP_ICON_SVG,
  facebook: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22.7 12.1A10.7 10.7 0 1 0 10.3 22.6v-7.5H7.6v-3h2.7V9.8c0-2.7 1.6-4.2 4-4.2 1.2 0 2.4.2 2.4.2v2.6h-1.4c-1.3 0-1.7.8-1.7 1.7v2h2.9l-.5 3h-2.4v7.5a10.7 10.7 0 0 0 9.1-10.5z"/></svg>',
  instagram: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.2c3.2 0 3.6 0 4.9.1 1.2.1 1.9.2 2.3.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1.1.4 2.3.1 1.3.1 1.6.1 4.9s0 3.6-.1 4.9c-.1 1.2-.2 1.9-.4 2.3-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1.1.4-2.3.4-1.3.1-1.6.1-4.9.1s-3.6 0-4.9-.1c-1.2-.1-1.9-.2-2.3-.4a3.9 3.9 0 0 1-1.4-.9 3.9 3.9 0 0 1-.9-1.4c-.2-.4-.4-1.1-.4-2.3-.1-1.3-.1-1.6-.1-4.9s0-3.6.1-4.9c.1-1.2.2-1.9.4-2.3.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1.1-.4 2.3-.4 1.3-.1 1.6-.1 4.9-.1M12 0C8.7 0 8.3 0 7 .1 5.7.1 4.8.3 4 .6c-.8.3-1.5.7-2.2 1.4A6 6 0 0 0 .6 4C.3 4.8.1 5.7.1 7 0 8.3 0 8.7 0 12s0 3.7.1 5c.1 1.3.2 2.2.5 3 .3.8.7 1.5 1.4 2.2.7.7 1.4 1.1 2.2 1.4.8.3 1.7.5 3 .5 1.3.1 1.7.1 5 .1s3.7 0 5-.1c1.3-.1 2.2-.2 3-.5.8-.3 1.5-.7 2.2-1.4.7-.7 1.1-1.4 1.4-2.2.3-.8.5-1.7.5-3 .1-1.3.1-1.7.1-5s0-3.7-.1-5c-.1-1.3-.2-2.2-.5-3-.3-.8-.7-1.5-1.4-2.2A6 6 0 0 0 20 .6c-.8-.3-1.7-.5-3-.5C15.7 0 15.3 0 12 0zm0 5.8a6.2 6.2 0 1 0 0 12.4 6.2 6.2 0 0 0 0-12.4zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.4-11.8a1.4 1.4 0 1 0 0 2.9 1.4 1.4 0 0 0 0-2.9z"/></svg>',
  threads: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.2 2C6.5 2 2.5 5.9 2.5 12s4 10 9.7 10c4.1 0 7.1-1.9 8.7-5.2l-1.9-.9c-1.2 2.6-3.5 4.1-6.8 4.1-4.5 0-7.5-3.1-7.5-8s3-8 7.5-8c4.4 0 7.2 2.7 7.2 7 0 2.1-.8 3.7-2.2 3.7-.8 0-1.3-.5-1.3-1.5V9.1h-2.1v1.2c-.6-.9-1.5-1.4-2.7-1.4-2.2 0-3.9 1.8-3.9 4.2s1.6 4.2 3.8 4.2c1.4 0 2.5-.6 3.1-1.6.4 1 1.4 1.6 2.7 1.6 2.7 0 4.5-2.3 4.5-5.7C21.6 5.8 17.8 2 12.2 2zm-.8 13.4c-1.2 0-2-.9-2-2.3s.8-2.3 2-2.3 2 .9 2 2.3-.8 2.3-2 2.3z"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>',
  pinterest: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2C6.48 2 2 6.48 2 12c0 4.24 2.65 7.86 6.39 9.29-.09-.78-.17-1.98.04-2.83.18-.77 1.22-5.17 1.22-5.17s-.31-.62-.31-1.54c0-1.45.84-2.53 1.88-2.53.89 0 1.32.67 1.32 1.47 0 .89-.57 2.23-.86 3.47-.25 1.04.52 1.88 1.54 1.88 1.85 0 3.27-1.95 3.27-4.76 0-2.49-1.79-4.23-4.34-4.23-2.96 0-4.7 2.22-4.7 4.51 0 .89.34 1.85.77 2.37.08.1.1.19.07.3-.08.33-.25 1.04-.29 1.18-.05.19-.15.23-.35.14-1.31-.61-2.13-2.52-2.13-4.06 0-3.31 2.4-6.35 6.93-6.35 3.64 0 6.47 2.59 6.47 6.06 0 3.62-2.28 6.53-5.44 6.53-1.06 0-2.06-.55-2.4-1.2l-.65 2.49c-.24.91-.88 2.05-1.31 2.75.99.31 2.04.47 3.13.47 5.52 0 10-4.48 10-10S17.52 2 12 2z"/></svg>',
  linkedin: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/></svg>',
  medium: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.8 6.8a5.2 5.2 0 1 0 0 10.4 5.2 5.2 0 0 0 0-10.4zm8.5.4c-1.5 0-2.6 2.1-2.6 4.8s1.1 4.8 2.6 4.8 2.6-2.1 2.6-4.8-1.1-4.8-2.6-4.8zm4.8.6c-.6 0-1 1.9-1 4.2s.4 4.2 1 4.2 1-1.9 1-4.2-.4-4.2-1-4.2z"/></svg>',
  quora: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11.2" cy="11" r="6.3"/><path d="M14.3 14.3l4.6 4.6"/></svg>',
  goodreads: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11.5" cy="9.8" r="4.2"/><path d="M15.7 5.6v9.4c0 2.7-1.7 4.2-4.4 4.2-1.9 0-3.3-.8-3.9-2"/></svg>',
  openlibrary: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11.25 4.533A9.707 9.707 0 0 0 6 3a9.735 9.735 0 0 0-3.25.555.75.75 0 0 0-.5.707v14.25a.75.75 0 0 0 1 .707A8.237 8.237 0 0 1 6 18.75c1.995 0 3.823.707 5.25 1.886V4.533ZM12.75 20.636A8.214 8.214 0 0 1 18 18.75c.966 0 1.89.166 2.75.47a.75.75 0 0 0 1-.708V4.262a.75.75 0 0 0-.5-.707A9.735 9.735 0 0 0 18 3a9.707 9.707 0 0 0-5.25 1.533v16.103Z"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 4h6v6H4V4zm10 0h6v6h-6V4zM4 14h6v6H4v-6zm10 0h6v6h-6v-6z"/></svg>'
};

const FOOTER_SOCIAL_PROFILES = [
  { labelHi: "YouTube", labelEn: "YouTube", url: "https://www.youtube.com/@ManasManuj", icon: "youtube" },
  { labelHi: "WhatsApp", labelEn: "WhatsApp", url: WHATSAPP_CHANNEL_URL, icon: "whatsapp" },
  { labelHi: "Facebook", labelEn: "Facebook", url: "https://www.facebook.com/manasmanuj", icon: "facebook" },
  { labelHi: "Instagram", labelEn: "Instagram", url: "https://www.instagram.com/manasmanuj/", icon: "instagram" },
  { labelHi: "Threads", labelEn: "Threads", url: "https://www.threads.com/@manasmanuj", icon: "threads" },
  { labelHi: "X (Twitter)", labelEn: "X (Twitter)", url: "https://x.com/Manas_manuj", icon: "x" },
  { labelHi: "Pinterest", labelEn: "Pinterest", url: "https://www.pinterest.com/manasmanuj/", icon: "pinterest" },
  { labelHi: "LinkedIn", labelEn: "LinkedIn", url: "https://www.linkedin.com/in/manasmanuj", icon: "linkedin" },
  { labelHi: "Medium", labelEn: "Medium", url: "https://medium.com/@manasmanuj", icon: "medium" },
  { labelHi: "Quora (हिंदी)", labelEn: "Quora (Hindi)", url: "https://hi.quora.com/profile/Manas-Manuj", icon: "quora" },
  { labelHi: "Quora (English)", labelEn: "Quora (English)", url: "https://www.quora.com/profile/Manas-Manuj", icon: "quora" },
  { labelHi: "Goodreads", labelEn: "Goodreads", url: "https://www.goodreads.com/manasmanuj", icon: "goodreads" },
  { labelHi: "Open Library", labelEn: "Open Library", url: "https://openlibrary.org/authors/OL17113939A/Manas_Manuj", icon: "openlibrary" }
];

const ROOT_DIR = __dirname;
const CONTENT_ARTICLES_DIR = path.join(ROOT_DIR, "content", "articles");
const CONTENT_BOOKS_DIR = path.join(ROOT_DIR, "content", "books");
const DATA_DIR = path.join(ROOT_DIR, "data");
const ARTICLES_JSON = path.join(DATA_DIR, "articles.json");
const SEARCH_INDEX_JSON = path.join(DATA_DIR, "search-index.json");
const ARTICLES_DIR = path.join(ROOT_DIR, "articles");
const EN_ARTICLES_DIR = path.join(ROOT_DIR, "en", "articles");

function translateCategoryEn(cat) {
  const clean = String(cat || "").trim();
  return CATEGORY_EN_MAP[clean] || clean || "Literary Reflections";
}

function isArticleEnglishPublished(art) {
  return Boolean(
    art &&
    art.en_published === true &&
    !art.en_skip &&
    String(art.title_en || "").trim() &&
    String(art.body_en || "").trim()
  );
}

function buildGa4HeadBlock() {
  return (
    `<!-- MM_GA4_START -->\n` +
    `  <link rel="preconnect" href="https://www.googletagmanager.com" crossorigin />\n` +
    `  <link rel="dns-prefetch" href="https://www.google-analytics.com" />\n` +
    `  <script async src="https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}"></script>\n` +
    `  <script>\n` +
    `    window.__gaInitialized = true;\n` +
    `    window.dataLayer = window.dataLayer || [];\n` +
    `    function gtag() { dataLayer.push(arguments); }\n` +
    `    window.gtag = gtag;\n` +
    `    gtag("js", new Date());\n` +
    `    gtag("config", "${GA_MEASUREMENT_ID}");\n` +
    `  </script>\n` +
    `  <!-- MM_GA4_END -->`
  );
}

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

function stripInvisible(str) {
  return String(str || "").replace(/[\u200B-\u200D\uFEFF]/g, "");
}

function formatSplitTitleHtml(rawTitle) {
  const full = String(rawTitle || "").trim();
  const match = full.match(/^([^:：]+)[:：]\s*(.+)$/);
  if (match) {
    const mainPart = match[1].trim();
    const subPart = match[2].trim();
    if (mainPart && subPart) {
      return (
        `<span class="title-main">${escapeHtml(mainPart)}</span>` +
        `<span class="title-sub">${escapeHtml(subPart)}</span>`
      );
    }
  }
  return escapeHtml(full);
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

function normalizeAssetRelPath(rawPath, relPrefix = "../") {
  const p = String(rawPath || "").trim();
  if (!p) return "";
  if (/^https?:\/\//i.test(p)) return p;
  const stripped = p.replace(/^(\.\.\/|\.\/|\/)+/, "");
  return `${relPrefix}${stripped}`;
}

function normalizeWebRootPath(rawPath) {
  const p = String(rawPath || "").trim();
  if (!p) return "";
  if (/^https?:\/\//i.test(p)) return p;
  return `/${p.replace(/^(\.\.\/|\.\/|\/)+/, "")}`;
}

function normalizeAssetAbsUrl(rawPath) {
  const p = String(rawPath || "").trim();
  if (!p) return `${SITE_URL}/images/author.jpg`;
  if (/^https?:\/\//i.test(p)) return p;
  return `${SITE_URL}/${p.replace(/^(\.\.\/|\.\/|\/)+/, "")}`;
}

function resolveOgImageMeta(rawPath) {
  const absUrl = normalizeAssetAbsUrl(rawPath);
  const siteImagesRe = /^https?:\/\/(?:www\.)?manasmanuj\.in\/(images\/(?!og\/)[^?#]+)$/i;
  const match = absUrl.match(siteImagesRe);
  if (match) {
    const rawRel = match[1];
    let decodedRel = rawRel;
    try {
      decodedRel = decodeURIComponent(rawRel);
    } catch (e) {}
    const subPath = decodedRel.replace(/^images\//i, "");
    const dotIdx = subPath.lastIndexOf(".");
    const relNoExt = dotIdx > 0 ? subPath.slice(0, dotIdx) : subPath;
    const ogDiskPath = path.join(ROOT_DIR, "images", "og", `${relNoExt}.jpg`);
    if (fs.existsSync(ogDiskPath)) {
      const ogWebRel = `images/og/${relNoExt}.jpg`
        .split("/")
        .map((seg) => encodeURIComponent(seg))
        .join("/");
      return {
        url: `${SITE_URL}/${ogWebRel}`,
        isOgCard: true,
        width: 1200,
        height: 630,
        type: "image/jpeg"
      };
    }
  }
  if (/^https?:\/\/(?:www\.)?manasmanuj\.in\/images\/og\/[^?#]+\.jpg$/i.test(absUrl)) {
    return {
      url: absUrl,
      isOgCard: true,
      width: 1200,
      height: 630,
      type: "image/jpeg"
    };
  }
  return {
    url: absUrl,
    isOgCard: false,
    width: null,
    height: null,
    type: ""
  };
}

function extractMetaContent(headHtml, attrName, attrVal) {
  const escapedVal = attrVal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re1 = new RegExp(`<meta\\b[^>]*\\b${attrName}\\s*=\\s*["']${escapedVal}["'][^>]*\\bcontent\\s*=\\s*(["'])([^"']*)\\1[^>]*>`, "i");
  const re2 = new RegExp(`<meta\\b[^>]*\\bcontent\\s*=\\s*(["'])([^"']*)\\1[^>]*\\b${attrName}\\s*=\\s*["']${escapedVal}["'][^>]*>`, "i");
  const m = headHtml.match(re1) || headHtml.match(re2);
  return m ? m[2].trim() : "";
}

function upsertMetaTag(headHtml, attrName, attrVal, contentVal) {
  const escapedVal = attrVal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const tagRe = new RegExp(`<meta\\b[^>]*\\b${attrName}\\s*=\\s*["']${escapedVal}["'][^>]*>`, "i");
  const newTag = `<meta ${attrName}="${attrVal}" content="${escapeHtml(contentVal)}" />`;
  if (tagRe.test(headHtml)) {
    return headHtml.replace(tagRe, () => newTag);
  }
  return headHtml.replace(/<\/head>/i, () => `  ${newTag}\n</head>`);
}

function extractYoutubeThumbAbs(rawUrl) {
  const m = String(rawUrl || "").match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/);
  return m ? `https://img.youtube.com/vi/${m[1]}/hqdefault.jpg` : "";
}

function stripMarkdownToPlain(md) {
  return stripInvisible(md)
    .replace(/\r\n/g, "\n")
    .replace(/^:::verse[^\n]*$/gim, " ")
    .replace(/^:::highlight[ \t]*/gim, " ")
    .replace(/^:::faq[ \t]*/gim, " ")
    .replace(/^:::$/gim, " ")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, " $1 ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, " $1 ")
    .replace(/[#>*_`~|-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripFaqMarkdown(md) {
  return stripInvisible(md)
    .replace(/\r\n/g, "\n")
    .replace(/^:::verse[^\n]*$/gim, " ")
    .replace(/^:::highlight[ \t]*/gim, " ")
    .replace(/^:::faq[ \t]*/gim, " ")
    .replace(/^:::$/gim, " ")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, " $1 ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/[*_`~]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const FAQ_Q_PREFIX_RE = /^(?:[-*•]\s+|[\d०-९]+[\.\)]\s+)?(?:\*{1,2}\s*)?(?:❓\s*)?(?:(?:प्रश्न|सवाल|Question)(?:\s*[\d०-९]+)?\s*[:：\-–—\.\)]|(?:प्रश्न|सवाल|Question)\s+[\d०-९]+(?=\s)|प्र\.(?:\s*[\d०-९]+)?(?:\s*[:：\-–—\.\)])?(?=\s|$)|प्र\s+[\d०-९]+\s*[:：\-–—\.\)]|प्र\s*[:：]|Q(?:\.|\s*[\d०-९]+)?\s*[:：\-–—\.\)]|Q[\d०-९]+(?=\s))\s*(?:\*{1,2}\s*)?/i;
const FAQ_A_PREFIX_RE = /^(?:[-*•]\s+)?(?:\*{1,2}\s*)?(?:(?:उत्तर|जवाब|Answer|Ans\.?)(?:\s*[\d०-९]+)?\s*[:：\-–—\.\)]|उ\.(?:\s*[\d०-९]+)?(?:\s*[:：\-–—\.\)])?(?=\s|$)|उ\s*[:：]|A(?:\.|\s*[\d०-९]+)?\s*[:：\-–—\.\)])\s*(?:\*{1,2}\s*)?/i;
const FAQ_INLINE_ANSWER_SPLIT_RE = /\s+(?:\*{1,2}\s*)?(?:(?:उत्तर|जवाब|Answer|Ans\.?)(?:\s*[\d०-९]+)?\s*[:：\-–—]|उ\.(?:\s*[\d०-९]+)?(?:\s*[:：\-–—])?|A\s*[:：])\s*(?:\*{1,2}\s*)?/i;

function formatDisplayFaqQuestion(str) {
  let s = stripInvisible(str).trim().replace(/^#{1,6}\s+/, "").trim();
  if (/^\*\*[^*]+\*\*$/.test(s)) {
    s = s.slice(2, -2).trim();
  }
  for (let i = 0; i < 3; i++) {
    const prev = s;
    s = s
      .replace(/^❓\s*/, "")
      .replace(FAQ_Q_PREFIX_RE, "")
      .replace(/^(?:[-*•]\s+|[\d०-९]+[\.\)\-–—:]\s+)/, "")
      .trim();
    if (/^\*\*[^*]+\*\*$/.test(s)) {
      s = s.slice(2, -2).trim();
    }
    if (s === prev) break;
  }
  return s;
}

function cleanFaqQuestion(str) {
  let s = stripFaqMarkdown(str);
  for (let i = 0; i < 3; i++) {
    const prev = s;
    s = s
      .replace(/^❓\s*/, "")
      .replace(FAQ_Q_PREFIX_RE, "")
      .replace(/^(?:[-*•]\s+|[\d०-९]+[\.\)\-–—:]\s+)/, "")
      .trim();
    if (s === prev) break;
  }
  return s;
}

function cleanFaqAnswer(str) {
  return stripFaqMarkdown(str)
    .replace(/^(?:[-*•]\s+)+/, "")
    .replace(FAQ_A_PREFIX_RE, "")
    .trim();
}

function stripRawAnswerPrefix(line) {
  return stripInvisible(line)
    .trim()
    .replace(FAQ_A_PREFIX_RE, "")
    .replace(/^\*{1,2}\s*/, "")
    .trim();
}

function parseFaqBlockLines(lines) {
  const pairs = [];
  let curQ = "";
  let curALines = [];

  const flush = () => {
    const displayQ = formatDisplayFaqQuestion(curQ);
    const schemaQ = cleanFaqQuestion(curQ) || displayQ;
    const cleanALines = curALines.map((l) => l.trim()).filter(Boolean);
    if (displayQ && cleanALines.length > 0) {
      pairs.push({
        displayQuestion: displayQ,
        question: schemaQ,
        answerLines: cleanALines
      });
    }
    curQ = "";
    curALines = [];
  };

  for (const rawLine of lines) {
    const line = stripInvisible(rawLine).trim();
    if (!line || /^[-*_]{3,}$/.test(line)) continue;

    if (/^#{1,6}\s+/.test(line)) {
      flush();
      curQ = line.replace(/^#{1,6}\s+/, "");
      continue;
    }

    if (FAQ_Q_PREFIX_RE.test(line)) {
      flush();
      const parts = line.split(FAQ_INLINE_ANSWER_SPLIT_RE);
      curQ = parts[0];
      if (parts.length > 1) {
        const ans = stripRawAnswerPrefix(parts.slice(1).join(" "));
        if (ans) curALines.push(ans);
      }
      continue;
    }

    if (FAQ_A_PREFIX_RE.test(line)) {
      if (curQ) {
        const ans = stripRawAnswerPrefix(line);
        if (ans) curALines.push(ans);
      }
      continue;
    }

    if (curQ && FAQ_INLINE_ANSWER_SPLIT_RE.test(line)) {
      const splitParts = line.split(FAQ_INLINE_ANSWER_SPLIT_RE);
      if (splitParts.length > 1) {
        const qTail = formatDisplayFaqQuestion(splitParts[0]);
        if (qTail) curQ = `${curQ} ${qTail}`.trim();
        const ansPart = stripRawAnswerPrefix(splitParts.slice(1).join(" "));
        if (ansPart) curALines.push(ansPart);
        continue;
      }
    }

    const looksLikeQuestion = /[?？]\s*(?:\*{1,2})?$/.test(line) && (!curQ || curALines.length > 0);
    if (looksLikeQuestion) {
      flush();
      curQ = line;
      continue;
    }

    if (curQ) {
      curALines.push(line);
    }
  }

  flush();
  return pairs;
}

function extractFaqItems(art) {
  const results = [];
  const seen = new Set();

  function addPair(rawQ, rawA) {
    const q = cleanFaqQuestion(rawQ);
    const a = cleanFaqAnswer(rawA);
    if (q.length < 5 || a.length < 10) return;
    const key = q.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    results.push({ question: q, answer: a });
  }

  if (art && Array.isArray(art.faqs)) {
    for (const item of art.faqs) {
      if (!item) continue;
      addPair(item.question || item.q || "", item.answer || item.a || "");
    }
    if (results.length > 0) return results.slice(0, 15);
  }

  const body = stripInvisible((art && art.body) || "").replace(/\r\n/g, "\n");
  if (!body.trim()) return [];

  const faqBlockRe = /^:::faq(?:[ \t]+[^\n]*)?\n([\s\S]*?)\n:::$/gim;
  let blockMatch;
  while ((blockMatch = faqBlockRe.exec(body)) !== null) {
    const pairs = parseFaqBlockLines(blockMatch[1].split("\n"));
    for (const p of pairs) {
      addPair(p.question, p.answerLines.join(" "));
    }
  }
  if (results.length > 0) return results.slice(0, 15);

  const lines = body.split("\n");
  const faqHeadingRe = /^(#{1,3})\s+.*(?:faq|frequently\s+asked|प्रश्नोत्तर|प्रश्न[\s\-–—]*(?:एवं|और|व)[\s\-–—]*उत्तर|अक्सर\s+पूछे\s+जाने\s+वाले\s+प्रश्न|प्रमुख\s+प्रश्न|पाठकों\s+(?:के|द्वारा\s+पूछे\s+गए)\s+प्रश्न|सामान्य\s+प्रश्न)/i;

  let faqStartIdx = -1;
  let faqHeadingLevel = 2;

  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].trim().match(faqHeadingRe);
    if (m) {
      faqStartIdx = i + 1;
      faqHeadingLevel = m[1].length;
    }
  }

  if (faqStartIdx !== -1) {
    const sectionLines = [];
    for (const rawLine of lines.slice(faqStartIdx)) {
      const line = rawLine.trim();
      const hm = line.match(/^(#{1,6})\s+/);
      if (hm && hm[1].length <= faqHeadingLevel) break;
      if (/^!\[/.test(line) || /^:::/.test(line)) continue;
      sectionLines.push(rawLine);
    }
    const pairs = parseFaqBlockLines(sectionLines);
    for (const p of pairs) {
      addPair(p.question, p.answerLines.join(" "));
    }
  } else {
    const fallbackItems = [];
    let curQ = "";
    let curALines = [];
    let hasExplicitAnswer = false;

    const flushFallback = () => {
      if (curQ && hasExplicitAnswer && curALines.length > 0) {
        const q = cleanFaqQuestion(curQ);
        const a = cleanFaqAnswer(curALines.join(" "));
        if (q.length >= 5 && a.length >= 10) {
          fallbackItems.push({ question: q, answer: a });
        }
      }
      curQ = "";
      curALines = [];
      hasExplicitAnswer = false;
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      if (/^#{1,6}\s+/.test(line) || /^[-*_]{3,}$/.test(line)) {
        flushFallback();
        continue;
      }
      if (FAQ_Q_PREFIX_RE.test(line)) {
        flushFallback();
        const parts = line.split(FAQ_INLINE_ANSWER_SPLIT_RE);
        curQ = parts[0];
        if (parts.length > 1) {
          hasExplicitAnswer = true;
          curALines.push(parts.slice(1).join(" "));
        }
      } else if (FAQ_A_PREFIX_RE.test(line) && curQ) {
        hasExplicitAnswer = true;
        curALines.push(line);
      } else if (curQ && hasExplicitAnswer) {
        curALines.push(line);
      }
    }
    flushFallback();

    if (fallbackItems.length >= 2) {
      for (const item of fallbackItems) addPair(item.question, item.answer);
    }
  }

  return results.slice(0, 15);
}

function isArticleDraft(art) {
  if (!art) return true;
  if (art.is_draft === true) return true;
  const st = String(art.status || "").toLowerCase();
  return st.includes("ड्राफ्ट") || st.includes("draft");
}

function extractPublishedMeta(art, sourceName) {
  const match = String(sourceName || "").match(/^(\d{4}-\d{2}-\d{2})(?:-(\d{2})(\d{2}))?/);
  if (match) {
    const iso = match[2]
      ? `${match[1]}T${match[2]}:${match[3]}:00+05:30`
      : `${match[1]}T00:00:00+05:30`;
    const ts = Date.parse(iso);
    return { sortVal: Number.isNaN(ts) ? 0 : ts, isoDate: iso, shortDate: match[1] };
  }
  const rawDate = String(art.date || "").trim();
  if (rawDate) {
    const iso = rawDate.includes("T") ? rawDate : rawDate.replace(" ", "T");
    const ts = Date.parse(iso);
    if (!Number.isNaN(ts)) {
      return { sortVal: ts, isoDate: new Date(ts).toISOString(), shortDate: rawDate.slice(0, 10) };
    }
  }
  const today = new Date().toISOString().split("T")[0];
  return { sortVal: 0, isoDate: `${today}T00:00:00+05:30`, shortDate: today };
}

function devanagariToRoman(input) {
  const vowels = {
    "अ": "a", "आ": "aa", "इ": "i", "ई": "i", "उ": "u", "ऊ": "u",
    "ऋ": "ri", "ॠ": "ri", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au",
    "ॐ": "Om", "ऑ": "o"
  };
  const consonants = {
    "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "ng",
    "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "ny",
    "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n",
    "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
    "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m",
    "य": "y", "र": "r", "ल": "l", "व": "v",
    "श": "sh", "ष": "sh", "स": "s", "ह": "h", "ळ": "l"
  };
  const nuktaMap = {
    "क": "q", "ख": "kh", "ग": "gh", "ज": "z", "ड": "r", "ढ": "rh", "फ": "f"
  };
  const matras = {
    "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u",
    "ृ": "ri", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॉ": "o"
  };
  const specials = {
    "ं": "m", "ँ": "n", "ः": "h", "ऽ": "'",
    "।": "|", "॥": "||",
    "०": "0", "१": "1", "२": "2", "३": "3", "४": "4",
    "५": "5", "६": "6", "७": "7", "८": "8", "९": "9"
  };

  const str = String(input || "");
  let out = "";

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const next = str[i + 1];

    if (consonants[ch]) {
      let base = consonants[ch];
      if (next === "़" && nuktaMap[ch]) {
        base = nuktaMap[ch];
        i++;
      }
      const after = str[i + 1];
      if (after === "्") {
        out += base;
        i++;
      } else if (matras[after]) {
        out += base + matras[after];
        i++;
      } else {
        out += base + "a";
      }
    } else if (vowels[ch]) {
      out += vowels[ch];
    } else if (specials[ch]) {
      out += specials[ch];
    } else if (ch === "़" || ch === "्") {
      // पहले से संसाधित
    } else {
      out += ch;
    }
  }

  return out
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^([a-z])/, (_, c) => c.toUpperCase());
}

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

function formatTocLabelHtml(rawText, isPoetry = false, isEn = false) {
  const plain = stripInvisible(rawText)
    .replace(/\[([^\]]+)\]\([^)\s]+\)/g, "$1")
    .replace(/[*_`~]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const escaped = escapeHtml(plain);
  return (isPoetry || isEn) ? escaped : wrapEnglishBrackets(escaped);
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
    html = html.replace(`@@MMLINK_${idx}@@`, () => anchor);
  });

  return html;
}

function renderVerseBoxHtml(lines) {
  const cleaned = lines.map((l) => String(l || "").trim());
  const nonEmpty = cleaned.filter(Boolean);
  if (nonEmpty.length === 0) return "";

  const originalHtml = cleaned
    .map((l) => (l === "" ? "" : formatInline(l, { skipBracketWrap: true })))
    .join("<br />");

  const hasDevanagari = /[\u0900-\u097F]/.test(nonEmpty.join(" "));
  if (!hasDevanagari) {
    return `<div class="article-verse-box notranslate" translate="no"><div class="verse-original">${originalHtml}</div></div>`;
  }

  const romanHtml = cleaned
    .map((l) => (l === "" ? "" : escapeHtml(devanagariToRoman(l.replace(/\*\*/g, "").replace(/\*/g, "")))))
    .join("<br />");

  return (
    `<div class="article-verse-box has-roman notranslate" translate="no">` +
      `<div class="verse-original">${originalHtml}</div>` +
      `<div class="verse-roman">` +
        `<span class="verse-roman-label">Transliteration</span>` +
        `<div class="verse-roman-text">${romanHtml}</div>` +
      `</div>` +
    `</div>`
  );
}

function renderHighlightBoxHtml(heading, lines, isPoetry, isEn = false) {
  const cleanHeading = String(heading || "").trim();
  const nonEmpty = lines.map((l) => String(l || "").trim()).filter(Boolean);
  if (!cleanHeading && nonEmpty.length === 0) return "";

  const skipBracket = Boolean(isPoetry || isEn);
  const titleHtml = cleanHeading
    ? `<div class="article-highlight-title">✦ ${formatInline(cleanHeading, { skipBracketWrap: skipBracket })}</div>`
    : "";
  const bodyHtml = nonEmpty
    .map((l) => `<p>${formatInline(l, { skipBracketWrap: skipBracket })}</p>`)
    .join("");

  return (
    `<aside class="article-highlight-box">` +
      titleHtml +
      `<div class="article-highlight-content">${bodyHtml}</div>` +
    `</aside>`
  );
}

function renderFaqBoxHtml(heading, lines, isPoetry, tocItems = null, faqId = "sec-faq", isEn = false) {
  const defaultTitle = isEn ? "Frequently Asked Questions (FAQ)" : "प्रमुख प्रश्नोत्तर (FAQ)";
  const cleanHeading = stripInvisible(heading).trim() || defaultTitle;
  const isDefaultHeading = !isEn && cleanHeading === "प्रमुख प्रश्नोत्तर (FAQ)";
  const headingAttrs = isDefaultHeading
    ? ` data-hi="❓ प्रमुख प्रश्नोत्तर (FAQ)" data-en="❓ Frequently Asked Questions (FAQ)"`
    : "";
  const skipBracket = Boolean(isPoetry || isEn);
  const pairs = parseFaqBlockLines(lines);

  if (pairs.length === 0) {
    const nonEmpty = lines.map((l) => stripInvisible(l).trim()).filter(Boolean);
    if (nonEmpty.length === 0) return "";
    if (Array.isArray(tocItems)) {
      tocItems.push({ id: faqId, rawText: cleanHeading, isDefaultFaq: isDefaultHeading });
    }
    const fallbackHtml = nonEmpty
      .map((l) => `<p>${formatInline(l, { skipBracketWrap: skipBracket })}</p>`)
      .join("");
    return (
      `<div id="${escapeHtml(faqId)}" class="article-faq-box" role="region" aria-label="${escapeHtml(cleanHeading)}">` +
        `<h2 class="article-faq-heading"${headingAttrs}>❓ ${formatInline(cleanHeading, { skipBracketWrap: skipBracket })}</h2>` +
        `<div class="article-faq-item"><div class="article-faq-answer">${fallbackHtml}</div></div>` +
      `</div>`
    );
  }

  if (Array.isArray(tocItems)) {
    tocItems.push({ id: faqId, rawText: cleanHeading, isDefaultFaq: isDefaultHeading });
  }

  const itemsHtml = pairs
    .map((pair, idx) => {
      const ansHtml = pair.answerLines
        .map((a) => `<p>${formatInline(a, { skipBracketWrap: skipBracket })}</p>`)
        .join("");
      const qLabel = isEn ? `Q${idx + 1}:` : `प्रश्न ${idx + 1}:`;
      return (
        `<div class="article-faq-item">` +
          `<h3 class="article-faq-question">❓ ${qLabel} ${formatInline(pair.displayQuestion, { skipBracketWrap: skipBracket })}</h3>` +
          `<div class="article-faq-answer">${ansHtml}</div>` +
        `</div>`
      );
    })
    .join("");

  return (
    `<div id="${escapeHtml(faqId)}" class="article-faq-box" role="region" aria-label="${escapeHtml(cleanHeading)}">` +
      `<h2 class="article-faq-heading"${headingAttrs}>❓ ${formatInline(cleanHeading, { skipBracketWrap: skipBracket })}</h2>` +
      `<div class="article-faq-list">${itemsHtml}</div>` +
    `</div>`
  );
}

function renderTocHtml(tocItems, isPoetry = false, isEn = false) {
  if (isPoetry || !Array.isArray(tocItems) || tocItems.length < 2) return "";

  const listItemsHtml = tocItems
    .map((item) => {
      if (item.isDefaultFaq) {
        return `<li><a href="#${escapeHtml(item.id)}" data-hi="प्रमुख प्रश्नोत्तर (FAQ)" data-en="Frequently Asked Questions (FAQ)">प्रमुख प्रश्नोत्तर (FAQ)</a></li>`;
      }
      return `<li><a href="#${escapeHtml(item.id)}">${formatTocLabelHtml(item.rawText, isPoetry, isEn)}</a></li>`;
    })
    .join("");

  const ariaLabel = isEn ? "Table of Contents" : "लेख की विषय-सूची";
  const tocTitle = isEn ? "📑 In This Article (Table of Contents)" : "📑 इस लेख में (विषय-सूची)";

  return `
      <nav class="article-toc-wrap" aria-label="${ariaLabel}">
        <details class="article-toc" open>
          <summary class="article-toc-summary">
            <span class="article-toc-title" data-hi="📑 इस लेख में (विषय-सूची)" data-en="📑 In This Article (Table of Contents)">${tocTitle}</span>
            <span class="article-toc-arrow" aria-hidden="true">▾</span>
          </summary>
          <ol class="article-toc-list">
            ${listItemsHtml}
          </ol>
        </details>
      </nav>`;
}

function renderEmailSubscribeBoxHtml(isHomeSection = false, isEn = false) {
  const headingTag = isHomeSection ? "h2" : "h3";
  return `
      <div class="mm-subscribe-box">
        <div class="sacred-badge mm-sub-badge" data-hi="✦ मानस मनुज • ईमेल अपडेट्स ✦" data-en="✦ Manas Manuj • Email Updates ✦">${isEn ? "✦ Manas Manuj • Email Updates ✦" : "✦ मानस मनुज • ईमेल अपडेट्स ✦"}</div>
        <${headingTag} data-hi="नए साहित्यिक लेख सीधे अपने ईमेल पर पाएँ" data-en="Receive New Literary Articles in Your Inbox">${isEn ? "Receive New Literary Articles in Your Inbox" : "नए साहित्यिक लेख सीधे अपने ईमेल पर पाएँ"}</${headingTag}>
        <p class="mm-subscribe-desc" data-hi="नए शोध-लेख, पुस्तकें, वीडियो एवं पॉडकास्ट सीधे अपने ईमेल पर प्राप्त करें।" data-en="Get newly published research articles, books, videos, and podcasts directly in your inbox.">
          ${isEn ? "Get newly published research articles, books, videos, and podcasts directly in your inbox." : "नए शोध-लेख, पुस्तकें, वीडियो एवं पॉडकास्ट सीधे अपने ईमेल पर प्राप्त करें।"}
        </p>
        <form action="${escapeHtml(SUBSCRIBE_API_URL)}" method="POST" class="mm-subscribe-form" onsubmit="return handleMmBrevoSubscribe(event, this)">
          <input type="email" name="email" required placeholder="${isEn ? "Enter your email address" : "अपना ईमेल पता लिखें"}" data-ph-hi="अपना ईमेल पता लिखें" data-ph-en="Enter your email address" aria-label="Email Address" autocomplete="email" oninput="resetMmSubButton(this)" />
          <button type="submit" class="btn btn-primary mm-sub-submit-btn" data-hi="सब्सक्राइब" data-en="Subscribe">${isEn ? "Subscribe" : "सब्सक्राइब"}</button>
        </form>
        <div class="mm-sub-status" aria-live="polite"></div>
        <div class="mm-subscribe-meta">
          <button type="button" class="mm-pwa-install-btn" data-hi="📱 मोबाइल ऐप इंस्टॉल करें" data-en="📱 Install Mobile App">${isEn ? "📱 Install Mobile App" : "📱 मोबाइल ऐप इंस्टॉल करें"}</button>
        </div>
      </div>`;
}

function renderWhatsAppFollowBoxHtml(isHomeSection = false, isEn = false) {
  const headingTag = isHomeSection ? "h2" : "h3";
  return `
      <div class="mm-wa-follow-box">
        <div class="mm-wa-badge" data-hi="✦ आधिकारिक WhatsApp चैनल ✦" data-en="✦ Official WhatsApp Channel ✦">${isEn ? "✦ Official WhatsApp Channel ✦" : "✦ आधिकारिक WhatsApp चैनल ✦"}</div>
        <${headingTag} data-hi="WhatsApp पर तुरंत अपडेट्स पाएँ" data-en="Get Instant Updates on WhatsApp">${isEn ? "Get Instant Updates on WhatsApp" : "WhatsApp पर तुरंत अपडेट्स पाएँ"}</${headingTag}>
        <p class="mm-wa-follow-desc" data-hi="नए शोध-लेख, पुस्तक सूचना, वीडियो एवं साहित्यिक विचार सीधे अपने WhatsApp पर पाने के लिए आधिकारिक चैनल फ़ॉलो करें।" data-en="Follow the official channel to receive new research articles, book releases, videos, and literary updates directly on WhatsApp.">
          ${isEn ? "Follow the official channel to receive new research articles, book releases, videos, and literary updates directly on WhatsApp." : "नए शोध-लेख, पुस्तक सूचना, वीडियो एवं साहित्यिक विचार सीधे अपने WhatsApp पर पाने के लिए आधिकारिक चैनल फ़ॉलो करें।"}
        </p>
        <a href="${escapeHtml(WHATSAPP_CHANNEL_URL)}" target="_blank" rel="noopener noreferrer" class="mm-wa-follow-cta">
          ${WHATSAPP_ICON_SVG}
          <span data-hi="WhatsApp चैनल फ़ॉलो करें" data-en="Follow WhatsApp Channel">${isEn ? "Follow WhatsApp Channel" : "WhatsApp चैनल फ़ॉलो करें"}</span>
        </a>
      </div>`;
}

function markdownToHtml(md, isPoetry = false, tocItems = null, options = {}) {
  const isEn = Boolean(options.isEn);
  const relPrefix = options.relPrefix || "../";
  const skipBracket = Boolean(isPoetry || isEn);
  const lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
  const html = [];
  let inUl = false;
  let inOl = false;
  let inVerseBlock = false;
  let verseLines = [];
  let inHighlightBlock = false;
  let highlightHeading = "";
  let highlightLines = [];
  let inFaqBlock = false;
  let faqHeading = "";
  let faqLines = [];
  let quoteLines = [];
  let headingCounter = 0;
  let faqCounter = 0;

  function closeLists() {
    if (inUl) { html.push("</ul>"); inUl = false; }
    if (inOl) { html.push("</ol>"); inOl = false; }
  }

  function flushQuote() {
    if (quoteLines.length === 0) return;
    const box = renderVerseBoxHtml(quoteLines);
    if (box) html.push(box);
    quoteLines = [];
  }

  function pushMajorHeading(rawText) {
    headingCounter++;
    const secId = `sec-${headingCounter}`;
    if (Array.isArray(tocItems) && !isPoetry) {
      tocItems.push({ id: secId, rawText, isDefaultFaq: false });
    }
    html.push(`<h2 id="${secId}">${formatInline(rawText, { skipBracketWrap: skipBracket })}</h2>`);
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (inVerseBlock) {
      if (line === ":::") {
        const box = renderVerseBoxHtml(verseLines);
        if (box) html.push(box);
        verseLines = [];
        inVerseBlock = false;
      } else {
        verseLines.push(line);
      }
      continue;
    }

    if (inHighlightBlock) {
      if (line === ":::") {
        const box = renderHighlightBoxHtml(highlightHeading, highlightLines, isPoetry, isEn);
        if (box) html.push(box);
        highlightHeading = "";
        highlightLines = [];
        inHighlightBlock = false;
      } else {
        highlightLines.push(line);
      }
      continue;
    }

    if (inFaqBlock) {
      if (line === ":::") {
        faqCounter++;
        const faqId = faqCounter === 1 ? "sec-faq" : `sec-faq-${faqCounter}`;
        const box = renderFaqBoxHtml(faqHeading, faqLines, isPoetry, tocItems, faqId, isEn);
        if (box) html.push(box);
        faqHeading = "";
        faqLines = [];
        inFaqBlock = false;
      } else {
        faqLines.push(line);
      }
      continue;
    }

    if (/^:::verse\b/i.test(line)) {
      flushQuote();
      closeLists();
      inVerseBlock = true;
      verseLines = [];
      continue;
    }

    const hlMatch = line.match(/^:::highlight(?:[ \t]+(.*))?$/i);
    if (hlMatch) {
      flushQuote();
      closeLists();
      inHighlightBlock = true;
      highlightHeading = (hlMatch[1] || "").trim();
      highlightLines = [];
      continue;
    }

    const faqMatch = line.match(/^:::faq(?:[ \t]+(.*))?$/i);
    if (faqMatch) {
      flushQuote();
      closeLists();
      inFaqBlock = true;
      faqHeading = (faqMatch[1] || "").trim();
      faqLines = [];
      continue;
    }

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

    const imgMatch = line.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/);
    if (imgMatch) {
      closeLists();
      const altText = (imgMatch[1] || "").trim();
      const imgSrc = normalizeAssetRelPath(imgMatch[2], relPrefix);
      const titleCaption = (imgMatch[3] || "").trim();
      const caption = titleCaption || altText;
      html.push(
        `<figure class="article-visual-figure">` +
          `<img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(altText || (isEn ? "Article Illustration" : "लेख चित्र"))}" loading="lazy" />` +
          (caption ? `<figcaption class="article-visual-caption">${formatInline(caption, { skipBracketWrap: skipBracket })}</figcaption>` : "") +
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
      html.push(`<h3>${formatInline(line.slice(4), { skipBracketWrap: skipBracket })}</h3>`);
    } else if (line.startsWith("## ")) {
      closeLists();
      pushMajorHeading(line.slice(3));
    } else if (line.startsWith("# ")) {
      closeLists();
      pushMajorHeading(line.slice(2));
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      if (inOl) { html.push("</ol>"); inOl = false; }
      if (!inUl) { html.push('<ul class="article-list">'); inUl = true; }
      html.push(`<li>${formatInline(line.slice(2), { skipBracketWrap: skipBracket })}</li>`);
    } else if (/^\d+\.\s+/.test(line)) {
      if (inUl) { html.push("</ul>"); inUl = false; }
      if (!inOl) { html.push('<ol class="article-list">'); inOl = true; }
      html.push(`<li>${formatInline(line.replace(/^\d+\.\s+/, ""), { skipBracketWrap: skipBracket })}</li>`);
    } else {
      closeLists();
      html.push(`<p>${formatInline(line, { skipBracketWrap: skipBracket })}</p>`);
    }
  }

  if (inVerseBlock && verseLines.length > 0) {
    const box = renderVerseBoxHtml(verseLines);
    if (box) html.push(box);
  }
  if (inHighlightBlock && (highlightHeading || highlightLines.length > 0)) {
    const box = renderHighlightBoxHtml(highlightHeading, highlightLines, isPoetry, isEn);
    if (box) html.push(box);
  }
  if (inFaqBlock && faqLines.length > 0) {
    faqCounter++;
    const faqId = faqCounter === 1 ? "sec-faq" : `sec-faq-${faqCounter}`;
    const box = renderFaqBoxHtml(faqHeading, faqLines, isPoetry, tocItems, faqId, isEn);
    if (box) html.push(box);
  }
  flushQuote();
  closeLists();
  return html.join("\n      ");
}

function loadBooksCatalog() {
  const known = {
    "shivshakti-tridev-gatha": {
      isbn: BOOK_SHIVSHAKTI_ISBN,
      badgeHi: "संबंधित प्रकाशित कृति • भारतीय साहित्य संग्रह",
      badgeEn: "Related Published Work • Bhartiya Sahitya Sangrah",
      titleHi: "शिवशक्ति त्रिदेव गाथा",
      titleEn: "ShivShakti Tridev Gatha",
      descHi: "महा-मंगलाचरण एवं 6 खंडों (109 अध्याय) में रचित यह काव्य ग्रंथ श्लोक, दोहा-चौपाई और सरल हिंदी भावार्थ में सृष्टि, आदिशक्ति तथा त्रिदेवों की एकता प्रस्तुत करता है।",
      descEn: "Structured across 6 Khands (109 Chapters), this poetic treatise presents cosmic creation, Adishakti, and the unity of the Tridev in Shlokas, Doha-Chaupai verses, and lucid Hindi commentary.",
      img: "images/shivshakti-front.jpg",
      detailUrl: "/books/shivshakti-tridev-gatha",
      orderUrl: "/?book=shivshakti-tridev-gatha#direct-order",
      detailBtnHi: "पुस्तक का विवरण पढ़ें →",
      detailBtnEn: "Read Book Details →",
      orderBtnHi: "ऑटोग्राफ कॉपी खरीदें (₹800)",
      orderBtnEn: "Order Autographed Copy (₹800)"
    },
    "sanatan-gaurav-gatha-part-1": {
      badgeHi: "आगामी त्रयी • भाग 1 (खंड 1–6)",
      badgeEn: "Upcoming Trilogy • Volume 1 (Khands 1–6)",
      titleHi: "सनातन गौरव गाथा — भाग 1: ब्रह्मांड, चेतना और संस्कृति",
      titleEn: "Sanatan Gaurav Gatha — Vol. 1: Cosmos, Consciousness & Culture",
      descHi: "महाशून्य, नाद-ब्रह्म, बहु-ब्रह्मांड (Multiverse), 14 लोकों, वैदिक काल-गणना, मंदिर वास्तुकला और पारिस्थितिकी का आधुनिक विज्ञान के साथ तार्किक समन्वय।",
      descEn: "A logical synthesis of Vedic cosmology, Nada-Brahma, Multiverse concepts, the 14 Lokas, cyclical timekeeping, temple architecture, and ecology with modern science.",
      img: "images/sanatan-gaurav-gatha-part-1.png",
      detailUrl: "/books/sanatan-gaurav-gatha-part-1",
      orderUrl: "/?book=sanatan-gaurav-gatha-part-1#direct-order",
      detailBtnHi: "भाग 1 का विस्तृत विवरण पढ़ें →",
      detailBtnEn: "Read Volume 1 Details →",
      orderBtnHi: "अग्रिम बुकिंग / सूचना पाएँ",
      orderBtnEn: "Pre-Book / Get Alert"
    },
    "sanatan-gaurav-gatha-part-2": {
      badgeHi: "आगामी त्रयी • भाग 2 (खंड 7–12)",
      badgeEn: "Upcoming Trilogy • Volume 2 (Khands 7–12)",
      titleHi: "सनातन गौरव गाथा — भाग 2: वैदिक विज्ञान, तकनीक और आयुर्वेद",
      titleEn: "Sanatan Gaurav Gatha — Vol. 2: Vedic Science, Technology & Ayurveda",
      descHi: "दशावतार जैव-विकास, महर्षि कणाद का परमाणु दर्शन, विमान शास्त्र, सुश्रुत-चरक आयुर्वेद, सनातन जीवन-पद्धति और वैदिक गणित की प्रामाणिक खोज।",
      descEn: "An evidence-oriented exploration of Dashavatara evolutionary science, Maharshi Kanada's atomic theory, ancient aeronautics, Ayurveda and surgery, and Vedic mathematics.",
      img: "images/sanatan-gaurav-gatha-part-2.png",
      detailUrl: "/books/sanatan-gaurav-gatha-part-2",
      orderUrl: "/?book=sanatan-gaurav-gatha-part-2#direct-order",
      detailBtnHi: "भाग 2 का विस्तृत विवरण पढ़ें →",
      detailBtnEn: "Read Volume 2 Details →",
      orderBtnHi: "अग्रिम बुकिंग / सूचना पाएँ",
      orderBtnEn: "Pre-Book / Get Alert"
    },
    "sanatan-gaurav-gatha-part-3": {
      badgeHi: "आगामी त्रयी • भाग 3 (खंड 13–18)",
      badgeEn: "Upcoming Trilogy • Volume 3 (Khands 13–18)",
      titleHi: "सनातन गौरव गाथा — भाग 3: इतिहास, योग और विश्वगुरु भारत",
      titleEn: "Sanatan Gaurav Gatha — Vol. 3: History, Yoga & Vishwaguru Bharat",
      descHi: "राजधर्म व वैदिक अर्थशास्त्र, संस्कृत-मंत्र ध्वनि विज्ञान, ऐतिहासिक विमर्श, नारी शक्ति, अष्टांग योग-कुंडलिनी और 2050 के विश्वगुरु भारत का दर्शन।",
      descEn: "Reflections on Chanakya governance, Sanskrit acoustics, authentic historical analysis, womanhood, Ashtanga Yoga, and India's vision as Vishwaguru Bharat.",
      img: "images/sanatan-gaurav-gatha-part-3.png",
      detailUrl: "/books/sanatan-gaurav-gatha-part-3",
      orderUrl: "/?book=sanatan-gaurav-gatha-part-3#direct-order",
      detailBtnHi: "भाग 3 का विस्तृत विवरण पढ़ें →",
      detailBtnEn: "Read Volume 3 Details →",
      orderBtnHi: "अग्रिम बुकिंग / सूचना पाएँ",
      orderBtnEn: "Pre-Book / Get Alert"
    }
  };

  if (fs.existsSync(CONTENT_BOOKS_DIR)) {
    const files = fs.readdirSync(CONTENT_BOOKS_DIR).filter((f) => f.endsWith(".json"));
    for (const file of files) {
      try {
        const b = JSON.parse(fs.readFileSync(path.join(CONTENT_BOOKS_DIR, file), "utf8"));
        const slug = cleanSlugBase(b.slug || file.replace(/\.json$/i, ""));
        if (!slug) continue;
        if (!known[slug]) {
          const detailFile = path.join(ROOT_DIR, "books", `${slug}.html`);
          known[slug] = {
            badgeHi: b.book_type || "संबंधित पुस्तक",
            badgeEn: "Related Book",
            titleHi: b.title || slug,
            titleEn: b.title || slug,
            descHi: b.description || "मानस मनुज द्वारा रचित साहित्यिक एवं शोधपरक कृति। पुस्तक के पूर्ण विवरण और प्राप्ति हेतु नीचे देखें।",
            descEn: "A literary and research work by Manas Manuj. Explore full details and ordering options below.",
            img: b.cover_image ? b.cover_image : "images/logo.png",
            detailUrl: fs.existsSync(detailFile) ? `/books/${slug}` : "/books/",
            orderUrl: "/#direct-order",
            detailBtnHi: "पुस्तक का विवरण पढ़ें →",
            detailBtnEn: "Read Book Details →",
            orderBtnHi: "पुस्तक ऑर्डर करें",
            orderBtnEn: "Order Book"
          };
        }
      } catch (e) {}
    }
  }

  return known;
}

function getBookCtaConfig(relatedBook, catalog) {
  const key = String(relatedBook || "").trim();
  if (!key || key === "कोई नहीं" || key.toLowerCase() === "none") return null;

  const slugKey = cleanSlugBase(key);
  if (catalog[slugKey]) return catalog[slugKey];
  if (key.includes("भाग 1")) return catalog["sanatan-gaurav-gatha-part-1"];
  if (key.includes("भाग 2")) return catalog["sanatan-gaurav-gatha-part-2"];
  if (key.includes("भाग 3")) return catalog["sanatan-gaurav-gatha-part-3"];
  if (key.includes("शिवशक्ति")) return catalog["shivshakti-tridev-gatha"];
  return null;
}

function renderBookCtaHtml(relatedBook, catalog, isEn = false, relPrefix = "../") {
  const book = getBookCtaConfig(relatedBook, catalog);
  if (!book) return "";
  const imgSrc = normalizeAssetRelPath(book.img, relPrefix);

  return `
      <div class="article-book-cta">
        <div class="article-book-cta-cover">
          <a href="${escapeHtml(book.detailUrl)}">
            <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(isEn ? book.titleEn : book.titleHi)}" loading="lazy" />
          </a>
        </div>
        <div class="article-book-cta-content">
          <div class="sacred-badge" style="margin-bottom:0.55rem;" data-hi="${escapeHtml(book.badgeHi)}" data-en="${escapeHtml(book.badgeEn)}">${escapeHtml(isEn ? book.badgeEn : book.badgeHi)}</div>
          <h3 style="margin:0.2rem 0 0.55rem;" data-hi="${escapeHtml(book.titleHi)}" data-en="${escapeHtml(book.titleEn)}">${escapeHtml(isEn ? book.titleEn : book.titleHi)}</h3>
          <p style="color:var(--text-muted); margin-bottom:1.15rem;" data-hi="${escapeHtml(book.descHi)}" data-en="${escapeHtml(book.descEn)}">${escapeHtml(isEn ? book.descEn : book.descHi)}</p>
          <div class="article-book-cta-actions">
            <a href="${escapeHtml(book.orderUrl)}" class="btn btn-primary" data-hi="${escapeHtml(book.orderBtnHi)}" data-en="${escapeHtml(book.orderBtnEn)}">${escapeHtml(isEn ? book.orderBtnEn : book.orderBtnHi)}</a>
            <a href="${escapeHtml(book.detailUrl)}" class="btn btn-outline" data-hi="${escapeHtml(book.detailBtnHi)}" data-en="${escapeHtml(book.detailBtnEn)}">${escapeHtml(isEn ? book.detailBtnEn : book.detailBtnHi)}</a>
          </div>
        </div>
      </div>`;
}

function renderSeriesNavHtml(seriesLink, isEn = false) {
  if (!seriesLink || (!seriesLink.prev && !seriesLink.next)) return "";

  const prevUrl = seriesLink.prev ? (isEn && seriesLink.prev.enUrl ? seriesLink.prev.enUrl : seriesLink.prev.url) : "";
  const prevTitle = seriesLink.prev ? (isEn && seriesLink.prev.titleEn ? seriesLink.prev.titleEn : seriesLink.prev.title) : "";
  const nextUrl = seriesLink.next ? (isEn && seriesLink.next.enUrl ? seriesLink.next.enUrl : seriesLink.next.url) : "";
  const nextTitle = seriesLink.next ? (isEn && seriesLink.next.titleEn ? seriesLink.next.titleEn : seriesLink.next.title) : "";

  const prevHtml = seriesLink.prev
    ? `<a href="${escapeHtml(prevUrl)}" class="series-nav-card series-nav-prev">
         <span class="series-nav-label" data-hi="← पिछला भाग पढ़ें" data-en="← Read Previous Part">${isEn ? "← Read Previous Part" : "← पिछला भाग पढ़ें"}</span>
         <strong class="series-nav-title">${formatSplitTitleHtml(prevTitle)}</strong>
       </a>`
    : `<div class="series-nav-spacer"></div>`;

  const nextHtml = seriesLink.next
    ? `<a href="${escapeHtml(nextUrl)}" class="series-nav-card series-nav-next">
         <span class="series-nav-label" data-hi="अगला भाग पढ़ें →" data-en="Read Next Part →">${isEn ? "Read Next Part →" : "अगला भाग पढ़ें →"}</span>
         <strong class="series-nav-title">${formatSplitTitleHtml(nextTitle)}</strong>
       </a>`
    : `<div class="series-nav-spacer"></div>`;

  return `
      <nav class="article-series-nav" aria-label="${isEn ? "Other Parts in This Series" : "श्रृंखला के अन्य भाग"}">
        <div class="series-nav-heading" data-hi="✦ इस श्रृंखला के अन्य भाग ✦" data-en="✦ Other Parts in This Series ✦">${isEn ? "✦ Other Parts in This Series ✦" : "✦ इस श्रृंखला के अन्य भाग ✦"}</div>
        <div class="series-nav-grid">
          ${prevHtml}
          ${nextHtml}
        </div>
      </nav>`;
}

function renderRelatedArticlesHtml(currentRec, allRecords, isEn = false, relPrefix = "../") {
  let pool = allRecords.filter((r) => r.fileName !== currentRec.fileName);
  if (isEn) {
    const enPool = pool.filter((r) => r.hasEn);
    if (enPool.length > 0) pool = enPool;
  }
  if (!pool.length) return "";

  const sameCat = pool.filter((r) => (r.art.category || "") === (currentRec.art.category || ""));
  const diffCat = pool.filter((r) => (r.art.category || "") !== (currentRec.art.category || ""));
  const picks = [...sameCat, ...diffCat].slice(0, 3);

  const cardsHtml = picks
    .map((item) => {
      const useEnCard = isEn && item.hasEn;
      const cat = useEnCard ? translateCategoryEn(item.art.category) : (item.art.category || "साहित्यिक चिंतन");
      const cardTitle = useEnCard ? item.art.title_en : item.art.title;
      const cardUrl = useEnCard ? item.enPath : item.cleanPath;
      const cover = normalizeAssetRelPath(item.art.cover_image, relPrefix);
      const coverTag = cover
        ? `<div class="related-card-thumb"><img src="${escapeHtml(cover)}" alt="${escapeHtml(cardTitle)}" loading="lazy" /></div>`
        : "";
      return `
          <a href="${escapeHtml(cardUrl)}" class="related-article-card">
            ${coverTag}
            <div class="related-card-body">
              <span class="book-badge" style="margin:0 0 0.45rem; font-size:0.74rem;">${escapeHtml(cat)}</span>
              <h4 class="related-card-title">${formatSplitTitleHtml(cardTitle)}</h4>
            </div>
          </a>`;
    })
    .join("");

  return `
      <aside class="article-related-section" aria-label="${isEn ? "More Articles to Explore" : "अन्य पठनीय लेख"}">
        <div class="related-section-heading" data-hi="✦ अन्य पठनीय साहित्यिक लेख ✦" data-en="✦ More Articles to Explore ✦">${isEn ? "✦ More Articles to Explore ✦" : "✦ अन्य पठनीय साहित्यिक लेख ✦"}</div>
        <div class="related-articles-grid">
          ${cardsHtml}
        </div>
      </aside>`;
}

function renderShareBarHtml(title, canonicalUrl, isEn = false) {
  const shareText = isEn ? `${title} — Manas Manuj` : `${title} — मानस मनुज`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${canonicalUrl}`)}`;
  const fbHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(canonicalUrl)}`;
  const threadsHref = `https://www.threads.net/intent/post?text=${encodeURIComponent(`${shareText} ${canonicalUrl}`)}`;
  const xHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(canonicalUrl)}`;

  return `
      <div class="article-share-bar">
        <div class="article-share-heading" data-hi="✦ इस लेख को साझा करें (Share Article) ✦" data-en="✦ Share This Article ✦">${isEn ? "✦ Share This Article ✦" : "✦ इस लेख को साझा करें (Share Article) ✦"}</div>
        <div class="article-share-buttons">
          <a href="${escapeHtml(waHref)}" target="_blank" rel="noopener noreferrer" class="share-btn share-wa">WhatsApp</a>
          <a href="${escapeHtml(fbHref)}" target="_blank" rel="noopener noreferrer" class="share-btn share-fb">Facebook</a>
          <button type="button" class="share-btn share-ig" onclick="shareArticleInstagram()">Instagram</button>
          <a href="${escapeHtml(threadsHref)}" target="_blank" rel="noopener noreferrer" class="share-btn share-th">Threads</a>
          <a href="${escapeHtml(xHref)}" target="_blank" rel="noopener noreferrer" class="share-btn share-x">X</a>
          <button type="button" class="share-btn share-copy" onclick="copyArticleShareLink()" data-hi="🔗 लिंक कॉपी करें" data-en="🔗 Copy Link">${isEn ? "🔗 Copy Link" : "🔗 लिंक कॉपी करें"}</button>
          <button type="button" id="nativeShareBtn" class="share-btn share-native" onclick="shareArticleNative()" style="display:none;" data-hi="📤 अन्य ऐप्स" data-en="📤 More Apps">${isEn ? "📤 More Apps" : "📤 अन्य ऐप्स"}</button>
        </div>
        <div id="articleShareToast" class="article-share-toast" aria-live="polite"></div>
      </div>`;
}
function renderArticlePage(rec, seriesLink, booksCatalog, allRecords, options = {}) {
  const isEn = Boolean(options.isEn);
  const relPrefix = isEn ? "../../" : "../";
  const art = rec.art;

  const title = isEn ? (String(art.title_en || "").trim() || art.title || "Article") : (art.title || "साहित्यिक लेख");
  const categoryHi = art.category || "साहित्यिक चिंतन";
  const category = isEn ? translateCategoryEn(categoryHi) : categoryHi;
  const excerpt = isEn
    ? (String(art.excerpt_en || "").trim() || stripMarkdownToPlain(art.body_en || "").slice(0, 180) || title)
    : (art.excerpt || title);
  const rawBody = isEn ? (art.body_en || "") : (art.body || art.excerpt || "");

  const isPoetry = !isEn && art.is_poetry === true;
  const isSerifFont =
    String(art.font_style || "").includes("Serif") ||
    String(art.font_style || "").includes("पारंपरिक");
  const partLabelHi = art.is_series === true && art.series_part
    ? String(art.series_part).replace(/\s*\([^)]*\)/g, "").trim()
    : "";
  const partLabel = isEn && partLabelHi
    ? partLabelHi.replace(/भाग\s*/g, "Part ")
    : partLabelHi;

  const coverRel = normalizeAssetRelPath(art.cover_image, relPrefix);
  const articleSchemaImgUrl = normalizeAssetAbsUrl(art.cover_image);
  const ogMeta = resolveOgImageMeta(art.cover_image);
  const ogImageUrl = ogMeta.url;
  const ogExtraMetaTags = ogMeta.isOgCard
    ? `\n  <meta property="og:image:type" content="${ogMeta.type}" />\n  <meta property="og:image:width" content="${ogMeta.width}" />\n  <meta property="og:image:height" content="${ogMeta.height}" />`
    : "";

  const tocItems = [];
  const bodyHtml = markdownToHtml(rawBody, isPoetry, tocItems, { isEn, relPrefix });
  const tocHtml = renderTocHtml(tocItems, isPoetry, isEn);
  const plainBody = stripMarkdownToPlain(rawBody);
  const wordCount = plainBody ? plainBody.split(/\s+/).filter(Boolean).length : 0;

  const hiCanonicalUrl = `${SITE_URL}${rec.cleanPath}`;
  const enCanonicalUrl = `${SITE_URL}${rec.enPath}`;
  const canonicalUrl = isEn ? enCanonicalUrl : hiCanonicalUrl;

  const hreflangTags = rec.hasEn
    ? `\n  <link rel="alternate" hreflang="hi" href="${escapeHtml(hiCanonicalUrl)}" />` +
      `\n  <link rel="alternate" hreflang="en" href="${escapeHtml(enCanonicalUrl)}" />` +
      `\n  <link rel="alternate" hreflang="x-default" href="${escapeHtml(hiCanonicalUrl)}" />`
    : "";

  const htmlAttrs = isEn
    ? `lang="en" data-site-lang="en" data-static-en="1" data-alt-hi="${escapeHtml(rec.cleanPath)}" data-alt-en="${escapeHtml(rec.enPath)}"`
    : (rec.hasEn
        ? `lang="hi" data-alt-hi="${escapeHtml(rec.cleanPath)}" data-alt-en="${escapeHtml(rec.enPath)}"`
        : `lang="hi"`);

  const shareBarHtml = renderShareBarHtml(title, canonicalUrl, isEn);
  const subscribeBoxHtml = renderEmailSubscribeBoxHtml(false, isEn);
  const waFollowBoxHtml = renderWhatsAppFollowBoxHtml(false, isEn);
  const seriesNavHtml = renderSeriesNavHtml(seriesLink, isEn);
  const bookCtaHtml = renderBookCtaHtml(art.related_book, booksCatalog, isEn, relPrefix);
  const relatedHtml = renderRelatedArticlesHtml(rec, allRecords, isEn, relPrefix);

  const coverHtml = coverRel
    ? `
      <figure class="article-cover-figure">
        <img src="${escapeHtml(coverRel)}" alt="${escapeHtml(title)}" fetchpriority="high" decoding="async" />
      </figure>`
    : "";

  const poetryNoticeHtml = isPoetry
    ? `
      <div class="poetry-lang-note" data-hi="✦ यह काव्य रचना अपनी मूल हिंदी/संस्कृत लय और छंद में सुरक्षित रखी गई है।" data-en="✦ This poetic composition is preserved in its original Hindi/Sanskrit rhythm and meter.">
        ✦ यह काव्य रचना अपनी मूल हिंदी/संस्कृत लय और छंद में सुरक्षित रखी गई है।
      </div>`
    : "";

  const bodyClasses = ["article-body"];
  if (isPoetry) bodyClasses.push("article-poetry-body", "notranslate");
  if (isSerifFont) bodyClasses.push("article-serif-body");
  if (isEn) bodyClasses.push("article-en-body");
  const bodyWrapAttrs = isPoetry
    ? `class="${bodyClasses.join(" ")}" translate="no"`
    : `class="${bodyClasses.join(" ")}"`;

  const safeTitleJs = JSON.stringify(isEn ? `${title} — Manas Manuj` : `${title} — मानस मनुज`).replace(/<\//g, "<\\/");
  const safeUrlJs = JSON.stringify(canonicalUrl).replace(/<\//g, "<\\/");

  const seoKeywords = isEn
    ? [category, "Manas Manuj", "Sanatan Philosophy", "Vedic Science", rec.enCleanSlug.replace(/-/g, " ")].filter(Boolean).join(", ")
    : [categoryHi, "मानस मनुज", "Manas Manuj", "सनातन दर्शन", rec.slugKey.replace(/-/g, " ")].filter(Boolean).join(", ");

  const faqItems = extractFaqItems(isEn ? { body: rawBody } : art);
  if (!isEn) rec.faqCount = faqItems.length;

  const schemaNodes = [
    {
      "@type": "Article",
      headline: title,
      description: excerpt,
      image: ogImageUrl === articleSchemaImgUrl ? [articleSchemaImgUrl] : [articleSchemaImgUrl, ogImageUrl],
      datePublished: rec.pubMeta.isoDate,
      dateModified: (isEn && art.en_updated_at) ? art.en_updated_at : rec.pubMeta.isoDate,
      articleSection: category,
      keywords: seoKeywords,
      wordCount: wordCount,
      inLanguage: isEn ? "en" : "hi",
      author: {
        "@type": "Person",
        "@id": `${SITE_URL}/#author`,
        name: isEn ? "Manas Manuj" : "मानस मनुज (Manas Manuj)",
        url: `${SITE_URL}/about/`,
        sameAs: AUTHOR_SAME_AS
      },
      publisher: {
        "@type": "Organization",
        name: isEn ? "Manas Manuj" : "मानस मनुज",
        url: `${SITE_URL}/`,
        logo: {
          "@type": "ImageObject",
          url: `${SITE_URL}/images/logo.png`
        }
      },
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": canonicalUrl
      }
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: isEn ? "Home" : "मुख्य पृष्ठ",
          item: `${SITE_URL}/`
        },
        {
          "@type": "ListItem",
          position: 2,
          name: isEn ? "English Articles" : "साहित्यिक लेख",
          item: isEn ? `${SITE_URL}/en/articles/` : `${SITE_URL}/articles/`
        },
        {
          "@type": "ListItem",
          position: 3,
          name: title,
          item: canonicalUrl
        }
      ]
    }
  ];

  if (faqItems.length > 0) {
    schemaNodes.push({
      "@type": "FAQPage",
      "@id": `${canonicalUrl}#faq`,
      mainEntity: faqItems.map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: f.answer
        }
      }))
    });
  }

  const schemaGraph = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": schemaNodes
  }).replace(/<\//g, "<\\/");

  const pageTitleTag = isEn
    ? `${escapeHtml(title)} | Manas Manuj • Author & Researcher`
    : `${escapeHtml(title)} | मानस मनुज • लेखक एवं शोधकर्ता`;

  const ogTitleContent = isEn
    ? `${escapeHtml(title)} | Manas Manuj`
    : `${escapeHtml(title)} | मानस मनुज`;

  const backHref = isEn ? "/en/articles/" : "/articles/";
  const backText = isEn ? "← Back to English Articles" : "← सभी लेखों पर वापस जाएँ";
  const backAttrHi = isEn ? "← सभी अंग्रेज़ी लेखों पर वापस जाएँ" : "← सभी लेखों पर वापस जाएँ";
  const backAttrEn = isEn ? "← Back to English Articles" : "← Back to All Articles";

  return `<!DOCTYPE html>
<html ${htmlAttrs}>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${pageTitleTag}</title>

  ${buildGa4HeadBlock()}

  <link rel="icon" type="image/png" href="${relPrefix}images/logo.png" />
  <link rel="apple-touch-icon" href="${relPrefix}images/logo.png" />
  <link rel="manifest" href="/manifest.json" />
  <meta name="theme-color" content="#5E1419" />

  <meta name="description" content="${escapeHtml(excerpt)}" />
  <meta name="keywords" content="${escapeHtml(seoKeywords)}" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />${hreflangTags}
  <link rel="alternate" type="application/rss+xml" title="मानस मनुज — साहित्यिक लेख (RSS)" href="${SITE_URL}/rss.xml" />

  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="मानस मनुज | Manas Manuj" />
  <meta property="og:locale" content="${isEn ? "en_US" : "hi_IN"}" />
  <meta property="og:title" content="${ogTitleContent}" />
  <meta property="og:description" content="${escapeHtml(excerpt)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:image" content="${escapeHtml(ogImageUrl)}" />
  <meta property="og:image:secure_url" content="${escapeHtml(ogImageUrl)}" />${ogExtraMetaTags}
  <meta property="og:image:alt" content="${escapeHtml(title)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${ogTitleContent}" />
  <meta name="twitter:description" content="${escapeHtml(excerpt)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Noto+Serif+Devanagari:wght@500;700;800&display=optional" rel="stylesheet">
  <link rel="stylesheet" href="${relPrefix}css/style.css?v=20261214-8" />
  <style>
    .brand-title.brand-with-logo { display:inline-flex; flex-direction:row; align-items:center; gap:0.65rem; }
    .brand-logo-img { width:44px; height:44px; border-radius:10px; object-fit:contain; border:1.5px solid #C89B3C; background:#430C10; flex-shrink:0; display:block; }
    .brand-text-wrap { display:flex; flex-direction:column; line-height:1.25; }
    @media (max-width:640px) { .brand-logo-img { width:38px; height:38px; border-radius:8px; } }
  </style>
  <script type="application/ld+json">${schemaGraph}</script>
</head>
<body>

  <div class="article-read-progress-track" aria-hidden="true">
    <div id="articleReadProgress" class="article-read-progress-bar"></div>
  </div>

  <header>
    <div class="nav-container">
      <a href="/" class="brand-title brand-with-logo">
        <img src="${relPrefix}images/logo.png" alt="${isEn ? "Manas Manuj Logo" : "मानस मनुज लोगो"}" class="brand-logo-img" width="44" height="44" decoding="async" />
        <span class="brand-text-wrap">
          <span class="brand-name-row">
            <span data-hi="मानस मनुज" data-en="Manas Manuj">${isEn ? "Manas Manuj" : "मानस मनुज"}</span>
            <span class="brand-role" data-hi="• लेखक एवं शोधकर्ता" data-en="• Author & Researcher">${isEn ? "• Author & Researcher" : "• लेखक एवं शोधकर्ता"}</span>
          </span>
          <span class="brand-sub" data-hi="सनातन दर्शन • पौराणिक साहित्य एवं वैदिक विज्ञान" data-en="Sanatan Philosophy • Pauranik Literature & Vedic Science">${isEn ? "Sanatan Philosophy • Pauranik Literature & Vedic Science" : "सनातन दर्शन • पौराणिक साहित्य एवं वैदिक विज्ञान"}</span>
        </span>
      </a>

      <div class="lang-switch">
        <button type="button" id="btn-hi" class="lang-btn${isEn ? "" : " active"}" onclick="setLanguage('hi')">हिंदी</button>
        <button type="button" id="btn-en" class="lang-btn${isEn ? " active" : ""}" onclick="setLanguage('en')">English</button>
      </div>

      <button class="menu-toggle" onclick="toggleMenu()">☰</button>

      <nav>
        <ul id="navList">
          <li><a href="/" data-hi="मुख्य पृष्ठ" data-en="Home">${isEn ? "Home" : "मुख्य पृष्ठ"}</a></li>
          <li><a href="/about/" data-hi="लेखक परिचय" data-en="About">${isEn ? "About" : "लेखक परिचय"}</a></li>
          <li><a href="/books/" data-hi="पुस्तकें" data-en="Books">${isEn ? "Books" : "पुस्तकें"}</a></li>
          <li><a href="${isEn ? "/en/articles/" : "/articles/"}" class="active" data-hi="लेख" data-en="Articles">${isEn ? "Articles" : "लेख"}</a></li>
          <li><a href="/videos/" data-hi="वीडियो" data-en="Videos">${isEn ? "Videos" : "वीडियो"}</a></li>
          <li><a href="/podcast/" data-hi="पॉडकास्ट" data-en="Podcast">${isEn ? "Podcast" : "पॉडकास्ट"}</a></li>
          <li><a href="/reviews/" data-hi="समीक्षाएँ" data-en="Reviews">${isEn ? "Reviews" : "समीक्षाएँ"}</a></li>
          <li><a href="/contact/" class="nav-contact-btn" data-hi="संपर्क करें" data-en="Contact Us">${isEn ? "Contact Us" : "संपर्क करें"}</a></li>
        </ul>
      </nav>
    </div>
  </header>

  <section>
    <p style="margin-bottom:1.2rem; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:0.6rem;">
      <a href="${backHref}" style="color:var(--maroon); font-weight:600;" data-hi="${escapeHtml(backAttrHi)}" data-en="${escapeHtml(backAttrEn)}">${escapeHtml(backText)}</a>
      ${rec.hasEn ? (isEn
        ? `<a href="${escapeHtml(rec.cleanPath)}" style="color:var(--maroon); font-weight:700; font-size:0.9rem;">🌐 इस लेख को हिंदी में पढ़ें →</a>`
        : `<a href="${escapeHtml(rec.enPath)}" style="color:var(--maroon); font-weight:700; font-size:0.9rem;">🌐 Read in English →</a>`) : ""}
    </p>

    <article class="card about-bio article-detail-card" style="max-width:860px; margin:auto;">
      <div class="article-header-badges">
        <span class="book-badge" style="margin:0;">${escapeHtml(category)}</span>
        ${partLabel ? `<span class="book-badge article-part-badge" style="margin:0;">${escapeHtml(partLabel)}</span>` : ""}
      </div>
      <h1 class="article-detail-title">${formatSplitTitleHtml(title)}</h1>
      <p class="article-author-meta">
        <span data-hi="लेखक:" data-en="Author:">${isEn ? "Author:" : "लेखक:"}</span> <a href="/about/" style="color:inherit; text-decoration:underline; text-underline-offset:3px;"><strong data-hi="मानस मनुज" data-en="Manas Manuj">${isEn ? "Manas Manuj" : "मानस मनुज"}</strong></a> • <span data-hi="श्रेणी:" data-en="Category:">${isEn ? "Category:" : "श्रेणी:"}</span> ${escapeHtml(category)}
      </p>
      ${coverHtml}
      ${poetryNoticeHtml}
      ${tocHtml}

      <div ${bodyWrapAttrs}>
      ${bodyHtml}
      </div>
      ${seriesNavHtml}
      ${shareBarHtml}
      ${bookCtaHtml}
      ${subscribeBoxHtml}
      ${waFollowBoxHtml}
      ${relatedHtml}
    </article>
  </section>

  <footer>
    <div class="brand-title" style="font-size:1.35rem;" data-hi="मानस मनुज • लेखक एवं शोधकर्ता" data-en="Manas Manuj • Author & Researcher">${isEn ? "Manas Manuj • Author & Researcher" : "मानस मनुज • लेखक एवं शोधकर्ता"}</div>
    <div class="footer-links">
      <a href="https://www.youtube.com/@ManasManuj" target="_blank" rel="noopener noreferrer">YouTube</a>
      <a href="https://www.facebook.com/manasmanuj" target="_blank" rel="noopener noreferrer">Facebook</a>
      <a href="https://www.instagram.com/manasmanuj/" target="_blank" rel="noopener noreferrer">Instagram</a>
      <a href="https://www.threads.com/@manasmanuj" target="_blank" rel="noopener noreferrer">Threads</a>
      <a href="${escapeHtml(WHATSAPP_CHANNEL_URL)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>
    </div>
    <div class="footer-links" style="margin-top:0.5rem;">
      <a href="/about/" data-hi="लेखक परिचय (About)" data-en="About Author">${isEn ? "About Author" : "लेखक परिचय (About)"}</a>
      <a href="/books/" data-hi="पुस्तकें (Books)" data-en="Books">${isEn ? "Books" : "पुस्तकें (Books)"}</a>
      <a href="/reviews/" data-hi="पाठक समीक्षाएँ (Reviews)" data-en="Reader Reviews">${isEn ? "Reader Reviews" : "पाठक समीक्षाएँ (Reviews)"}</a>
      <a href="/contact/" data-hi="संपर्क करें (Contact Us)" data-en="Contact Us">${isEn ? "Contact Us" : "संपर्क करें (Contact Us)"}</a>
    </div>
    <div class="footer-links" style="margin-top:0.4rem;">
      <a href="/legal/privacy-policy" data-hi="गोपनीयता नीति (Privacy Policy)" data-en="Privacy Policy">${isEn ? "Privacy Policy" : "गोपनीयता नीति (Privacy Policy)"}</a>
      <a href="/legal/terms" data-hi="नियम एवं शर्तें (Terms)" data-en="Terms & Conditions">${isEn ? "Terms & Conditions" : "नियम एवं शर्तें (Terms)"}</a>
      <a href="/legal/shipping-policy" data-hi="शिपिंग नीति (Shipping)" data-en="Shipping Policy">${isEn ? "Shipping Policy" : "शिपिंग नीति (Shipping)"}</a>
      <a href="/legal/refund-policy" data-hi="रिफ़ंड नीति (Refund)" data-en="Refund Policy">${isEn ? "Refund Policy" : "रिफ़ंड नीति (Refund)"}</a>
      <a href="/legal/disclaimer" data-hi="अस्वीकरण (Disclaimer)" data-en="Disclaimer">${isEn ? "Disclaimer" : "अस्वीकरण (Disclaimer)"}</a>
    </div>
    <p style="font-size:0.88rem; margin-top:0.8rem;" data-hi="© 2026 मानस मनुज। सर्वाधिकार सुरक्षित।" data-en="© 2026 Manas Manuj. All rights reserved.">${isEn ? "© 2026 Manas Manuj. All rights reserved." : "© 2026 मानस मनुज। सर्वाधिकार सुरक्षित।"}</p>
  </footer>

  <script src="${relPrefix}js/main.js"></script>
  <script>
    (function () {
      var shareTitle = ${safeTitleJs};
      var shareUrl = ${safeUrlJs};
      var toastTimer = null;

      function showShareToast(msgHi, msgEn) {
        var el = document.getElementById("articleShareToast");
        if (!el) return;
        var lang = document.documentElement.getAttribute("data-site-lang") || "${isEn ? "en" : "hi"}";
        el.textContent = lang === "en" ? msgEn : msgHi;
        el.classList.add("show");
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { el.classList.remove("show"); }, 3500);
      }

      function copyTextSafe(text, onDone) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(onDone).catch(function () {
            fallbackCopy(text, onDone);
          });
        } else {
          fallbackCopy(text, onDone);
        }
      }

      function fallbackCopy(text, onDone) {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); } catch (e) {}
        document.body.removeChild(ta);
        onDone();
      }

      window.copyArticleShareLink = function () {
        copyTextSafe(shareUrl, function () {
          showShareToast("✅ लेख का लिंक कॉपी हो गया!", "✅ Article link copied!");
        });
      };

      window.shareArticleInstagram = function () {
        copyTextSafe(shareUrl, function () {
          showShareToast("✅ लिंक कॉपी हो गया! अब Instagram Story या Chat में पेस्ट करें।", "✅ Link copied! Paste it in your Instagram Story or DM.");
        });
      };

      window.shareArticleNative = function () {
        if (navigator.share) {
          navigator.share({ title: shareTitle, text: shareTitle, url: shareUrl }).catch(function () {});
        } else {
          window.copyArticleShareLink();
        }
      };

      if (navigator.share) {
        var nativeBtn = document.getElementById("nativeShareBtn");
        if (nativeBtn) nativeBtn.style.display = "inline-flex";
      }

      var progBar = document.getElementById("articleReadProgress");
      var articleEl = document.querySelector(".article-body") || document.querySelector(".article-detail-card");
      if (progBar && articleEl) {
        var ticking = false;
        function updateReadProgress() {
          ticking = false;
          var rect = articleEl.getBoundingClientRect();
          var scrollY = window.scrollY || window.pageYOffset || 0;
          var startY = Math.max(0, rect.top + scrollY - 160);
          var endDist = Math.max(1, articleEl.offsetHeight - window.innerHeight * 0.55);
          var pct = Math.min(100, Math.max(0, ((scrollY - startY) / endDist) * 100));
          progBar.style.width = pct.toFixed(1) + "%";
        }
        window.addEventListener("scroll", function () {
          if (!ticking) {
            ticking = true;
            window.requestAnimationFrame(updateReadProgress);
          }
        }, { passive: true });
        window.addEventListener("resize", updateReadProgress, { passive: true });
        updateReadProgress();
      }
    })();
  </script>
</body>
</html>`;
}

function renderEnglishArticlesIndexPage(enRecords, totalHindiCount) {
  const canonicalUrl = `${SITE_URL}/en/articles/`;
  const hiArchiveUrl = `${SITE_URL}/articles/`;
  const latestCover = enRecords.length && enRecords[0].art.cover_image
    ? resolveOgImageMeta(enRecords[0].art.cover_image).url
    : resolveOgImageMeta("/images/author.jpg").url;

  const cardsHtml = enRecords.length
    ? enRecords.map((rec) => {
        const titleEn = String(rec.art.title_en || "").trim();
        const catEn = translateCategoryEn(rec.art.category);
        const excerptEn = String(rec.art.excerpt_en || "").trim() || stripMarkdownToPlain(rec.art.body_en || "").slice(0, 170);
        const coverRel = normalizeAssetRelPath(rec.art.cover_image, "../../");
        const partTag = rec.art.is_series && rec.art.series_part
          ? String(rec.art.series_part).replace(/\s*\([^)]*\)/g, "").replace(/भाग\s*/g, "Part ").trim()
          : "";
        const coverHtml = coverRel
          ? `<div class="article-card-thumb"><a href="${escapeHtml(rec.enPath)}"><img src="${escapeHtml(coverRel)}" alt="${escapeHtml(titleEn)}" loading="lazy" decoding="async" /></a>${partTag ? `<span class="article-series-pill">${escapeHtml(partTag)}</span>` : ""}</div>`
          : "";
        return `
      <article class="card article-card">
        <div class="article-card-top">
          ${coverHtml}
          <span class="book-badge">${escapeHtml(catEn)}</span>
          <h3><a href="${escapeHtml(rec.enPath)}">${formatSplitTitleHtml(titleEn)}</a></h3>
          <p class="article-excerpt">${escapeHtml(excerptEn)}</p>
        </div>
        <div class="article-card-footer">
          <a href="${escapeHtml(rec.enPath)}" class="btn btn-primary">Read Article →</a>
        </div>
      </article>`;
      }).join("\n")
    : `<div class="card" style="grid-column:1/-1; text-align:center; padding:2.2rem 1.4rem;">
        <h3 style="margin-top:0;">English Articles Coming Soon</h3>
        <p style="color:var(--text-muted); max-width:52ch; margin:0.5rem auto 1.2rem;">Permanent English editions of Manas Manuj's research articles are being curated and published here.</p>
        <a href="/articles/" class="btn btn-primary">Explore Hindi Articles (${totalHindiCount}) →</a>
      </div>`;

  const schemaGraph = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${canonicalUrl}#webpage`,
        url: canonicalUrl,
        name: "English Articles | Manas Manuj",
        description: "Scholarly English articles by Manas Manuj on Sanatan Philosophy, Puranic Literature, Vedic Cosmology, and Indian Knowledge Systems.",
        inLanguage: "en"
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "English Articles", item: canonicalUrl }
        ]
      }
    ]
  }).replace(/<\//g, "<\\/");

  return `<!DOCTYPE html>
<html lang="en" data-site-lang="en" data-static-en="1" data-alt-hi="/articles/" data-alt-en="/en/articles/">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>English Articles | Manas Manuj • Author & Researcher</title>

  ${buildGa4HeadBlock()}

  <link rel="icon" type="image/png" href="../../images/logo.png" />
  <link rel="apple-touch-icon" href="../../images/logo.png" />
  <link rel="manifest" href="/manifest.json" />
  <meta name="theme-color" content="#5E1419" />

  <meta name="description" content="Permanent English editions of scholarly articles by Manas Manuj on Sanatan Philosophy, Puranic Literature, and Vedic Science." />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <link rel="alternate" hreflang="hi" href="${escapeHtml(hiArchiveUrl)}" />
  <link rel="alternate" hreflang="en" href="${escapeHtml(canonicalUrl)}" />
  <link rel="alternate" hreflang="x-default" href="${escapeHtml(hiArchiveUrl)}" />

  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Manas Manuj" />
  <meta property="og:locale" content="en_US" />
  <meta property="og:title" content="English Articles | Manas Manuj" />
  <meta property="og:description" content="Permanent English editions of scholarly articles by Manas Manuj on Sanatan Philosophy, Puranic Literature, and Vedic Science." />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:image" content="${escapeHtml(latestCover)}" />
  <meta property="og:image:secure_url" content="${escapeHtml(latestCover)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="English Articles | Manas Manuj" />
  <meta name="twitter:image" content="${escapeHtml(latestCover)}" />

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Noto+Serif+Devanagari:wght@500;700;800&display=optional" rel="stylesheet">
  <link rel="stylesheet" href="../../css/style.css?v=20261214-8" />
  <style>
    html, body { max-width: 100%; overflow-x: clip; }
    .brand-title.brand-with-logo { display:inline-flex; flex-direction:row; align-items:center; gap:0.65rem; min-width:0; }
    .brand-logo-img { width:44px; height:44px; border-radius:10px; object-fit:contain; border:1.5px solid #C89B3C; background:#430C10; flex-shrink:0; display:block; }
    .brand-text-wrap { display:flex; flex-direction:column; line-height:1.25; min-width:0; }
    .mm-lang-hub-tabs { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:0.75rem; max-width:540px; width:100%; margin:0 auto 1.8rem; }
    .mm-lang-hub-tab { display:flex; flex-direction:column; align-items:center; justify-content:center; padding:0.85rem 1rem; border-radius:12px; border:1.5px solid #D4A94E; background:#FFFDF9; color:#5E1419; text-decoration:none; font-weight:700; box-shadow:0 3px 10px rgba(94,20,25,0.06); transition:all 0.18s ease; text-align:center; }
    .mm-lang-hub-tab:hover { border-color:#5E1419; transform:translateY(-1px); }
    .mm-lang-hub-tab span { font-size:0.76rem; font-weight:500; opacity:0.85; margin-top:2px; }
    .mm-lang-hub-tab.active { background:linear-gradient(135deg,#430C10,#5E1419); color:#F6E6BC; border-color:#C89B3C; }
    .cards-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(295px, 1fr)); gap:1.35rem; width:100%; max-width:1120px; margin:0 auto; box-sizing:border-box; }
    .article-card { display:flex; flex-direction:column; justify-content:space-between; min-width:0; width:100%; max-width:100%; overflow:hidden; box-sizing:border-box; transition:transform 0.2s ease, box-shadow 0.2s ease; }
    .article-card:hover { transform:translateY(-3px); }
    .article-card-top { display:flex; flex-direction:column; min-width:0; }
    .article-card-thumb { position:relative; display:block; width:100%; aspect-ratio:16 / 10; overflow:hidden; border-radius:10px; margin-bottom:0.9rem; background:#430C10; border:1px solid rgba(200,155,60,0.35); }
    .article-card-thumb a { display:block; width:100%; height:100%; }
    .article-card-thumb img { width:100% !important; height:100% !important; max-width:100% !important; object-fit:cover !important; object-position:center 20%; display:block; }
    .article-card .book-badge { align-self:flex-start; margin:0 0 0.5rem; }
    .article-card h3 { margin:0.2rem 0 0.55rem; line-height:1.42; word-wrap:break-word; overflow-wrap:break-word; }
    .article-card h3 a { color:inherit; text-decoration:none; }
    .article-card h3 a:hover { color:var(--maroon, #5E1419); }
    .article-card .article-excerpt { margin:0 0 1.1rem; color:var(--text-muted, #5c4b43); font-size:0.94rem; line-height:1.65; word-wrap:break-word; }
    .article-card-footer { margin-top:auto; padding-top:0.35rem; }
    @media (max-width:640px) {
      .brand-logo-img { width:38px; height:38px; border-radius:8px; }
      .cards-grid { grid-template-columns:minmax(0, 1fr); gap:1rem; }
      .mm-lang-hub-tabs { gap:0.55rem; margin-bottom:1.35rem; }
      .mm-lang-hub-tab { padding:0.72rem 0.65rem; }
    }
  </style>
  <script type="application/ld+json">${schemaGraph}</script>
</head>
<body>
  <header>
    <div class="nav-container">
      <a href="/" class="brand-title brand-with-logo">
        <img src="../../images/logo.png" alt="Manas Manuj Logo" class="brand-logo-img" width="44" height="44" decoding="async" />
        <span class="brand-text-wrap">
          <span class="brand-name-row">
            <span data-hi="मानस मनुज" data-en="Manas Manuj">Manas Manuj</span>
            <span class="brand-role" data-hi="• लेखक एवं शोधकर्ता" data-en="• Author & Researcher">• Author & Researcher</span>
          </span>
          <span class="brand-sub" data-hi="सनातन दर्शन • पौराणिक साहित्य एवं वैदिक विज्ञान" data-en="Sanatan Philosophy • Pauranik Literature & Vedic Science">Sanatan Philosophy • Pauranik Literature & Vedic Science</span>
        </span>
      </a>

      <div class="lang-switch">
        <button type="button" id="btn-hi" class="lang-btn" onclick="setLanguage('hi')">हिंदी</button>
        <button type="button" id="btn-en" class="lang-btn active" onclick="setLanguage('en')">English</button>
      </div>

      <button class="menu-toggle" onclick="toggleMenu()">☰</button>

      <nav>
        <ul id="navList">
          <li><a href="/" data-hi="मुख्य पृष्ठ" data-en="Home">Home</a></li>
          <li><a href="/about/" data-hi="लेखक परिचय" data-en="About">About</a></li>
          <li><a href="/books/" data-hi="पुस्तकें" data-en="Books">Books</a></li>
          <li><a href="/en/articles/" class="active" data-hi="लेख" data-en="Articles">Articles</a></li>
          <li><a href="/videos/" data-hi="वीडियो" data-en="Videos">Videos</a></li>
          <li><a href="/podcast/" data-hi="पॉडकास्ट" data-en="Podcast">Podcast</a></li>
          <li><a href="/reviews/" data-hi="समीक्षाएँ" data-en="Reviews">Reviews</a></li>
          <li><a href="/contact/" class="nav-contact-btn" data-hi="संपर्क करें" data-en="Contact Us">Contact Us</a></li>
        </ul>
      </nav>
    </div>
  </header>

  <section>
    <div style="text-align:center; margin-bottom:1.2rem;">
      <div class="sacred-badge">✦ Permanent English Editions ✦</div>
      <h1 class="section-title" style="margin-top:0.5rem;">English Articles</h1>
      <p class="section-subtitle">Curated English editions of Manas Manuj's scholarly writings on Sanatan Philosophy, Puranic Literature, and Vedic Science.</p>
    </div>

    <div class="mm-lang-hub-tabs" role="navigation" aria-label="Article Language Editions">
      <a href="/articles/" class="mm-lang-hub-tab">
        <strong>हिंदी लेख</strong>
        <span>${totalHindiCount} प्रकाशित लेख</span>
      </a>
      <a href="/en/articles/" class="mm-lang-hub-tab active" aria-current="page">
        <strong>English Articles</strong>
        <span>${enRecords.length} Published</span>
      </a>
    </div>

    <div class="cards-grid">
      ${cardsHtml}
    </div>
  </section>

  <footer>
    <div class="brand-title" style="font-size:1.35rem;" data-hi="मानस मनुज • लेखक एवं शोधकर्ता" data-en="Manas Manuj • Author & Researcher">Manas Manuj • Author & Researcher</div>
    <div class="footer-links">
      <a href="https://www.youtube.com/@ManasManuj" target="_blank" rel="noopener noreferrer">YouTube</a>
      <a href="https://www.facebook.com/manasmanuj" target="_blank" rel="noopener noreferrer">Facebook</a>
      <a href="https://www.instagram.com/manasmanuj/" target="_blank" rel="noopener noreferrer">Instagram</a>
      <a href="https://www.threads.com/@manasmanuj" target="_blank" rel="noopener noreferrer">Threads</a>
      <a href="${escapeHtml(WHATSAPP_CHANNEL_URL)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>
    </div>
    <div class="footer-links" style="margin-top:0.5rem;">
      <a href="/about/" data-hi="लेखक परिचय (About)" data-en="About Author">About Author</a>
      <a href="/books/" data-hi="पुस्तकें (Books)" data-en="Books">Books</a>
      <a href="/reviews/" data-hi="पाठक समीक्षाएँ (Reviews)" data-en="Reader Reviews">Reader Reviews</a>
      <a href="/contact/" data-hi="संपर्क करें (Contact Us)" data-en="Contact Us">Contact Us</a>
    </div>
    <div class="footer-links" style="margin-top:0.4rem;">
      <a href="/legal/privacy-policy" data-hi="गोपनीयता नीति (Privacy Policy)" data-en="Privacy Policy">Privacy Policy</a>
      <a href="/legal/terms" data-hi="नियम एवं शर्तें (Terms)" data-en="Terms & Conditions">Terms & Conditions</a>
      <a href="/legal/shipping-policy" data-hi="शिपिंग नीति (Shipping)" data-en="Shipping Policy">Shipping Policy</a>
      <a href="/legal/refund-policy" data-hi="रिफ़ंड नीति (Refund)" data-en="Refund Policy">Refund Policy</a>
      <a href="/legal/disclaimer" data-hi="अस्वीकरण (Disclaimer)" data-en="Disclaimer">Disclaimer</a>
    </div>
    <p style="font-size:0.88rem; margin-top:0.8rem;" data-hi="© 2026 मानस मनुज। सर्वाधिकार सुरक्षित।" data-en="© 2026 Manas Manuj. All rights reserved.">© 2026 Manas Manuj. All rights reserved.</p>
  </footer>

  <script src="../../js/main.js"></script>
</body>
</html>`;
}

function readJsonListSafe(filePath) {
  if (!fs.existsSync(filePath)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
    if (Array.isArray(raw)) return raw;
    if (raw && Array.isArray(raw.items)) return raw.items;
    if (raw && Array.isArray(raw.videos)) return raw.videos;
    if (raw && Array.isArray(raw.podcasts)) return raw.podcasts;
    return [];
  } catch (e) {
    return [];
  }
}

function buildSearchIndex(records, booksCatalog) {
  const index = [];

  for (const rec of records) {
    const art = rec.art;
    const title = String(art.title || "").trim();
    const category = String(art.category || "साहित्यिक चिंतन").trim();
    const excerpt = String(art.excerpt || "").trim();
    const plainBody = stripMarkdownToPlain(art.body || "");
    const roman = [
      devanagariToRoman(title),
      devanagariToRoman(category),
      devanagariToRoman(excerpt.slice(0, 260)),
      rec.slugKey.replace(/-/g, " ")
    ].filter(Boolean).join(" ");

    index.push({
      type: "article",
      lang: "hi",
      title,
      titleEn: rec.hasEn ? String(art.title_en || "").trim() : "",
      url: rec.cleanPath,
      enUrl: rec.hasEn ? rec.enPath : "",
      category,
      excerpt: excerpt || plainBody.slice(0, 180),
      body: plainBody.slice(0, 1800),
      roman,
      image: normalizeWebRootPath(art.cover_image),
      date: rec.pubMeta.shortDate
    });

    if (rec.hasEn) {
      const titleEn = String(art.title_en || "").trim();
      const excerptEn = String(art.excerpt_en || "").trim();
      const plainBodyEn = stripMarkdownToPlain(art.body_en || "");
      index.push({
        type: "article",
        lang: "en",
        title: titleEn,
        titleEn: titleEn,
        url: rec.enPath,
        category: translateCategoryEn(category),
        excerpt: excerptEn || plainBodyEn.slice(0, 180),
        body: plainBodyEn.slice(0, 1800),
        roman: `${titleEn} ${rec.enCleanSlug.replace(/-/g, " ")} ${rec.slugKey.replace(/-/g, " ")} english article`,
        image: normalizeWebRootPath(art.cover_image),
        date: rec.pubMeta.shortDate
      });
    }
  }

  index.push({
    type: "book",
    title: "सनातन गौरव गाथा — संपूर्ण त्रयी (3 भाग, 18 खंड, 108 अध्याय)",
    titleEn: "Sanatan Gaurav Gatha — Complete Trilogy (3 Volumes, 18 Khands, 108 Chapters)",
    url: "/books/sanatan-gaurav-gatha",
    category: "पुस्तक श्रृंखला",
    excerpt: "विज्ञान और अध्यात्म का महासंगम — तीन स्वतंत्र भागों में ब्रह्मांड-विज्ञान, वैदिक तकनीक, आयुर्वेद, इतिहास, योग और विश्वगुरु भारत का तार्किक समन्वय।",
    body: "सनातन गौरव गाथा त्रयी भाग 1 भाग 2 भाग 3 ब्रह्मांड चेतना संस्कृति वैदिक विज्ञान तकनीक आयुर्वेद इतिहास योग विश्वगुरु भारत",
    roman: "sanatan gaurav gatha trilogy series part 1 part 2 part 3 vedic science ayurveda yoga book pustak",
    image: "/images/sanatan-gaurav-gatha-part-1.png",
    date: ""
  });

  for (const key of Object.keys(booksCatalog)) {
    const b = booksCatalog[key];
    const isbnText = b.isbn ? ` ISBN ${b.isbn}` : "";
    index.push({
      type: "book",
      title: b.titleHi,
      titleEn: b.titleEn || "",
      url: normalizeWebRootPath(b.detailUrl),
      category: "पुस्तक",
      excerpt: b.descHi,
      body: `${b.descHi} ${b.descEn || ""} ${b.badgeHi || ""} ${b.badgeEn || ""}${isbnText}`,
      roman: `${devanagariToRoman(b.titleHi)} ${b.titleEn || ""} ${b.descEn || ""}${isbnText} book pustak order`,
      image: normalizeWebRootPath(b.img),
      date: ""
    });
  }

  const videos = readJsonListSafe(path.join(DATA_DIR, "videos.json"));
  for (const v of videos) {
    if (!v || !v.title) continue;
    const desc = v.description || v.excerpt || "";
    index.push({
      type: "video",
      title: String(v.title).trim(),
      titleEn: String(v.title_en || "").trim(),
      url: "/videos/",
      category: v.category || "वीडियो",
      excerpt: String(desc).trim(),
      body: String(desc).trim(),
      roman: `${devanagariToRoman(v.title)} ${devanagariToRoman(desc)} video youtube`,
      image: normalizeWebRootPath(v.thumbnail || v.cover_image || ""),
      date: String(v.date || "")
    });
  }

  const podcasts = readJsonListSafe(path.join(DATA_DIR, "podcasts.json"));
  for (const p of podcasts) {
    if (!p || !p.title) continue;
    const desc = p.description || p.excerpt || "";
    index.push({
      type: "podcast",
      title: String(p.title).trim(),
      titleEn: String(p.title_en || "").trim(),
      url: "/podcast/",
      category: p.category || "पॉडकास्ट",
      excerpt: String(desc).trim(),
      body: String(desc).trim(),
      roman: `${devanagariToRoman(p.title)} ${devanagariToRoman(desc)} podcast audio samvad`,
      image: normalizeWebRootPath(p.cover_image || ""),
      date: String(p.date || "")
    });
  }

  index.push(
    {
      type: "page",
      title: "English Articles — Manas Manuj",
      titleEn: "English Articles — Manas Manuj",
      url: "/en/articles/",
      category: "English Articles",
      excerpt: "Permanent English editions of Manas Manuj's scholarly articles on Sanatan Philosophy and Vedic Science.",
      body: "english articles sanatan philosophy puranic literature vedic science manas manuj",
      roman: "english articles sanatan philosophy vedic science manas manuj",
      image: "/images/author.jpg",
      date: ""
    },
    {
      type: "page",
      title: "मानस मनुज — लेखक एवं शोधकर्ता परिचय",
      titleEn: "Manas Manuj — Author & Researcher Biography",
      url: "/about/",
      category: "परिचय",
      excerpt: "सनातन दर्शन, पौराणिक साहित्य, वैदिक ब्रह्मांड-विज्ञान, काल-गणना, मंदिर वास्तुकला और भारतीय ज्ञान परंपरा के स्वतंत्र शोधकर्ता।",
      body: "मानस मनुज मनोज कुमार कांगड़ा हिमाचल प्रदेश चंडीगढ़ शिवशक्ति त्रिदेव गाथा सनातन गौरव गाथा महाशून्य बहु-ब्रह्मांड आयुर्वेद योग",
      roman: "manas manuj manoj kumar author researcher biography about himachal chandigarh vedic cosmology science",
      image: "/images/author.jpg",
      date: ""
    },
    {
      type: "page",
      title: "सभी पुस्तकें — मानस मनुज (Published & Upcoming Books)",
      titleEn: "All Books by Manas Manuj",
      url: "/books/",
      category: "पुस्तकें",
      excerpt: "मानस मनुज की प्रकाशित कृति 'शिवशक्ति त्रिदेव गाथा' एवं आगामी तीन-भागों की शोध त्रयी 'सनातन गौरव गाथा' का संपूर्ण संग्रह।",
      body: `पुस्तकें books shivshakti tridev gatha sanatan gaurav gatha hardcover autograph order prebook ISBN ${BOOK_SHIVSHAKTI_ISBN}`,
      roman: `pustakein books all books shivshakti tridev gatha sanatan gaurav gatha order isbn ${BOOK_SHIVSHAKTI_ISBN}`,
      image: "/images/shivshakti-front.jpg",
      date: ""
    },
    {
      type: "page",
      title: "पाठक समीक्षाएँ (Reader Reviews)",
      titleEn: "Reader Reviews & Testimonials",
      url: "/reviews/",
      category: "समीक्षाएँ",
      excerpt: "पाठकों के विचार, पुस्तक समीक्षाएँ और अपने अनुभव साझा करने का मंच।",
      body: "पाठक समीक्षाएँ reader reviews feedback shivshakti tridev gatha",
      roman: "pathak samiksha reader reviews feedback",
      image: "",
      date: ""
    },
    {
      type: "page",
      title: "संपर्क करें एवं पुस्तक ऑर्डर (Contact Us)",
      titleEn: "Contact Manas Manuj & Direct Book Order",
      url: "/contact/",
      category: "संपर्क",
      excerpt: "पुस्तक ऑर्डर, साहित्यिक संवाद, मीडिया संपर्क या मार्गदर्शन के लिए ईमेल द्वारा सीधे जुड़ें।",
      body: "संपर्क करें contact email booking guidance order book",
      roman: "sampark contact us email book order guidance consultation",
      image: "",
      date: ""
    }
  );

  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(SEARCH_INDEX_JSON, JSON.stringify({ updatedAt: new Date().toISOString(), items: index }, null, 2), "utf8");
}

function buildRssFeed(records) {
  const nowRfc = new Date().toUTCString();
  const itemsXml = records.slice(0, 30).map((rec) => {
    const title = rec.art.title || "साहित्यिक लेख";
    const desc = rec.art.excerpt || stripMarkdownToPlain(rec.art.body || "").slice(0, 260);
    const link = `${SITE_URL}${rec.cleanPath}`;
    const pubDate = new Date(rec.pubMeta.isoDate).toUTCString();
    const cat = rec.art.category || "साहित्यिक चिंतन";
    const imgUrl = rec.art.cover_image ? normalizeAssetAbsUrl(rec.art.cover_image) : "";
    let mediaTag = "";

    if (imgUrl) {
      let byteLen = 0;
      const mimeType = /\.png$/i.test(imgUrl)
        ? "image/png"
        : /\.webp$/i.test(imgUrl)
        ? "image/webp"
        : "image/jpeg";
      const relImg = String(rec.art.cover_image || "").replace(/^(\.\.\/|\.\/|\/)+/, "");
      const localImgPath = path.join(ROOT_DIR, relImg);
      try {
        if (relImg && fs.existsSync(localImgPath)) {
          byteLen = fs.statSync(localImgPath).size;
        }
      } catch (e) {}
      mediaTag = `\n      <enclosure url="${escapeXml(imgUrl)}" length="${byteLen}" type="${mimeType}" />`;
    }

    return `    <item>
      <title>${escapeXml(title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${escapeXml(pubDate)}</pubDate>
      <category>${escapeXml(cat)}</category>
      <description>${escapeXml(desc)}</description>${mediaTag}
    </item>`;
  }).join("\n");

  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>मानस मनुज — सनातन दर्शन, पौराणिक साहित्य एवं वैदिक विज्ञान</title>
    <link>${SITE_URL}/</link>
    <description>लेखक एवं शोधकर्ता मानस मनुज के नवीनतम साहित्यिक, दार्शनिक एवं वैदिक विज्ञान संबंधी शोध लेख।</description>
    <language>hi</language>
    <lastBuildDate>${escapeXml(nowRfc)}</lastBuildDate>
    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>`;

  fs.writeFileSync(path.join(ROOT_DIR, "rss.xml"), rss, "utf8");
}

function upsertSeoBlockInHtml(filePath, blockHtml) {
  if (!fs.existsSync(filePath)) return;
  let html = fs.readFileSync(filePath, "utf8");
  const wrapped = `<!-- MM_SEO_START -->\n${blockHtml}\n<!-- MM_SEO_END -->`;
  const markerRe = /<!-- MM_SEO_START -->[\s\S]*?<!-- MM_SEO_END -->/m;

  if (markerRe.test(html)) {
    html = html.replace(markerRe, () => wrapped);
  } else if (/<\/head>/i.test(html)) {
    html = html.replace(/<\/head>/i, () => `  ${wrapped}\n</head>`);
  } else {
    return;
  }
  fs.writeFileSync(filePath, html, "utf8");
}

function removeLegacySeoBlockFromHtml(filePath) {
  if (!fs.existsSync(filePath)) return;
  const orig = fs.readFileSync(filePath, "utf8");
  const cleaned = orig.replace(/\s*<!-- MM_SEO_START -->[\s\S]*?<!-- MM_SEO_END -->/m, "");
  if (cleaned !== orig) {
    fs.writeFileSync(filePath, cleaned, "utf8");
  }
}

function injectSeoIntoStaticPages() {
  const shivBookUrl = `${SITE_URL}/books/shivshakti-tridev-gatha`;
  const gauravBookUrl = `${SITE_URL}/books/sanatan-gaurav-gatha`;

  const homeSchema = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: "मानस मनुज — आधिकारिक साहित्यिक मंच",
        alternateName: "Manas Manuj",
        inLanguage: ["hi", "en"],
        author: { "@id": `${SITE_URL}/#author` },
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${SITE_URL}/?q={search_term_string}`
          },
          "query-input": "required name=search_term_string"
        }
      },
      {
        "@type": "Person",
        "@id": `${SITE_URL}/#author`,
        name: "मानस मनुज",
        alternateName: ["Manas Manuj", "मनोज कुमार", "Manoj Kumar"],
        url: `${SITE_URL}/about/`,
        mainEntityOfPage: `${SITE_URL}/about/`,
        image: `${SITE_URL}/images/author.jpg`,
        jobTitle: "Author & Independent Researcher",
        knowsAbout: [
          "Sanatan Philosophy",
          "Pauranik Literature",
          "Vedic Cosmology",
          "Indian Knowledge Systems",
          "Shivshakti Tridev Gatha",
          "Sanatan Gaurav Gatha"
        ],
        sameAs: AUTHOR_SAME_AS
      },
      {
        "@type": "Book",
        "@id": `${shivBookUrl}#book`,
        name: "शिवशक्ति त्रिदेव गाथा",
        alternateName: "ShivShakti Tridev Gatha",
        isbn: BOOK_SHIVSHAKTI_ISBN,
        author: { "@id": `${SITE_URL}/#author` },
        publisher: {
          "@type": "Organization",
          name: "भारतीय साहित्य संग्रह (Bhartiya Sahitya Sangrah)",
          url: "https://pustak.org"
        },
        inLanguage: "hi",
        bookFormat: "https://schema.org/Hardcover",
        numberOfPages: 480,
        image: `${SITE_URL}/images/shivshakti-front.jpg`,
        url: shivBookUrl,
        sameAs: BOOK_SHIVSHAKTI_SAME_AS,
        description: "महा-मंगलाचरण एवं 6 खंडों (109 अध्याय) में रचित काव्य ग्रंथ—श्लोक, दोहा-चौपाई और सरल हिंदी भावार्थ में सृष्टि, आदिशक्ति तथा त्रिदेवों की एकता।",
        offers: {
          "@type": "Offer",
          price: "800",
          priceCurrency: "INR",
          availability: "https://schema.org/InStock",
          url: `${SITE_URL}/?book=shivshakti-tridev-gatha#direct-order`
        }
      },
      {
        "@type": "BookSeries",
        "@id": `${gauravBookUrl}#bookseries`,
        name: "सनातन गौरव गाथा",
        alternateName: "Sanatan Gaurav Gatha",
        author: { "@id": `${SITE_URL}/#author` },
        inLanguage: "hi",
        image: `${SITE_URL}/images/sanatan-gaurav-gatha-part-1.png`,
        url: gauravBookUrl,
        description: "तीन भागों (18 खंड, 108 अध्याय) की महाशृंखला—प्राचीन भारतीय ऋषि-परंपरा, वैदिक ब्रह्मांड-विज्ञान, आयुर्वेद, वास्तुकला और आधुनिक विज्ञान का तार्किक समन्वय।",
        hasPart: [
          {
            "@type": "Book",
            position: 1,
            name: "सनातन गौरव गाथा — भाग 1: ब्रह्मांड, चेतना और संस्कृति",
            url: `${SITE_URL}/books/sanatan-gaurav-gatha-part-1`,
            image: `${SITE_URL}/images/sanatan-gaurav-gatha-part-1.png`
          },
          {
            "@type": "Book",
            position: 2,
            name: "सनातन गौरव गाथा — भाग 2: वैदिक विज्ञान, तकनीक और आयुर्वेद",
            url: `${SITE_URL}/books/sanatan-gaurav-gatha-part-2`,
            image: `${SITE_URL}/images/sanatan-gaurav-gatha-part-2.png`
          },
          {
            "@type": "Book",
            position: 3,
            name: "सनातन गौरव गाथा — भाग 3: इतिहास, योग और विश्वगुरु भारत",
            url: `${SITE_URL}/books/sanatan-gaurav-gatha-part-3`,
            image: `${SITE_URL}/images/sanatan-gaurav-gatha-part-3.png`
          }
        ]
      }
    ]
  }).replace(/<\//g, "<\\/");

  upsertSeoBlockInHtml(
    path.join(ROOT_DIR, "index.html"),
    `  <link rel="alternate" type="application/rss+xml" title="मानस मनुज — साहित्यिक लेख (RSS)" href="${SITE_URL}/rss.xml" />\n  <script type="application/ld+json">${homeSchema}</script>`
  );

  upsertSeoBlockInHtml(
    path.join(ROOT_DIR, "articles", "index.html"),
    `  <link rel="alternate" hreflang="hi" href="${SITE_URL}/articles/" />\n  <link rel="alternate" hreflang="en" href="${SITE_URL}/en/articles/" />\n  <link rel="alternate" hreflang="x-default" href="${SITE_URL}/articles/" />`
  );

  removeLegacySeoBlockFromHtml(path.join(ROOT_DIR, "books", "shivshakti-tridev-gatha.html"));
  removeLegacySeoBlockFromHtml(path.join(ROOT_DIR, "books", "sanatan-gaurav-gatha.html"));
  removeLegacySeoBlockFromHtml(path.join(ROOT_DIR, "books", "sanatan-gaurav-gatha-part-1.html"));
  removeLegacySeoBlockFromHtml(path.join(ROOT_DIR, "books", "sanatan-gaurav-gatha-part-2.html"));
  removeLegacySeoBlockFromHtml(path.join(ROOT_DIR, "books", "sanatan-gaurav-gatha-part-3.html"));
}

function injectHomeSubscribeBox() {
  const homePath = path.join(ROOT_DIR, "index.html");
  if (!fs.existsSync(homePath)) return;

  let html = fs.readFileSync(homePath, "utf8");
  const sectionHtml =
    `<!-- MM_SUBSCRIBE_START -->\n` +
    `    <section id="email-subscribe" style="padding-top:1.2rem; padding-bottom:2rem;">\n` +
    `${renderEmailSubscribeBoxHtml(true)}\n` +
    `${renderWhatsAppFollowBoxHtml(true)}\n` +
    `    </section>\n` +
    `    <!-- MM_SUBSCRIBE_END -->`;

  const markerRe = /<!-- MM_SUBSCRIBE_START -->[\s\S]*?<!-- MM_SUBSCRIBE_END -->/m;
  if (markerRe.test(html)) {
    html = html.replace(markerRe, () => sectionHtml);
  } else if (/<\/main>/i.test(html)) {
    html = html.replace(/<\/main>/i, () => `    ${sectionHtml}\n  </main>`);
  } else if (/<footer\b/i.test(html)) {
    html = html.replace(/<footer\b/i, (m) => `  ${sectionHtml}\n\n  ${m}`);
  } else {
    return;
  }

  fs.writeFileSync(homePath, html, "utf8");
}

function buildArticles() {
  if (!fs.existsSync(CONTENT_ARTICLES_DIR)) {
    fs.mkdirSync(CONTENT_ARTICLES_DIR, { recursive: true });
  }
  if (!fs.existsSync(ARTICLES_DIR)) {
    fs.mkdirSync(ARTICLES_DIR, { recursive: true });
  }
  if (!fs.existsSync(EN_ARTICLES_DIR)) {
    fs.mkdirSync(EN_ARTICLES_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  const files = fs
    .readdirSync(CONTENT_ARTICLES_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort();

  const loaded = files
    .map((file) => {
      try {
        const raw = JSON.parse(fs.readFileSync(path.join(CONTENT_ARTICLES_DIR, file), "utf8"));
        return { art: raw, sourceName: file, pubMeta: extractPublishedMeta(raw, file) };
      } catch (e) {
        return null;
      }
    })
    .filter((item) => item && item.art && item.art.title && String(item.art.title).trim() && !isArticleDraft(item.art))
    .sort((a, b) => {
      const diff = b.pubMeta.sortVal - a.pubMeta.sortVal;
      return diff !== 0 ? diff : b.sourceName.localeCompare(a.sourceName);
    });

  const usedEnSlugs = new Set();
  const records = loaded.map((item, idx) => {
    const fileName = makeSlug(item.art.slug, idx);
    const cleanSlug = fileName.replace(/\.html$/i, "");
    const cleanPath = `/articles/${cleanSlug}`;
    const hasEn = isArticleEnglishPublished(item.art);

    let enCleanSlug = cleanSlugBase(item.art.slug_en || "") || cleanSlug;
    if (hasEn) {
      if (usedEnSlugs.has(enCleanSlug)) {
        enCleanSlug = !usedEnSlugs.has(cleanSlug) ? cleanSlug : `${enCleanSlug}-${idx + 1}`;
      }
      usedEnSlugs.add(enCleanSlug);
    }
    const enFileName = `${enCleanSlug}.html`;
    const enPath = `/en/articles/${enCleanSlug}`;

    const slugKey = cleanSlugBase(item.art.slug || fileName);
    const titleKey = String(item.art.title || "").trim().toLowerCase();
    return {
      ...item,
      idx,
      fileName,
      cleanSlug,
      cleanPath,
      enFileName,
      enCleanSlug,
      enPath,
      hasEn,
      slugKey,
      titleKey,
      faqCount: 0
    };
  });

  const activeHtmlSet = new Set(records.map((r) => r.fileName));
  for (const existing of fs.readdirSync(ARTICLES_DIR)) {
    if (existing.endsWith(".html") && existing !== "index.html" && !activeHtmlSet.has(existing)) {
      fs.unlinkSync(path.join(ARTICLES_DIR, existing));
    }
  }

  const activeEnHtmlSet = new Set(records.filter((r) => r.hasEn).map((r) => r.enFileName));
  for (const existing of fs.readdirSync(EN_ARTICLES_DIR)) {
    if (existing.endsWith(".html") && existing !== "index.html" && !activeEnHtmlSet.has(existing)) {
      fs.unlinkSync(path.join(EN_ARTICLES_DIR, existing));
    }
  }

  const seriesLinks = records.map(() => ({ prev: null, next: null }));

  records.forEach((rec, i) => {
    if (rec.art.is_series !== true) return;
    const partStr = String(rec.art.series_part || "");
    if (partStr.includes("भाग 1") || partStr.includes("पहला")) return;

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
        url: prevRec.cleanPath,
        enUrl: prevRec.hasEn ? prevRec.enPath : "",
        title: prevRec.art.title || "पिछला भाग",
        titleEn: prevRec.hasEn ? prevRec.art.title_en : ""
      };
      if (!seriesLinks[prevIndex].next) {
        seriesLinks[prevIndex].next = {
          fileName: rec.fileName,
          url: rec.cleanPath,
          enUrl: rec.hasEn ? rec.enPath : "",
          title: rec.art.title || "अगला भाग",
          titleEn: rec.hasEn ? rec.art.title_en : ""
        };
      }
    }
  });

  const booksCatalog = loadBooksCatalog();

  records.forEach((rec, i) => {
    const outPath = path.join(ARTICLES_DIR, rec.fileName);
    fs.writeFileSync(outPath, renderArticlePage(rec, seriesLinks[i], booksCatalog, records, { isEn: false }), "utf8");

    if (rec.hasEn) {
      const enOutPath = path.join(EN_ARTICLES_DIR, rec.enFileName);
      fs.writeFileSync(enOutPath, renderArticlePage(rec, seriesLinks[i], booksCatalog, records, { isEn: true }), "utf8");
    }
  });

  const enRecords = records.filter((r) => r.hasEn);
  fs.writeFileSync(
    path.join(EN_ARTICLES_DIR, "index.html"),
    renderEnglishArticlesIndexPage(enRecords, records.length),
    "utf8"
  );

  const publicItems = records.map((rec) => ({
    title: rec.art.title || "",
    slug: rec.slugKey,
    slug_en: rec.hasEn ? rec.enCleanSlug : "",
    category: rec.art.category || "साहित्यिक चिंतन",
    category_en: translateCategoryEn(rec.art.category),
    cover_image: rec.art.cover_image || "",
    excerpt: rec.art.excerpt || "",
    is_series: rec.art.is_series === true,
    series_part: rec.art.is_series === true ? (rec.art.series_part || "") : "",
    featured: rec.art.featured !== false,
    date: rec.pubMeta.shortDate,
    en_published: rec.hasEn,
    title_en: rec.hasEn ? String(rec.art.title_en || "").trim() : "",
    excerpt_en: rec.hasEn ? String(rec.art.excerpt_en || "").trim() : "",
    en_url: rec.hasEn ? rec.enPath : ""
  }));

  fs.writeFileSync(ARTICLES_JSON, JSON.stringify({ items: publicItems }, null, 2), "utf8");
  return { records, enRecords, booksCatalog };
}

function collectHtmlFiles(dir, list = []) {
  const skipDirs = new Set([
    ".git", "node_modules", "admin", "netlify", "functions",
    "css", "js", "images", "data", "content"
  ]);
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!skipDirs.has(entry.name)) collectHtmlFiles(fullPath, list);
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

function getCanonicalUrlForHtmlFile(fullPath) {
  const rel = path.relative(ROOT_DIR, fullPath).split(path.sep).join("/");
  if (rel === "index.html") {
    return `${SITE_URL}/`;
  }
  if (rel.endsWith("/index.html")) {
    return `${SITE_URL}/${rel.slice(0, -10)}`;
  }
  return `${SITE_URL}/${rel.replace(/\.html$/i, "")}`;
}

function sitePathExistsOnDisk(webPath) {
  const clean = String(webPath || "").replace(/^\/+/, "").replace(/\/+$/, "");
  if (!clean) return fs.existsSync(path.join(ROOT_DIR, "index.html"));
  if (clean.endsWith(".html")) return fs.existsSync(path.join(ROOT_DIR, clean));
  return (
    fs.existsSync(path.join(ROOT_DIR, `${clean}.html`)) ||
    fs.existsSync(path.join(ROOT_DIR, clean, "index.html"))
  );
}

function normalizeInternalHref(rawHref, webDir) {
  const trimmed = String(rawHref || "").trim();
  if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("?")) return rawHref;
  if (trimmed.includes("${") || trimmed.includes("{{")) return rawHref;
  if (/^(?:mailto:|tel:|javascript:|data:|blob:|\/\/)/i.test(trimmed)) return rawHref;

  let isSameOriginAbs = false;
  let working = trimmed;

  if (/^https?:\/\//i.test(trimmed)) {
    const sitePrefixRe = /^https?:\/\/(?:www\.)?manasmanuj\.in(?=\/|$|\?|#)/i;
    if (!sitePrefixRe.test(trimmed)) return rawHref;
    isSameOriginAbs = true;
    working = trimmed.replace(sitePrefixRe, "") || "/";
  }

  const suffixIdx = working.search(/[?#]/);
  const pathPart = suffixIdx === -1 ? working : working.slice(0, suffixIdx);
  const suffix = suffixIdx === -1 ? "" : working.slice(suffixIdx);

  if (!pathPart) return rawHref;

  let resolved = pathPart.startsWith("/")
    ? path.posix.normalize(pathPart)
    : path.posix.resolve(webDir || "/", pathPart);

  if (!resolved.startsWith("/")) resolved = "/" + resolved;

  if (!pathPart.startsWith("/") && !pathPart.startsWith("./") && !pathPart.startsWith("../")) {
    const fromRoot = path.posix.resolve("/", pathPart);
    if (!sitePathExistsOnDisk(resolved) && sitePathExistsOnDisk(fromRoot)) {
      resolved = fromRoot;
    }
  }

  if (/^\/(?:admin|api|images|data|css|js|content|functions|netlify|\.netlify)(?:\/|$)/i.test(resolved)) {
    return rawHref;
  }

  const ext = path.posix.extname(resolved).toLowerCase();
  if (ext && ext !== ".html") {
    return rawHref;
  }

  let cleanPath = resolved;
  if (cleanPath === "/index.html") {
    cleanPath = "/";
  } else if (cleanPath.endsWith("/index.html")) {
    cleanPath = cleanPath.slice(0, -10);
  } else if (cleanPath.endsWith(".html")) {
    cleanPath = cleanPath.slice(0, -5);
  } else if (cleanPath !== "/") {
    const stripped = cleanPath.replace(/\/+$/, "");
    const dirIndex = path.join(ROOT_DIR, stripped.replace(/^\/+/, ""), "index.html");
    if (fs.existsSync(dirIndex) || pathPart.endsWith("/")) {
      cleanPath = `${stripped}/`;
    } else {
      cleanPath = stripped;
    }
  }

  return (isSameOriginAbs ? `${SITE_URL}${cleanPath}` : cleanPath) + suffix;
}

function cleanInternalHtmlLinks() {
  const htmlFiles = collectHtmlFiles(ROOT_DIR);
  const notFoundPath = path.join(ROOT_DIR, "404.html");
  if (fs.existsSync(notFoundPath)) {
    htmlFiles.push(notFoundPath);
  }

  let cleanedFiles = 0;
  let cleanedLinks = 0;

  for (const fullPath of htmlFiles) {
    const rel = path.relative(ROOT_DIR, fullPath).split(path.sep).join("/");
    const dirPart = path.posix.dirname(rel);
    const webDir = dirPart === "." ? "/" : `/${dirPart}/`;
    const origHtml = fs.readFileSync(fullPath, "utf8");

    let fileLinkCount = 0;
    const newHtml = origHtml.replace(
      /(<a\b[^>]*?\bhref\s*=\s*)(["'])([^"']+)\2/gi,
      (match, prefix, quote, rawHref) => {
        const updatedHref = normalizeInternalHref(rawHref, webDir);
        if (!updatedHref || updatedHref === rawHref) return match;
        fileLinkCount++;
        return `${prefix}${quote}${updatedHref}${quote}`;
      }
    );

    if (fileLinkCount > 0 && newHtml !== origHtml) {
      fs.writeFileSync(fullPath, newHtml, "utf8");
      cleanedFiles++;
      cleanedLinks += fileLinkCount;
    }
  }

  return { cleanedFiles, cleanedLinks };
}

function ensureCanonicalOnAllPages() {
  const htmlFiles = collectHtmlFiles(ROOT_DIR);
  let updatedCount = 0;

  for (const fullPath of htmlFiles) {
    const canonicalUrl = getCanonicalUrlForHtmlFile(fullPath);
    const canonicalTag = `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`;
    let html = fs.readFileSync(fullPath, "utf8");
    const headMatch = html.match(/<head\b[^>]*>[\s\S]*?<\/head>/i);
    if (!headMatch) continue;

    const origHead = headMatch[0];
    let newHead = origHead;
    const canonicalRe = /<link\b[^>]*\brel\s*=\s*["']canonical["'][^>]*>/i;

    if (canonicalRe.test(newHead)) {
      newHead = newHead.replace(canonicalRe, () => canonicalTag);
    } else {
      newHead = newHead.replace(/<\/head>/i, () => `  ${canonicalTag}\n</head>`);
    }

    const ogUrlRe = /<meta\b[^>]*\bproperty\s*=\s*["']og:url["'][^>]*>/i;
    if (ogUrlRe.test(newHead)) {
      newHead = newHead.replace(ogUrlRe, () => `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`);
    }

    if (newHead !== origHead) {
      html = html.replace(origHead, () => newHead);
      fs.writeFileSync(fullPath, html, "utf8");
      updatedCount++;
    }
  }

  return { totalPages: htmlFiles.length, updatedCount };
}

function ensureSocialPreviewMetaOnAllPages(records) {
  const htmlFiles = collectHtmlFiles(ROOT_DIR);
  const videos = readJsonListSafe(path.join(DATA_DIR, "videos.json"));
  const podcasts = readJsonListSafe(path.join(DATA_DIR, "podcasts.json"));

  let latestArticleImg = "";
  for (const rec of records) {
    if (rec && rec.art && rec.art.cover_image) {
      latestArticleImg = normalizeAssetAbsUrl(rec.art.cover_image);
      break;
    }
  }

  let latestVideoImg = "";
  for (const v of videos) {
    if (!v) continue;
    const rawImg = v.thumbnail || v.cover_image || v.image || "";
    const vUrl = v.url || v.videoUrl || v.link || "";
    const resolved = rawImg ? normalizeAssetAbsUrl(rawImg) : extractYoutubeThumbAbs(vUrl);
    if (resolved) {
      latestVideoImg = resolved;
      break;
    }
  }

  let latestPodcastImg = "";
  for (const p of podcasts) {
    if (!p) continue;
    const rawImg = p.cover_image || p.thumbnail || p.image || "";
    if (rawImg) {
      latestPodcastImg = normalizeAssetAbsUrl(rawImg);
      break;
    }
  }

  const defaultAuthorImg = `${SITE_URL}/images/author.jpg`;
  const markerRe = /\s*<!-- MM_SOCIAL_META_START -->[\s\S]*?<!-- MM_SOCIAL_META_END -->/m;
  let updatedCount = 0;

  for (const fullPath of htmlFiles) {
    const rel = path.relative(ROOT_DIR, fullPath).split(path.sep).join("/");
    let html = fs.readFileSync(fullPath, "utf8");
    const headMatch = html.match(/<head\b[^>]*>[\s\S]*?<\/head>/i);
    if (!headMatch) continue;

    const origHead = headMatch[0];
    const headWithoutBlock = origHead.replace(markerRe, "");

    if (/<meta\b[^>]*\bproperty\s*=\s*["']og:image["'][^>]*>/i.test(headWithoutBlock)) {
      const existingOgImg = extractMetaContent(headWithoutBlock, "property", "og:image");
      const ogMeta = resolveOgImageMeta(existingOgImg);
      if (ogMeta.isOgCard) {
        let upgradedHead = headWithoutBlock;
        upgradedHead = upsertMetaTag(upgradedHead, "property", "og:image", ogMeta.url);
        upgradedHead = upsertMetaTag(upgradedHead, "property", "og:image:secure_url", ogMeta.url);
        upgradedHead = upsertMetaTag(upgradedHead, "property", "og:image:type", ogMeta.type);
        upgradedHead = upsertMetaTag(upgradedHead, "property", "og:image:width", String(ogMeta.width));
        upgradedHead = upsertMetaTag(upgradedHead, "property", "og:image:height", String(ogMeta.height));
        upgradedHead = upsertMetaTag(upgradedHead, "name", "twitter:card", "summary_large_image");
        upgradedHead = upsertMetaTag(upgradedHead, "name", "twitter:image", ogMeta.url);
        if (upgradedHead !== origHead) {
          html = html.replace(origHead, () => upgradedHead);
          fs.writeFileSync(fullPath, html, "utf8");
          updatedCount++;
        }
      }
      continue;
    }

    const titleMatch = headWithoutBlock.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    const pageTitle = titleMatch
      ? titleMatch[1].replace(/\s+/g, " ").trim()
      : "मानस मनुज • लेखक एवं शोधकर्ता";

    const descMatch =
      headWithoutBlock.match(/<meta\b[^>]*\bname\s*=\s*["']description["'][^>]*\bcontent\s*=\s*(["'])([\s\S]*?)\1[^>]*>/i) ||
      headWithoutBlock.match(/<meta\b[^>]*\bcontent\s*=\s*(["'])([\s\S]*?)\1[^>]*\bname\s*=\s*["']description["'][^>]*>/i);
    const pageDesc = descMatch
      ? descMatch[2].replace(/\s+/g, " ").trim()
      : "मानस मनुज — सनातन दर्शन, पौराणिक साहित्य, वैदिक विज्ञान एवं आध्यात्मिक शोध मंच।";

    const canonicalUrl = getCanonicalUrlForHtmlFile(fullPath);

    let previewImg = defaultAuthorImg;
    if (rel === "videos/index.html" && latestVideoImg) {
      previewImg = latestVideoImg;
    } else if (rel === "podcast/index.html" && latestPodcastImg) {
      previewImg = latestPodcastImg;
    } else if ((rel === "articles/index.html" || rel === "en/articles/index.html") && latestArticleImg) {
      previewImg = latestArticleImg;
    } else if (rel === "books/index.html" || rel === "books/shivshakti-tridev-gatha.html") {
      previewImg = `${SITE_URL}/images/shivshakti-front.jpg`;
    } else if (rel === "books/sanatan-gaurav-gatha.html" || rel === "books/sanatan-gaurav-gatha-part-1.html") {
      previewImg = `${SITE_URL}/images/sanatan-gaurav-gatha-part-1.png`;
    } else if (rel === "books/sanatan-gaurav-gatha-part-2.html") {
      previewImg = `${SITE_URL}/images/sanatan-gaurav-gatha-part-2.png`;
    } else if (rel === "books/sanatan-gaurav-gatha-part-3.html") {
      previewImg = `${SITE_URL}/images/sanatan-gaurav-gatha-part-3.png`;
    }

    const ogMeta = resolveOgImageMeta(previewImg);
    const finalPreviewImg = ogMeta.url;

    const socialBlockLines = [
      `  <!-- MM_SOCIAL_META_START -->`,
      `  <meta property="og:type" content="website" />`,
      `  <meta property="og:site_name" content="मानस मनुज | Manas Manuj" />`,
      `  <meta property="og:title" content="${escapeHtml(pageTitle)}" />`,
      `  <meta property="og:description" content="${escapeHtml(pageDesc)}" />`,
      `  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
      `  <meta property="og:image" content="${escapeHtml(finalPreviewImg)}" />`,
      `  <meta property="og:image:secure_url" content="${escapeHtml(finalPreviewImg)}" />`
    ];
    if (ogMeta.isOgCard) {
      socialBlockLines.push(
        `  <meta property="og:image:type" content="${ogMeta.type}" />`,
        `  <meta property="og:image:width" content="${ogMeta.width}" />`,
        `  <meta property="og:image:height" content="${ogMeta.height}" />`
      );
    }
    socialBlockLines.push(
      `  <meta property="og:image:alt" content="${escapeHtml(pageTitle)}" />`,
      `  <meta name="twitter:card" content="summary_large_image" />`,
      `  <meta name="twitter:title" content="${escapeHtml(pageTitle)}" />`,
      `  <meta name="twitter:description" content="${escapeHtml(pageDesc)}" />`,
      `  <meta name="twitter:image" content="${escapeHtml(finalPreviewImg)}" />`,
      `  <!-- MM_SOCIAL_META_END -->`
    );
    const socialBlock = socialBlockLines.join("\n");

    const newHead = headWithoutBlock.replace(/<\/head>/i, () => `\n${socialBlock}\n</head>`);
    if (newHead !== origHead) {
      html = html.replace(origHead, () => newHead);
      fs.writeFileSync(fullPath, html, "utf8");
      updatedCount++;
    }
  }

  return updatedCount;
}

function syncHeaderNavLinks(html, relPath) {
  const rel = String(relPath || "");
  return String(html || "").replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, (navBlock) => {
    return navBlock.replace(/<a\b[^>]*>/gi, (openTag) => {
      let updated = openTag;
      const isAboutLink =
        /\bdata-en\s*=\s*["']About["']/i.test(updated) ||
        /\bhref\s*=\s*["'](?:\/|(?:\.\.\/)*)?(?:index\.html)?#about["']/i.test(updated);
      const isBooksLink =
        /\bdata-en\s*=\s*["']Books["']/i.test(updated) ||
        /\bhref\s*=\s*["'](?:\/|(?:\.\.\/)*)?(?:index\.html)?#books["']/i.test(updated);

      if (isAboutLink) {
        updated = updated.replace(/\bhref\s*=\s*(["'])[^"']*\1/i, 'href="/about/"');
        if (rel === "about/index.html") {
          if (/\bclass\s*=\s*(["'])([^"']*)\1/i.test(updated)) {
            updated = updated.replace(/\bclass\s*=\s*(["'])([^"']*)\1/i, (m, q, cls) =>
              /\bactive\b/.test(cls) ? m : `class=${q}${cls.trim()} active${q}`
            );
          } else {
            updated = updated.replace(/>$/, ' class="active">');
          }
        }
      } else if (isBooksLink) {
        updated = updated.replace(/\bhref\s*=\s*(["'])[^"']*\1/i, 'href="/books/"');
        if (rel.startsWith("books/")) {
          if (/\bclass\s*=\s*(["'])([^"']*)\1/i.test(updated)) {
            updated = updated.replace(/\bclass\s*=\s*(["'])([^"']*)\1/i, (m, q, cls) =>
              /\bactive\b/.test(cls) ? m : `class=${q}${cls.trim()} active${q}`
            );
          } else {
            updated = updated.replace(/>$/, ' class="active">');
          }
        }
      }
      return updated;
    });
  });
}

function wrapHeaderBrandLogo(html) {
  const out = String(html || "");
  if (out.includes('class="mm-logo-frame"')) {
    return out;
  }
  return out.replace(
    /<img\b([^>]*\bclass\s*=\s*["'][^"']*\bbrand-logo-img\b[^"']*["'][^>]*?)\s*\/?>/i,
    '<span class="mm-logo-frame"><img$1 /></span>'
  );
}

function injectWhatsAppSocialLinks(html, isHomePage) {
  let out = html
    .replace(/\s*<!-- MM_WA_HERO_START -->[\s\S]*?<!-- MM_WA_HERO_END -->/gm, "")
    .replace(/\s*<!-- MM_WA_FOOTER_START -->[\s\S]*?<!-- MM_WA_FOOTER_END -->/gm, "");

  const footerIdx = out.search(/<footer\b/i);
  let beforeFooter = footerIdx === -1 ? out : out.slice(0, footerIdx);
  let footerPart = footerIdx === -1 ? "" : out.slice(footerIdx);

  const threadsAnchorRe = /<a\b([^>]*href\s*=\s*["']https?:\/\/(?:www\.)?threads\.(?:com|net)\/[^"']*["'][^>]*)>[\s\S]*?<\/a>/i;

  if (isHomePage && beforeFooter) {
    beforeFooter = beforeFooter.replace(threadsAnchorRe, (fullMatch, attrs) => {
      const clsMatch = attrs.match(/\bclass\s*=\s*(["'])([^"']*)\1/i);
      const baseCls = clsMatch ? clsMatch[2] : "prime-social-link";
      const waCls = `${baseCls} mm-hero-wa-pill`;
      const moreCls = `${baseCls} mm-hero-more-pill`;
      return (
        `${fullMatch}\n` +
        `          <!-- MM_WA_HERO_START --><a href="${escapeHtml(WHATSAPP_CHANNEL_URL)}" target="_blank" rel="noopener noreferrer" class="${escapeHtml(waCls)}"><span class="mm-hero-wa-ico">${WHATSAPP_ICON_SVG}</span><span>WhatsApp</span></a>\n` +
        `          <a href="/about/#official-profiles" class="${escapeHtml(moreCls)}" title="सभी आधिकारिक मंच"><span class="mm-hero-more-ico">${SOCIAL_ICONS.more}</span><span data-hi="अन्य मंच →" data-en="More Profiles →">अन्य मंच →</span></a><!-- MM_WA_HERO_END -->`
      );
    });
  }

  if (footerPart) {
    const footerSocialItems = FOOTER_SOCIAL_PROFILES.map((p) => {
      const icoClass = p.icon === "whatsapp" ? "mm-ft-ico mm-ft-wa" : "mm-ft-ico";
      const labelHtml = p.labelHi !== p.labelEn
        ? `<span data-hi="${escapeHtml(p.labelHi)}" data-en="${escapeHtml(p.labelEn)}">${escapeHtml(p.labelHi)}</span>`
        : `<span>${escapeHtml(p.labelHi)}</span>`;
      return `      <a href="${escapeHtml(p.url)}" target="_blank" rel="me noopener noreferrer"><span class="${icoClass}">${SOCIAL_ICONS[p.icon] || ""}</span>${labelHtml}</a>`;
    }).join("\n");

    const footerSocialBlock =
      `<!-- MM_FOOTER_SOCIAL_START -->\n` +
      `    <div class="footer-links mm-footer-social-grid">\n` +
      `${footerSocialItems}\n` +
      `    </div>\n` +
      `    <!-- MM_FOOTER_SOCIAL_END -->`;

    const footerSocialMarkerRe = /<!-- MM_FOOTER_SOCIAL_START -->[\s\S]*?<!-- MM_FOOTER_SOCIAL_END -->/m;
    if (footerSocialMarkerRe.test(footerPart)) {
      footerPart = footerPart.replace(footerSocialMarkerRe, () => footerSocialBlock);
    } else {
      let replacedFooterSocial = false;
      footerPart = footerPart.replace(
        /<div\b[^>]*class\s*=\s*["'][^"']*\bfooter-links\b[^"']*["'][^>]*>[\s\S]*?<\/div>/gi,
        (match) => {
          if (!replacedFooterSocial && /youtube\.com|facebook\.com|instagram\.com/i.test(match)) {
            replacedFooterSocial = true;
            return footerSocialBlock;
          }
          return match;
        }
      );
    }
  }

  return beforeFooter + footerPart;
}

function ensurePwaAndSubscribeUiOnAllPages() {
  const htmlFiles = collectHtmlFiles(ROOT_DIR);
  const notFoundPath = path.join(ROOT_DIR, "404.html");
  if (fs.existsSync(notFoundPath)) {
    htmlFiles.push(notFoundPath);
  }

  const gaBlock = buildGa4HeadBlock();
  const gaMarkerRe = /<!-- MM_GA4_START -->[\s\S]*?<!-- MM_GA4_END -->/m;
  const uiCssMarkerRe = /<!-- MM_UI_CSS_START -->[\s\S]*?<!-- MM_UI_CSS_END -->/m;

  const uiCssBlock = `<!-- MM_UI_CSS_START -->
  <style>
    a.floating-whatsapp,
    .floating-whatsapp {
      display: none !important;
    }
    .mm-logo-frame {
      position: relative !important;
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      width: 56px !important;
      height: 56px !important;
      min-width: 56px !important;
      border-radius: 10px !important;
      overflow: hidden !important;
      border: 1.5px solid #D4A94E !important;
      background: #430C10 !important;
      box-shadow: 0 3px 10px rgba(0, 0, 0, 0.28) !important;
      flex-shrink: 0 !important;
      padding: 2px !important;
      margin: 0 !important;
    }
    .mm-logo-frame::after {
      content: "" !important;
      position: absolute !important;
      inset: 0 !important;
      border-radius: inherit !important;
      box-shadow: inset 0 0 0 1.5px #430C10 !important;
      pointer-events: none !important;
      z-index: 2 !important;
    }
    .mm-logo-frame .brand-logo-img {
      width: 100% !important;
      height: 100% !important;
      max-width: none !important;
      max-height: none !important;
      margin: 0 !important;
      padding: 0 !important;
      border: 0 !important;
      border-radius: 0 !important;
      background: #430C10 !important;
      object-fit: contain !important;
      object-position: center !important;
      transform: none !important;
      display: block !important;
    }
    @media (max-width: 768px) {
      .mm-logo-frame {
        width: 46px !important;
        height: 46px !important;
        min-width: 46px !important;
        border-radius: 9px !important;
      }
    }
    header nav ul li a,
    header nav a {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      gap: 0.38rem !important;
      white-space: nowrap !important;
      line-height: 1.25 !important;
    }
    header nav ul li a::before,
    header nav a::before {
      content: "" !important;
      display: none;
      width: 14px !important;
      height: 14px !important;
      flex-shrink: 0 !important;
      background-color: #E8C97A !important;
      opacity: 0.94;
      -webkit-mask-repeat: no-repeat !important;
      mask-repeat: no-repeat !important;
      -webkit-mask-position: center !important;
      mask-position: center !important;
      -webkit-mask-size: contain !important;
      mask-size: contain !important;
      transform: translateY(-0.5px);
      transition: background-color 0.18s ease, opacity 0.18s ease !important;
    }
    header nav ul li a.nav-contact-btn::before,
    header nav a.nav-contact-btn::before {
      background-color: #FFFFFF !important;
      opacity: 1;
    }
    header nav ul li a:hover::before,
    header nav ul li a.active::before,
    header nav a:hover::before,
    header nav a.active::before {
      background-color: #FFF6DC !important;
      opacity: 1;
    }
    header nav ul li a[data-en="Home"]::before,
    header nav ul li a[href="/"]::before,
    header nav ul li a[href="#home"]::before,
    header nav ul li a[href="/#home"]::before,
    header nav a[data-en="Home"]::before,
    header nav a[href="/"]::before,
    header nav a[href="#home"]::before,
    header nav a[href="/#home"]::before {
      display: inline-block !important;
      -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23000'%3E%3Cpath d='M11.47 3.84a.75.75 0 0 1 1.06 0l8.69 8.69a.75.75 0 1 0 1.06-1.06l-8.689-8.69a2.25 2.25 0 0 0-3.182 0l-8.69 8.69a.75.75 0 0 0 1.061 1.06l8.69-8.69Z'/%3E%3Cpath d='m12 5.432 8.159 8.159c.03.03.06.058.091.086v6.198c0 1.035-.84 1.875-1.875 1.875H15a.75.75 0 0 1-.75-.75v-4.5a.75.75 0 0 0-.75-.75h-3a.75.75 0 0 0-.75.75V21a.75.75 0 0 1-.75.75H5.625a1.875 1.875 0 0 1-1.875-1.875v-6.198a2.29 2.29 0 0 0 .091-.086L12 5.432Z'/%3E%3C/svg%3E") !important;
      mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23000'%3E%3Cpath d='M11.47 3.84a.75.75 0 0 1 1.06 0l8.69 8.69a.75.75 0 1 0 1.06-1.06l-8.689-8.69a2.25 2.25 0 0 0-3.182 0l-8.69 8.69a.75.75 0 0 0 1.061 1.06l8.69-8.69Z'/%3E%3Cpath d='m12 5.432 8.159 8.159c.03.03.06.058.091.086v6.198c0 1.035-.84 1.875-1.875 1.875H15a.75.75 0 0 1-.75-.75v-4.5a.75.75 0 0 0-.75-.75h-3a.75.75 0 0 0-.75.75V21a.75.75 0 0 1-.75.75H5.625a1.875 1.875 0 0 1-1.875-1.875v-6.198a2.29 2.29 0 0 0 .091-.086L12 5.432Z'/%3E%3C/svg%3E") !important;
    }
    header nav ul li a[data-en="About"]::before,
    header nav ul li a[href*="#about"]::before,
    header nav ul li a[href*="/about"]::before,
    header nav a[data-en="About"]::before,
    header nav a[href*="#about"]::before,
    header nav a[href*="/about"]::before {
      display: inline-block !important;
      -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23000'%3E%3Cpath fill-rule='evenodd' d='M7.5 6a4.5 4.5 0 1 1 9 0 4.5 4.5 0 0 1-9 0ZM3.751 20.105a8.25 8.25 0 0 1 16.498 0 .75.75 0 0 1-.437.695A18.683 18.683 0 0 1 12 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 0 1-.437-.695Z' clip-rule='evenodd'/%3E%3C/svg%3E") !important;
      mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23000'%3E%3Cpath fill-rule='evenodd' d='M7.5 6a4.5 4.5 0 1 1 9 0 4.5 4.5 0 0 1-9 0ZM3.751 20.105a8.25 8.25 0 0 1 16.498 0 .75.75 0 0 1-.437.695A18.683 18.683 0 0 1 12 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 0 1-.437-.695Z' clip-rule='evenodd'/%3E%3C/svg%3E") !important;
    }
    header nav ul li a[data-en="Books"]::before,
    header nav ul li a[href*="#books"]::before,
    header nav ul li a[href*="/books"]::before,
    header nav a[data-en="Books"]::before,
    header nav a[href*="#books"]::before,
    header nav a[href*="/books"]::before {
      display: inline-block !important;
      -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23000'%3E%3Cpath d='M11.25 4.533A9.707 9.707 0 0 0 6 3a9.735 9.735 0 0 0-3.25.555.75.75 0 0 0-.5.707v14.25a.75.75 0 0 0 1 .707A8.237 8.237 0 0 1 6 18.75c1.995 0 3.823.707 5.25 1.886V4.533ZM12.75 20.636A8.214 8.214 0 0 1 18 18.75c.966 0 1.89.166 2.75.47a.75.75 0 0 0 1-.708V4.262a.75.75 0 0 0-.5-.707A9.735 9.735 0 0 0 18 3a9.707 9.707 0 0 0-5.25 1.533v16.103Z'/%3E%3C/svg%3E") !important;
      mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23000'%3E%3Cpath d='M11.25 4.533A9.707 9.707 0 0 0 6 3a9.735 9.735 0 0 0-3.25.555.75.75 0 0 0-.5.707v14.25a.75.75 0 0 0 1 .707A8.237 8.237 0 0 1 6 18.75c1.995 0 3.823.707 5.25 1.886V4.533ZM12.75 20.636A8.214 8.214 0 0 1 18 18.75c.966 0 1.89.166 2.75.47a.75.75 0 0 0 1-.708V4.262a.75.75 0 0 0-.5-.707A9.735 9.735 0 0 0 18 3a9.707 9.707 0 0 0-5.25 1.533v16.103Z'/%3E%3C/svg%3E") !important;
    }
    header nav ul li a[data-en="Articles"]::before,
    header nav ul li a[href*="/articles"]::before,
    header nav a[data-en="Articles"]::before,
    header nav a[href*="/articles"]::before {
      display: inline-block !important;
      -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23000'%3E%3Cpath fill-rule='evenodd' d='M5.625 1.5c-1.036 0-1.875.84-1.875 1.875v17.25c0 1.035.84 1.875 1.875 1.875h12.75c1.035 0 1.875-.84 1.875-1.875V12.75A3.75 3.75 0 0 0 16.5 9h-1.875a1.875 1.875 0 0 1-1.875-1.875V5.25A3.75 3.75 0 0 0 9 1.5H5.625ZM7.5 15a.75.75 0 0 1 .75-.75h7.5a.75.75 0 0 1 0 1.5h-7.5A.75.75 0 0 1 7.5 15Zm.75 2.25a.75.75 0 0 0 0 1.5H12a.75.75 0 0 0 0-1.5H8.25Z' clip-rule='evenodd'/%3E%3Cpath d='M12.971 1.816A5.23 5.23 0 0 1 14.25 5.25v1.875c0 .207.168.375.375.375H16.5a5.23 5.23 0 0 1 3.434 1.279 9.768 9.768 0 0 0-6.963-6.963Z'/%3E%3C/svg%3E") !important;
      mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23000'%3E%3Cpath fill-rule='evenodd' d='M5.625 1.5c-1.036 0-1.875.84-1.875 1.875v17.25c0 1.035.84 1.875 1.875 1.875h12.75c1.035 0 1.875-.84 1.875-1.875V12.75A3.75 3.75 0 0 0 16.5 9h-1.875a1.875 1.875 0 0 1-1.875-1.875V5.25A3.75 3.75 0 0 0 9 1.5H5.625ZM7.5 15a.75.75 0 0 1 .75-.75h7.5a.75.75 0 0 1 0 1.5h-7.5A.75.75 0 0 1 7.5 15Zm.75 2.25a.75.75 0 0 0 0 1.5H12a.75.75 0 0 0 0-1.5H8.25Z' clip-rule='evenodd'/%3E%3Cpath d='M12.971 1.816A5.23 5.23 0 0 1 14.25 5.25v1.875c0 .207.168.375.375.375H16.5a5.23 5.23 0 0 1 3.434 1.279 9.768 9.768 0 0 0-6.963-6.963Z'/%3E%3C/svg%3E") !important;
    }
    header nav ul li a[data-en="Videos"]::before,
    header nav ul li a[href*="/videos"]::before,
    header nav a[data-en="Videos"]::before,
    header nav a[href*="/videos"]::before {
      display: inline-block !important;
      -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23000'%3E%3Cpath fill-rule='evenodd' d='M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12Zm14.024-.983a1.125 1.125 0 0 1 0 1.966l-5.603 3.113A1.125 1.125 0 0 1 9 15.113V8.887c0-.857.921-1.4 1.671-.983l5.603 3.113Z' clip-rule='evenodd'/%3E%3C/svg%3E") !important;
      mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23000'%3E%3Cpath fill-rule='evenodd' d='M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12Zm14.024-.983a1.125 1.125 0 0 1 0 1.966l-5.603 3.113A1.125 1.125 0 0 1 9 15.113V8.887c0-.857.921-1.4 1.671-.983l5.603 3.113Z' clip-rule='evenodd'/%3E%3C/svg%3E") !important;
    }
    header nav ul li a[data-en="Podcast"]::before,
    header nav ul li a[href*="/podcast"]::before,
    header nav a[data-en="Podcast"]::before,
    header nav a[href*="/podcast"]::before {
      display: inline-block !important;
      -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23000'%3E%3Cpath d='M8.25 4.5a3.75 3.75 0 1 1 7.5 0v8.25a3.75 3.75 0 1 1-7.5 0V4.5Z'/%3E%3Cpath d='M6 10.5a.75.75 0 0 1 .75.75v1.5a5.25 5.25 0 1 0 10.5 0v-1.5a.75.75 0 0 1 1.5 0v1.5a6.751 6.751 0 0 1-6 6.709v2.291h3a.75.75 0 0 1 0 1.5h-7.5a.75.75 0 0 1 0-1.5h3v-2.291a6.751 6.751 0 0 1-6-6.709v-1.5A.75.75 0 0 1 6 10.5Z'/%3E%3C/svg%3E") !important;
      mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23000'%3E%3Cpath d='M8.25 4.5a3.75 3.75 0 1 1 7.5 0v8.25a3.75 3.75 0 1 1-7.5 0V4.5Z'/%3E%3Cpath d='M6 10.5a.75.75 0 0 1 .75.75v1.5a5.25 5.25 0 1 0 10.5 0v-1.5a.75.75 0 0 1 1.5 0v1.5a6.751 6.751 0 0 1-6 6.709v2.291h3a.75.75 0 0 1 0 1.5h-7.5a.75.75 0 0 1 0-1.5h3v-2.291a6.751 6.751 0 0 1-6-6.709v-1.5A.75.75 0 0 1 6 10.5Z'/%3E%3C/svg%3E") !important;
    }
    header nav ul li a[data-en="Reviews"]::before,
    header nav ul li a[href*="/reviews"]::before,
    header nav a[data-en="Reviews"]::before,
    header nav a[href*="/reviews"]::before {
      display: inline-block !important;
      -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23000'%3E%3Cpath fill-rule='evenodd' d='M10.788 3.21c.448-1.077 1.976-1.077 2.424 0l2.082 5.006 5.404.434c1.164.093 1.636 1.545.749 2.305l-4.117 3.527 1.257 5.273c.271 1.136-.964 2.033-1.96 1.425L12 18.354 7.373 21.18c-.996.608-2.231-.29-1.96-1.425l1.257-5.273-4.117-3.527c-.887-.76-.415-2.212.749-2.305l5.404-.434 2.082-5.005Z' clip-rule='evenodd'/%3E%3C/svg%3E") !important;
      mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23000'%3E%3Cpath fill-rule='evenodd' d='M10.788 3.21c.448-1.077 1.976-1.077 2.424 0l2.082 5.006 5.404.434c1.164.093 1.636 1.545.749 2.305l-4.117 3.527 1.257 5.273c.271 1.136-.964 2.033-1.96 1.425L12 18.354 7.373 21.18c-.996.608-2.231-.29-1.96-1.425l1.257-5.273-4.117-3.527c-.887-.76-.415-2.212.749-2.305l5.404-.434 2.082-5.005Z' clip-rule='evenodd'/%3E%3C/svg%3E") !important;
    }
    header nav ul li a[data-en="Contact Us"]::before,
    header nav ul li a[href*="/contact"]::before,
    header nav ul li a.nav-contact-btn::before,
    header nav a[data-en="Contact Us"]::before,
    header nav a[href*="/contact"]::before,
    header nav a.nav-contact-btn::before {
      display: inline-block !important;
      -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23000'%3E%3Cpath d='M1.5 8.67v8.58a3 3 0 0 0 3 3h15a3 3 0 0 0 3-3V8.67l-8.928 5.493a3 3 0 0 1-3.144 0L1.5 8.67Z'/%3E%3Cpath d='M22.5 6.908V6.75a3 3 0 0 0-3-3h-15a3 3 0 0 0-3 3v.158l9.714 5.978a1.5 1.5 0 0 0 1.572 0L22.5 6.908Z'/%3E%3C/svg%3E") !important;
      mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23000'%3E%3Cpath d='M1.5 8.67v8.58a3 3 0 0 0 3 3h15a3 3 0 0 0 3-3V8.67l-8.928 5.493a3 3 0 0 1-3.144 0L1.5 8.67Z'/%3E%3Cpath d='M22.5 6.908V6.75a3 3 0 0 0-3-3h-15a3 3 0 0 0-3 3v.158l9.714 5.978a1.5 1.5 0 0 0 1.572 0L22.5 6.908Z'/%3E%3C/svg%3E") !important;
    }
    @media (max-width: 900px) {
      header nav ul#navList.show,
      header nav ul.show {
        display: grid !important;
        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
        gap: 0.52rem !important;
        width: 100% !important;
        padding: 0.7rem 0.15rem 0.45rem !important;
        margin: 0 !important;
        box-sizing: border-box !important;
      }
      header nav ul#navList.show li,
      header nav ul.show li {
        width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
        border: 0 !important;
        list-style: none !important;
      }
      header nav ul#navList.show li:last-child:nth-child(odd),
      header nav ul.show li:last-child:nth-child(odd) {
        grid-column: 1 / -1 !important;
      }
      header nav ul li a,
      header nav a {
        display: flex !important;
        width: 100% !important;
        min-height: 44px !important;
        box-sizing: border-box !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 0.42rem !important;
        padding: 0.54rem 0.65rem !important;
        margin: 0 !important;
        font-size: 0.89rem !important;
        font-weight: 600 !important;
        border-radius: 999px !important;
        border: 1px solid rgba(212, 169, 78, 0.52) !important;
        background: rgba(255, 255, 255, 0.06) !important;
        color: #FFF8EC !important;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.16) !important;
        transition: background-color 0.18s ease, border-color 0.18s ease, transform 0.15s ease !important;
      }
      header nav ul li a:hover,
      header nav ul li a.active,
      header nav a:hover,
      header nav a.active {
        background: rgba(200, 155, 60, 0.24) !important;
        border-color: #E8C97A !important;
        color: #FFFFFF !important;
        font-weight: 700 !important;
      }
      header nav ul li a.nav-contact-btn,
      header nav a.nav-contact-btn {
        background: linear-gradient(135deg, #C25A1A 0%, #9E3F0A 100%) !important;
        border-color: #E2BE6C !important;
        color: #FFFFFF !important;
        font-weight: 700 !important;
      }
      header nav ul li a::before,
      header nav a::before {
        width: 15px !important;
        height: 15px !important;
      }
    }
    footer .footer-links {
      display: grid !important;
      grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)) !important;
      gap: 0.52rem !important;
      max-width: 860px !important;
      margin: 0.65rem auto 0 !important;
      padding: 0 0.2rem !important;
      box-sizing: border-box !important;
    }
    footer .footer-links.mm-footer-social-grid {
      grid-template-columns: repeat(auto-fit, minmax(145px, 1fr)) !important;
      margin-top: 0.95rem !important;
      padding-bottom: 0.85rem !important;
      border-bottom: 1px solid rgba(212, 169, 78, 0.25) !important;
    }
    footer .footer-links a {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      gap: 0.42rem !important;
      width: 100% !important;
      min-height: 40px !important;
      padding: 0.44rem 0.72rem !important;
      margin: 0 !important;
      box-sizing: border-box !important;
      border-radius: 999px !important;
      border: 1px solid rgba(212, 169, 78, 0.52) !important;
      background: rgba(255, 255, 255, 0.05) !important;
      color: #FFF8EC !important;
      font-size: 0.87rem !important;
      font-weight: 500 !important;
      line-height: 1.28 !important;
      text-align: center !important;
      text-decoration: none !important;
      transition: background-color 0.18s ease, border-color 0.18s ease, transform 0.15s ease !important;
    }
    footer .footer-links a:hover {
      background: rgba(200, 155, 60, 0.22) !important;
      border-color: #E8C97A !important;
      color: #FFFFFF !important;
      transform: translateY(-1px) !important;
    }
    .mm-ft-ico {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      color: #E8C97A !important;
      flex-shrink: 0 !important;
      line-height: 1 !important;
    }
    .mm-ft-ico svg {
      width: 15px !important;
      height: 15px !important;
      display: block !important;
    }
    .mm-ft-ico.mm-ft-wa svg {
      fill: currentColor !important;
    }
    @media (max-width: 640px) {
      footer .footer-links,
      footer .footer-links.mm-footer-social-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
        gap: 0.48rem !important;
        max-width: 100% !important;
      }
      footer .footer-links a {
        font-size: 0.82rem !important;
        padding: 0.42rem 0.5rem !important;
        min-height: 38px !important;
        gap: 0.36rem !important;
      }
      footer .footer-links a:last-child:nth-child(odd) {
        grid-column: 1 / -1 !important;
        max-width: 230px !important;
        justify-self: center !important;
      }
    }
    .mm-wa-float-btn {
      position: fixed;
      right: 16px;
      bottom: 18px;
      z-index: 950;
      display: inline-flex;
      align-items: center;
      gap: 0.42rem;
      padding: 0.52rem 0.9rem;
      border-radius: 999px;
      background: linear-gradient(135deg, #1E8E4A 0%, #146C36 100%);
      color: #FFFFFF !important;
      border: 1.5px solid rgba(246, 230, 188, 0.65);
      font-family: inherit;
      font-size: 0.82rem;
      font-weight: 700;
      line-height: 1.2;
      text-decoration: none !important;
      white-space: nowrap;
      box-shadow: 0 8px 22px rgba(20, 108, 54, 0.34);
      transition: transform 0.18s ease, box-shadow 0.18s ease, filter 0.18s ease;
    }
    .mm-wa-float-btn:hover {
      transform: translateY(-2px);
      filter: brightness(1.06);
      box-shadow: 0 10px 26px rgba(20, 108, 54, 0.44);
    }
    .mm-wa-float-btn svg {
      width: 17px;
      height: 17px;
      fill: currentColor;
      flex-shrink: 0;
    }
    .mm-hero-wa-pill {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      gap: 0.42rem !important;
    }
    .mm-hero-wa-ico {
      display: inline-flex;
      align-items: center;
      line-height: 1;
    }
    .mm-hero-wa-ico svg {
      width: 16px;
      height: 16px;
      fill: #1E8E4A;
      display: block;
    }
    .mm-hero-more-pill {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      gap: 0.38rem !important;
      background: linear-gradient(135deg, #FBF1DC 0%, #F5E2B8 100%) !important;
      border-color: #C89B3C !important;
      color: #5E1419 !important;
    }
    .mm-hero-more-pill:hover {
      background: #5E1419 !important;
      color: #FFFFFF !important;
    }
    .mm-hero-more-ico {
      display: inline-flex;
      align-items: center;
      line-height: 1;
    }
    .mm-hero-more-ico svg {
      width: 14px;
      height: 14px;
      fill: currentColor;
      display: block;
    }
    @media (max-width: 480px) {
      .prime-social-bar { gap: 0.44rem !important; }
      .prime-social-link { padding: 0.38rem 0.7rem !important; font-size: 0.81rem !important; }
    }
    #mmSubscribeModal.mm-sub-overlay {
      background: rgba(24, 6, 8, 0.72);
      backdrop-filter: blur(5px);
      -webkit-backdrop-filter: blur(5px);
      padding: 1rem;
    }
    #mmSubscribeModal .mm-sub-modal {
      position: relative;
      width: 100%;
      max-width: 440px;
      background: linear-gradient(180deg, #FFFDF9 0%, #FAF3E6 100%);
      border: 1.5px solid #D4A94E;
      border-radius: 18px;
      padding: 2.35rem 1.7rem 1.85rem;
      box-shadow: 0 24px 60px rgba(24, 5, 7, 0.42), 0 0 0 1px rgba(255, 255, 255, 0.55) inset;
      text-align: center;
      overflow: hidden;
    }
    #mmSubscribeModal .mm-sub-modal::before {
      content: "";
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 5px;
      background: linear-gradient(90deg, #5E1419 0%, #C89B3C 50%, #5E1419 100%);
    }
    #mmSubscribeModal .mm-sub-close {
      position: absolute;
      top: 14px;
      right: 14px;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 1px solid rgba(94, 20, 25, 0.16);
      background: #FFFFFF;
      color: #5E1419;
      font-size: 0.95rem;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: background 0.2s ease, transform 0.2s ease;
    }
    #mmSubscribeModal .mm-sub-close:hover {
      background: #F5E6CC;
      transform: scale(1.05);
    }
    .mm-sub-badge {
      display: inline-block;
      margin-bottom: 0.85rem !important;
      padding: 0.32rem 0.95rem;
      font-size: 0.78rem;
      font-weight: 700;
      letter-spacing: 0.03em;
      color: #6B1A1F;
      background: #FBF1DC;
      border: 1px solid #DFB969;
      border-radius: 999px;
    }
    #mmSubscribeModal .mm-sub-modal h3 {
      margin: 0 0 0.6rem;
      font-family: "Noto Serif Devanagari", Georgia, serif;
      font-size: 1.38rem;
      font-weight: 800;
      line-height: 1.38;
      color: #4A0E12;
    }
    #mmSubscribeModal .mm-sub-modal p {
      margin: 0 auto 1.35rem;
      max-width: 34ch;
      font-size: 0.95rem;
      line-height: 1.62;
      color: #5C4638;
    }
    #mmSubscribeModal .mm-subscribe-form {
      display: flex;
      flex-direction: column;
      gap: 0.8rem;
    }
    #mmSubscribeModal .mm-subscribe-form .mm-sub-submit-btn {
      width: 100%;
    }
    .mm-subscribe-box .mm-subscribe-form {
      display: flex !important;
      flex-direction: row !important;
      align-items: stretch !important;
      justify-content: center !important;
      gap: 0.7rem !important;
      width: 100% !important;
      max-width: 560px !important;
      margin: 0 auto !important;
      box-sizing: border-box !important;
    }
    .mm-subscribe-box .mm-subscribe-form input[type="email"] {
      flex: 1 1 auto !important;
      min-width: 0 !important;
      width: auto !important;
      margin: 0 !important;
    }
    .mm-subscribe-box .mm-subscribe-form .mm-sub-submit-btn {
      flex: 0 0 auto !important;
      width: auto !important;
      min-width: 155px !important;
      padding: 0.85rem 1.55rem !important;
      font-size: 1.05rem !important;
      white-space: nowrap !important;
      margin: 0 !important;
    }
    @media (max-width: 600px) {
      .mm-subscribe-box .mm-subscribe-form { flex-direction: column !important; }
      .mm-subscribe-box .mm-subscribe-form input[type="email"],
      .mm-subscribe-box .mm-subscribe-form .mm-sub-submit-btn {
        width: 100% !important;
        min-width: 0 !important;
      }
    }
    .mm-subscribe-form input[type="email"] {
      width: 100%;
      box-sizing: border-box;
      padding: 0.9rem 1.05rem;
      font-size: 0.98rem;
      color: #2B1810;
      background: #FFFFFF;
      border: 1.5px solid #D8C5A5;
      border-radius: 10px;
      outline: none;
      transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }
    .mm-subscribe-form input[type="email"]:focus {
      border-color: #9A3412;
      box-shadow: 0 0 0 3px rgba(200, 155, 60, 0.25);
    }
    .mm-subscribe-form .mm-sub-submit-btn {
      padding: 0.95rem 1.4rem;
      font-size: 1.18rem !important;
      font-weight: 800 !important;
      letter-spacing: 0.03em;
      color: #FFFFFF !important;
      background: linear-gradient(135deg, #6E161D 0%, #9E3B16 100%) !important;
      border: 1px solid rgba(200, 155, 60, 0.45) !important;
      border-radius: 10px !important;
      box-shadow: 0 8px 20px rgba(94, 20, 25, 0.24);
      cursor: pointer;
      transition: transform 0.18s ease, box-shadow 0.18s ease, background 0.2s ease;
    }
    .mm-subscribe-form .mm-sub-submit-btn:hover:not(:disabled) {
      transform: translateY(-1px);
      box-shadow: 0 10px 24px rgba(94, 20, 25, 0.32);
    }
    .mm-subscribe-form .mm-sub-submit-btn.is-subscribed {
      background: linear-gradient(135deg, #166534 0%, #15803D 100%) !important;
      border-color: #86EFAC !important;
      box-shadow: 0 6px 16px rgba(21, 128, 61, 0.25);
    }
    .mm-sub-status {
      margin-top: 0.85rem;
      border-radius: 10px;
      font-size: 0.94rem;
      font-weight: 600;
    }
    .mm-sub-status.success {
      background: #ECFDF5;
      color: #166534;
      border: 1px solid #86EFAC;
      padding: 0.72rem 0.9rem;
    }
    .mm-sub-status.error {
      background: #FEF2F2;
      color: #991B1B;
      border: 1px solid #FCA5A5;
      padding: 0.72rem 0.9rem;
    }
    .mm-sub-open-btn { font-weight: 700 !important; }
    .mm-wa-follow-box {
      margin: 1.5rem auto 0;
      padding: 1.55rem 1.4rem;
      background: linear-gradient(180deg, #FFFDF9 0%, #F2FBF5 100%);
      border: 1.5px solid #B7DEC5;
      border-top: 4px solid #1E8E4A;
      border-radius: 16px;
      text-align: center;
      box-shadow: 0 8px 24px rgba(21, 115, 59, 0.08);
    }
    .mm-wa-badge {
      display: inline-block;
      margin-bottom: 0.65rem;
      padding: 0.28rem 0.9rem;
      font-size: 0.78rem;
      font-weight: 700;
      letter-spacing: 0.02em;
      color: #14532D;
      background: #E6F7EC;
      border: 1px solid #9BD5B0;
      border-radius: 999px;
    }
    .mm-wa-follow-box h2,
    .mm-wa-follow-box h3 {
      margin: 0.15rem 0 0.5rem;
      font-family: "Noto Serif Devanagari", Georgia, serif;
      font-size: 1.32rem;
      font-weight: 800;
      color: #4A0E12;
      line-height: 1.4;
    }
    .mm-wa-follow-desc {
      margin: 0 auto 1.15rem;
      max-width: 48ch;
      font-size: 0.95rem;
      line-height: 1.65;
      color: #4E3E35;
    }
    .mm-wa-follow-cta {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.55rem;
      padding: 0.85rem 1.55rem;
      border-radius: 10px;
      background: linear-gradient(135deg, #1E8E4A 0%, #146C36 100%);
      color: #FFFFFF !important;
      border: 1px solid rgba(200, 155, 60, 0.45);
      font-size: 1.04rem;
      font-weight: 800;
      text-decoration: none !important;
      box-shadow: 0 8px 20px rgba(20, 108, 54, 0.24);
      transition: transform 0.18s ease, box-shadow 0.18s ease, filter 0.18s ease;
    }
    .mm-wa-follow-cta:hover {
      transform: translateY(-1px);
      filter: brightness(1.06);
      box-shadow: 0 10px 24px rgba(20, 108, 54, 0.32);
    }
    .mm-wa-follow-cta svg {
      width: 20px;
      height: 20px;
      fill: currentColor;
      flex-shrink: 0;
    }
    @media (max-width: 480px) {
      .mm-wa-float-btn {
        right: 12px;
        bottom: 14px;
        padding: 0.46rem 0.78rem;
        font-size: 0.78rem;
        gap: 0.34rem;
      }
      .mm-wa-float-btn svg { width: 15px; height: 15px; }
      .hero .sacred-badge,
      section:first-of-type .sacred-badge {
        font-size: 0.74rem;
        padding: 0.34rem 0.72rem;
        line-height: 1.45;
      }
    }
  </style>
  <!-- MM_UI_CSS_END -->`;

  const pwaAndModalBlock = `<!-- MM_PWA_START -->
  <a href="${escapeHtml(WHATSAPP_CHANNEL_URL)}" target="_blank" rel="noopener noreferrer" class="mm-wa-float-btn" aria-label="WhatsApp Channel फ़ॉलो करें" title="WhatsApp Channel">
    ${WHATSAPP_ICON_SVG}
    <span data-hi="WhatsApp फ़ॉलो" data-en="Follow WhatsApp">WhatsApp फ़ॉलो</span>
  </a>
  <div id="mmSubscribeModal" class="mm-sub-overlay" role="dialog" aria-modal="true" aria-labelledby="mmSubModalTitle" onclick="if(event.target.id==='mmSubscribeModal') closeMmSubscribeModal()">
    <div class="mm-sub-modal">
      <button type="button" class="mm-sub-close" onclick="closeMmSubscribeModal()" aria-label="बंद करें">✕</button>
      <div class="sacred-badge mm-sub-badge" data-hi="✦ मानस मनुज • ईमेल अपडेट्स ✦" data-en="✦ Manas Manuj • Email Updates ✦">✦ मानस मनुज • ईमेल अपडेट्स ✦</div>
      <h3 id="mmSubModalTitle" data-hi="नए साहित्यिक लेख सीधे अपने ईमेल पर पाएँ" data-en="Receive New Literary Articles in Your Inbox">नए साहित्यिक लेख सीधे अपने ईमेल पर पाएँ</h3>
      <p data-hi="नए शोध-लेख, पुस्तकें, वीडियो एवं पॉडकास्ट सीधे अपने ईमेल पर प्राप्त करें।" data-en="Get newly published research articles, books, videos, and podcasts directly in your inbox.">
        नए शोध-लेख, पुस्तकें, वीडियो एवं पॉडकास्ट सीधे अपने ईमेल पर प्राप्त करें।
      </p>
      <form action="${escapeHtml(SUBSCRIBE_API_URL)}" method="POST" class="mm-subscribe-form" onsubmit="return handleMmBrevoSubscribe(event, this)">
        <input type="email" id="mmSubModalEmail" name="email" required placeholder="अपना ईमेल पता लिखें" data-ph-hi="अपना ईमेल पता लिखें" data-ph-en="Enter your email address" aria-label="ईमेल पता (Email Address)" autocomplete="email" oninput="resetMmSubButton(this)" />
        <button type="submit" class="btn btn-primary mm-sub-submit-btn" data-hi="सब्सक्राइब" data-en="Subscribe">सब्सक्राइब</button>
      </form>
      <div class="mm-sub-status" aria-live="polite"></div>
    </div>
  </div>
  <script>
    (function () {
      function getSiteLang() {
        return document.documentElement.getAttribute("data-site-lang") || "hi";
      }

      function syncMmSubscribePlaceholders() {
        var lang = getSiteLang();
        document.querySelectorAll(".mm-subscribe-form input[data-ph-hi]").forEach(function (inp) {
          inp.placeholder = lang === "en" ? inp.getAttribute("data-ph-en") : inp.getAttribute("data-ph-hi");
        });
      }

      window.resetMmSubButton = function (inputEl) {
        if (!inputEl || !inputEl.form) return;
        var btn = inputEl.form.querySelector(".mm-sub-submit-btn");
        var statusEl = inputEl.form.parentNode ? inputEl.form.parentNode.querySelector(".mm-sub-status") : null;
        if (btn && btn.classList.contains("is-subscribed")) {
          var lang = getSiteLang();
          btn.classList.remove("is-subscribed");
          btn.setAttribute("data-hi", "सब्सक्राइब");
          btn.setAttribute("data-en", "Subscribe");
          btn.textContent = lang === "en" ? "Subscribe" : "सब्सक्राइब";
        }
        if (statusEl && statusEl.classList.contains("show")) {
          statusEl.className = "mm-sub-status";
          statusEl.textContent = "";
        }
      };

      window.openMmSubscribeModal = function () {
        var modal = document.getElementById("mmSubscribeModal");
        if (!modal) return;
        var lang = getSiteLang();
        syncMmSubscribePlaceholders();
        var btn = modal.querySelector(".mm-sub-submit-btn");
        if (btn) {
          btn.disabled = false;
          btn.classList.remove("is-subscribed");
          btn.setAttribute("data-hi", "सब्सक्राइब");
          btn.setAttribute("data-en", "Subscribe");
          btn.textContent = lang === "en" ? "Subscribe" : "सब्सक्राइब";
        }
        var st = modal.querySelector(".mm-sub-status");
        if (st) {
          st.className = "mm-sub-status";
          st.textContent = "";
        }
        modal.classList.add("open");
        document.body.style.overflow = "hidden";
        var input = document.getElementById("mmSubModalEmail");
        if (input) setTimeout(function () { input.focus(); }, 120);
      };

      window.closeMmSubscribeModal = function () {
        var modal = document.getElementById("mmSubscribeModal");
        if (!modal) return;
        modal.classList.remove("open");
        document.body.style.overflow = "";
      };

      window.handleMmBrevoSubscribe = function (ev, form) {
        if (ev && ev.preventDefault) ev.preventDefault();
        if (!form) return false;
        var emailInput = form.querySelector('input[name="email"]');
        var email = emailInput ? emailInput.value.trim() : "";
        if (!email) return false;

        var btn = form.querySelector('button[type="submit"]');
        var statusEl = form.parentNode ? form.parentNode.querySelector(".mm-sub-status") : null;
        var lang = getSiteLang();

        if (btn) {
          btn.disabled = true;
          btn.classList.remove("is-subscribed");
          btn.textContent = lang === "en" ? "Please wait..." : "प्रतीक्षा करें...";
        }
        if (statusEl) {
          statusEl.className = "mm-sub-status";
          statusEl.textContent = "";
        }

        fetch("${escapeHtml(SUBSCRIBE_API_URL)}", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email })
        })
          .then(function (res) {
            return res.json().catch(function () { return { ok: false }; });
          })
          .then(function (data) {
            if (data && data.ok) {
              if (btn) {
                btn.disabled = false;
                btn.classList.add("is-subscribed");
                btn.setAttribute("data-hi", "✓ सब्सक्राइब्ड");
                btn.setAttribute("data-en", "✓ Subscribed");
                btn.textContent = lang === "en" ? "✓ Subscribed" : "✓ सब्सक्राइब्ड";
              }
              if (statusEl) {
                statusEl.textContent = lang === "en"
                  ? "✓ Subscribed successfully!"
                  : "✓ आप सफलतापूर्वक सब्सक्राइब्ड हो गए हैं।";
                statusEl.className = "mm-sub-status show success";
              }
              if (emailInput) emailInput.value = "";
            } else {
              if (btn) {
                btn.disabled = false;
                btn.classList.remove("is-subscribed");
                btn.setAttribute("data-hi", "सब्सक्राइब");
                btn.setAttribute("data-en", "Subscribe");
                btn.textContent = lang === "en" ? "Subscribe" : "सब्सक्राइब";
              }
              if (statusEl) {
                statusEl.textContent = lang === "en"
                  ? "⚠️ Please enter a valid email address or try again shortly."
                  : "⚠️ कृपया सही ईमेल पता लिखें या थोड़ी देर बाद पुनः प्रयास करें।";
                statusEl.className = "mm-sub-status show error";
              }
            }
          })
          .catch(function () {
            if (btn) {
              btn.disabled = false;
              btn.classList.remove("is-subscribed");
              btn.setAttribute("data-hi", "सब्सक्राइब");
              btn.setAttribute("data-en", "Subscribe");
              btn.textContent = lang === "en" ? "Subscribe" : "सब्सक्राइब";
            }
            if (statusEl) {
              statusEl.textContent = lang === "en"
                ? "⚠️ Network error. Please try again in a moment."
                : "⚠️ नेटवर्क त्रुटि हुई। कृपया कुछ क्षण बाद पुनः प्रयास करें।";
              statusEl.className = "mm-sub-status show error";
            }
          });

        return false;
      };

      syncMmSubscribePlaceholders();
      if (typeof MutationObserver !== "undefined") {
        new MutationObserver(syncMmSubscribePlaceholders).observe(document.documentElement, {
          attributes: true,
          attributeFilter: ["data-site-lang"]
        });
      }

      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") window.closeMmSubscribeModal();
      });
      if ("serviceWorker" in navigator) {
        window.addEventListener("load", function () {
          navigator.serviceWorker.register("/sw.js").catch(function () {});
        });
      }
      var deferredPrompt = null;
      window.addEventListener("beforeinstallprompt", function (e) {
        e.preventDefault();
        deferredPrompt = e;
        document.querySelectorAll(".mm-pwa-install-btn").forEach(function (btn) {
          btn.classList.add("show");
          if (btn.dataset.pwaBound) return;
          btn.dataset.pwaBound = "1";
          btn.addEventListener("click", function () {
            if (!deferredPrompt) return;
            deferredPrompt.prompt();
            deferredPrompt.userChoice.then(function () {
              deferredPrompt = null;
              document.querySelectorAll(".mm-pwa-install-btn").forEach(function (b) {
                b.classList.remove("show");
              });
            }).catch(function () {});
          });
        });
      });
    })();
  </script>
  <!-- MM_PWA_END -->`;

  const subBtnMarkerRe = /<!-- MM_SUB_BTN_START -->[\s\S]*?<!-- MM_SUB_BTN_END -->/m;
  const searchBtnMarkerRe = /<!-- MM_SEARCH_BTN_START -->[\s\S]*?<!-- MM_SEARCH_BTN_END -->/m;
  const pwaMarkerRe = /<!-- MM_PWA_START -->[\s\S]*?<!-- MM_PWA_END -->/m;
  let updated = 0;

  for (const fullPath of htmlFiles) {
    const rel = path.relative(ROOT_DIR, fullPath).split(path.sep).join("/");
    const isHomePage = rel === "index.html";
    const isEnPage = rel.startsWith("en/");
    const subBtnBlock = `<!-- MM_SUB_BTN_START --><button type="button" class="mm-sub-open-btn" onclick="openMmSubscribeModal()" data-hi="🔔 सब्सक्राइब" data-en="🔔 Subscribe">${isEnPage ? "🔔 Subscribe" : "🔔 सब्सक्राइब"}</button><!-- MM_SUB_BTN_END -->`;
    const searchBtnBlock = `<!-- MM_SEARCH_BTN_START --><button type="button" id="mmSiteSearchBtn" class="mm-search-open-btn" onclick="openSiteSearch()" aria-label="${isEnPage ? "Search website" : "वेबसाइट में खोजें"}" data-hi="🔍 खोजें" data-en="🔍 Search">${isEnPage ? "🔍 Search" : "🔍 खोजें"}</button><!-- MM_SEARCH_BTN_END -->`;

    let html = fs.readFileSync(fullPath, "utf8");
    const origHtml = html;

    const headMatch = html.match(/<head\b[^>]*>[\s\S]*?<\/head>/i);
    if (headMatch) {
      let updatedHead = headMatch[0];

      if (gaMarkerRe.test(updatedHead)) {
        updatedHead = updatedHead.replace(gaMarkerRe, () => gaBlock);
      } else if (!/googletagmanager\.com\/gtag\/js/i.test(updatedHead)) {
        if (/<\/title>/i.test(updatedHead)) {
          updatedHead = updatedHead.replace(/<\/title>/i, (m) => `${m}\n\n  ${gaBlock}`);
        } else {
          updatedHead = updatedHead.replace(/<head\b[^>]*>/i, (m) => `${m}\n  ${gaBlock}`);
        }
      }

      updatedHead = updatedHead.replace(
        /(https:\/\/fonts\.googleapis\.com\/css2\?[^"']*?)\bdisplay=swap\b/gi,
        "$1display=optional"
      );

      if (!/<link\b[^>]*\brel\s*=\s*["']manifest["'][^>]*>/i.test(updatedHead)) {
        updatedHead = updatedHead.replace(
          /<\/head>/i,
          () => `  <link rel="manifest" href="/manifest.json" />\n</head>`
        );
      }

      if (uiCssMarkerRe.test(updatedHead)) {
        updatedHead = updatedHead.replace(uiCssMarkerRe, () => uiCssBlock);
      } else {
        updatedHead = updatedHead.replace(/<\/head>/i, () => `  ${uiCssBlock}\n</head>`);
      }

      if (updatedHead !== headMatch[0]) {
        html = html.replace(headMatch[0], () => updatedHead);
      }
    }

    if (subBtnMarkerRe.test(html)) {
      html = html.replace(subBtnMarkerRe, () => subBtnBlock);
    } else if (/<div\s+class="lang-switch"[^>]*>[\s\S]*?<\/div>/i.test(html)) {
      html = html.replace(
        /(<div\s+class="lang-switch"[^>]*>[\s\S]*?<\/div>)/i,
        (m) => `${m}\n      ${subBtnBlock}`
      );
    }

    if (searchBtnMarkerRe.test(html)) {
      html = html.replace(searchBtnMarkerRe, () => searchBtnBlock);
    } else if (!/\bid\s*=\s*["']mmSiteSearchBtn["']/i.test(html)) {
      if (subBtnMarkerRe.test(html)) {
        html = html.replace(subBtnMarkerRe, (m) => `${m}\n      ${searchBtnBlock}`);
      } else if (/<div\s+class="lang-switch"[^>]*>[\s\S]*?<\/div>/i.test(html)) {
        html = html.replace(
          /(<div\s+class="lang-switch"[^>]*>[\s\S]*?<\/div>)/i,
          (m) => `${m}\n      ${searchBtnBlock}`
        );
      }
    }

    html = syncHeaderNavLinks(html, rel);
    html = wrapHeaderBrandLogo(html);
    html = injectWhatsAppSocialLinks(html, isHomePage);

    if (pwaMarkerRe.test(html)) {
      html = html.replace(pwaMarkerRe, () => pwaAndModalBlock);
    } else if (/<\/body>/i.test(html)) {
      html = html.replace(/<\/body>/i, () => `  ${pwaAndModalBlock}\n</body>`);
    }

    if (html !== origHtml) {
      fs.writeFileSync(fullPath, html, "utf8");
      updated++;
    }
  }

  return updated;
}

function buildSitemap(records) {
  const htmlFiles = collectHtmlFiles(ROOT_DIR);
  const today = new Date().toISOString().split("T")[0];
  const articleMap = new Map();
  const enArticleMap = new Map();
  for (const r of records) {
    articleMap.set(`articles/${r.fileName}`, r);
    if (r.hasEn) enArticleMap.set(`en/articles/${r.enFileName}`, r);
  }

  const bookImageMap = {
    "books/shivshakti-tridev-gatha.html": {
      img: `${SITE_URL}/images/shivshakti-front.jpg`,
      title: "शिवशक्ति त्रिदेव गाथा — मानस मनुज"
    },
    "books/sanatan-gaurav-gatha.html": {
      img: `${SITE_URL}/images/sanatan-gaurav-gatha-part-1.png`,
      title: "सनातन गौरव गाथा — संपूर्ण त्रयी (मानस मनुज)"
    },
    "books/sanatan-gaurav-gatha-part-1.html": {
      img: `${SITE_URL}/images/sanatan-gaurav-gatha-part-1.png`,
      title: "सनातन गौरव गाथा — भाग 1: ब्रह्मांड, चेतना और संस्कृति"
    },
    "books/sanatan-gaurav-gatha-part-2.html": {
      img: `${SITE_URL}/images/sanatan-gaurav-gatha-part-2.png`,
      title: "सनातन गौरव गाथा — भाग 2: वैदिक विज्ञान, तकनीक और आयुर्वेद"
    },
    "books/sanatan-gaurav-gatha-part-3.html": {
      img: `${SITE_URL}/images/sanatan-gaurav-gatha-part-3.png`,
      title: "सनातन गौरव गाथा — भाग 3: इतिहास, योग और विश्वगुरु भारत"
    }
  };

  const entries = htmlFiles.map((fullPath) => {
    const rel = path.relative(ROOT_DIR, fullPath).split(path.sep).join("/");
    const loc = getCanonicalUrlForHtmlFile(fullPath);
    let priority = "0.7";
    let lastmod = today;
    let imageLoc = "";
    let imageTitle = "";
    let alternates = [];

    if (rel === "index.html") {
      priority = "1.0";
    } else if (rel === "articles/index.html" || rel === "en/articles/index.html") {
      priority = "0.9";
      alternates = [
        { lang: "hi", href: `${SITE_URL}/articles/` },
        { lang: "en", href: `${SITE_URL}/en/articles/` },
        { lang: "x-default", href: `${SITE_URL}/articles/` }
      ];
    } else if (rel.endsWith("/index.html")) {
      priority = (rel.startsWith("about/") || rel.startsWith("books/")) ? "0.9" : "0.8";
    } else if (rel.startsWith("books/")) {
      priority = "0.9";
      if (bookImageMap[rel]) {
        imageLoc = bookImageMap[rel].img;
        imageTitle = bookImageMap[rel].title;
      }
    } else if (rel.startsWith("articles/")) {
      priority = "0.85";
      const rec = articleMap.get(rel);
      if (rec) {
        lastmod = rec.pubMeta.shortDate || today;
        if (rec.art.cover_image) {
          imageLoc = normalizeAssetAbsUrl(rec.art.cover_image);
          imageTitle = rec.art.title || "";
        }
        if (rec.hasEn) {
          alternates = [
            { lang: "hi", href: `${SITE_URL}${rec.cleanPath}` },
            { lang: "en", href: `${SITE_URL}${rec.enPath}` },
            { lang: "x-default", href: `${SITE_URL}${rec.cleanPath}` }
          ];
        }
      }
    } else if (rel.startsWith("en/articles/")) {
      priority = "0.85";
      const rec = enArticleMap.get(rel);
      if (rec) {
        lastmod = (rec.art.en_updated_at ? String(rec.art.en_updated_at).slice(0, 10) : "") || rec.pubMeta.shortDate || today;
        if (rec.art.cover_image) {
          imageLoc = normalizeAssetAbsUrl(rec.art.cover_image);
          imageTitle = rec.art.title_en || rec.art.title || "";
        }
        alternates = [
          { lang: "hi", href: `${SITE_URL}${rec.cleanPath}` },
          { lang: "en", href: `${SITE_URL}${rec.enPath}` },
          { lang: "x-default", href: `${SITE_URL}${rec.cleanPath}` }
        ];
      }
    } else if (rel.startsWith("legal/")) {
      priority = "0.4";
    }

    return { loc: encodeURI(loc), lastmod, priority, imageLoc, imageTitle, alternates };
  });

  entries.sort((a, b) => Number(b.priority) - Number(a.priority) || a.loc.localeCompare(b.loc));

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...entries.map((e) => {
      const altBlock = e.alternates.length
        ? e.alternates.map((a) => `\n    <xhtml:link rel="alternate" hreflang="${a.lang}" href="${escapeXml(encodeURI(a.href))}" />`).join("")
        : "";
      const imgBlock = e.imageLoc
        ? `\n    <image:image>\n      <image:loc>${escapeXml(encodeURI(e.imageLoc))}</image:loc>\n      <image:title>${escapeXml(e.imageTitle)}</image:title>\n    </image:image>`
        : "";
      return `  <url>\n    <loc>${escapeXml(e.loc)}</loc>\n    <lastmod>${e.lastmod}</lastmod>\n    <priority>${e.priority}</priority>${altBlock}${imgBlock}\n  </url>`;
    }),
    "</urlset>"
  ].join("\n");

  fs.writeFileSync(path.join(ROOT_DIR, "sitemap.xml"), xml, "utf8");
}

function buildLlmsTxt(records, enRecords, booksCatalog) {
  const updatedDate = new Date().toISOString().split("T")[0];
  const cleanLine = (str) => String(str || "").replace(/\s+/g, " ").trim();

  const bookLines = [
    `- [सनातन गौरव गाथा — संपूर्ण त्रयी (Sanatan Gaurav Gatha — 3-Volume Trilogy Hub)](${SITE_URL}/books/sanatan-gaurav-gatha): तीन स्वतंत्र भागों (18 खंड, 108 अध्याय) की आगामी शोध श्रृंखला—विज्ञान और अध्यात्म का महासंगम।`,
    ...Object.keys(booksCatalog).map((key) => {
      const b = booksCatalog[key];
      const url = `${SITE_URL}${normalizeWebRootPath(b.detailUrl)}`;
      const titleLabel = b.titleEn && b.titleEn !== b.titleHi
        ? `${cleanLine(b.titleHi)} (${cleanLine(b.titleEn)})`
        : cleanLine(b.titleHi);
      const isbnNote = b.isbn ? ` [ISBN-13: ${b.isbn}]` : "";
      const desc = cleanLine(b.descHi || b.descEn || "");
      return `- [${titleLabel}](${url})${isbnNote}: ${desc}`;
    })
  ];

  const articleLines = records.map((rec) => {
    const title = cleanLine(rec.art.title || "साहित्यिक लेख");
    const cat = cleanLine(rec.art.category || "साहित्यिक चिंतन");
    const date = rec.pubMeta.shortDate || "";
    const excerpt = cleanLine(
      rec.art.excerpt || stripMarkdownToPlain(rec.art.body || "").slice(0, 200)
    );
    const url = `${SITE_URL}${rec.cleanPath}`;
    const meta = [cat, date].filter(Boolean).join(" | ");
    return `- [${title}](${url}) (${meta}): ${excerpt}`;
  });

  const enArticleLines = enRecords.map((rec) => {
    const title = cleanLine(rec.art.title_en || rec.art.title);
    const cat = translateCategoryEn(rec.art.category);
    const date = rec.pubMeta.shortDate || "";
    const excerpt = cleanLine(
      rec.art.excerpt_en || stripMarkdownToPlain(rec.art.body_en || "").slice(0, 200)
    );
    const url = `${SITE_URL}${rec.enPath}`;
    const meta = [cat, date].filter(Boolean).join(" | ");
    return `- [${title}](${url}) (${meta}): ${excerpt}`;
  });

  const videos = readJsonListSafe(path.join(DATA_DIR, "videos.json"))
    .filter((v) => v && v.title && v.url)
    .slice(0, 10);
  const videoLines = videos.map((v) => {
    const title = cleanLine(v.title);
    const desc = cleanLine(v.desc || v.description || v.excerpt || "");
    return desc
      ? `- [${title}](${cleanLine(v.url)}): ${desc}`
      : `- [${title}](${cleanLine(v.url)})`;
  });

  const podcasts = readJsonListSafe(path.join(DATA_DIR, "podcasts.json"))
    .filter((p) => p && p.title)
    .slice(0, 10);
  const podcastLines = podcasts.map((p) => {
    const title = cleanLine(p.title);
    const desc = cleanLine(p.desc || p.description || p.excerpt || "");
    const link = p.mediaUrl ? cleanLine(p.mediaUrl) : `${SITE_URL}/podcast/`;
    return desc
      ? `- [${title}](${link}): ${desc}`
      : `- [${title}](${link})`;
  });

  const lines = [
    "# मानस मनुज (Manas Manuj) — आधिकारिक साहित्यिक एवं शोध मंच",
    "",
    "> मानस मनुज (मूल नाम: मनोज कुमार) समकालीन हिंदी लेखक एवं सनातन ज्ञान परंपरा के स्वतंत्र शोधकर्ता हैं। manasmanuj.in उनकी आधिकारिक वेबसाइट है, जहाँ सनातन दर्शन, पौराणिक साहित्य, वैदिक ब्रह्मांड-विज्ञान (Vedic Cosmology), काल-गणना, भारतीय विज्ञान और उनकी प्रमुख पुस्तकों व शोध लेखों का प्रामाणिक संग्रह उपलब्ध है।",
    "",
    "## लेखक एवं पहचान (Author & Identity)",
    "- **साहित्यिक नाम (Pen Name):** मानस मनुज (Manas Manuj)",
    "- **मूल नाम (Official Name):** मनोज कुमार (Manoj Kumar)",
    "- **मूल स्थान / निवास:** कांगड़ा (हिमाचल प्रदेश) / चंडीगढ़, भारत",
    "- **मुख्य विषय:** सनातन दर्शन, पौराणिक समन्वय, वैदिक ब्रह्मांड-विज्ञान, काल-गणना, प्राचीन भारतीय विज्ञान, आयुर्वेद, मंदिर वास्तुकला और भारतीय ज्ञान प्रणाली (IKS)",
    `- **अंतिम ऑटो-अपडेट:** ${updatedDate}`,
    "",
    "## मुख्य पृष्ठ (Core Pages)",
    `- [मुख्य पृष्ठ (Home)](${SITE_URL}/): लेखक परिचय, प्रमुख पुस्तकें, डायरेक्ट बुक ऑर्डर, चुनिंदा लेख, वीडियो, पॉडकास्ट और पाठक समीक्षाएँ।`,
    `- [लेखक परिचय (About Author)](${SITE_URL}/about/): मानस मनुज (मनोज कुमार) का संपूर्ण साहित्यिक परिचय, शोध क्षेत्र और आधिकारिक प्रोफ़ाइल।`,
    `- [सभी पुस्तकें (All Books)](${SITE_URL}/books/): प्रकाशित कृति 'शिवशक्ति त्रिदेव गाथा' (ISBN-13: ${BOOK_SHIVSHAKTI_ISBN}) एवं आगामी तीन-भागों की शोध त्रयी 'सनातन गौरव गाथा' का मुख्य संग्रह।`,
    `- [सभी साहित्यिक लेख (Hindi Articles)](${SITE_URL}/articles/): सनातन दर्शन, पौराणिक साहित्य और वैदिक विज्ञान पर प्रकाशित सभी शोध लेख।`,
    `- [English Articles (Permanent Editions)](${SITE_URL}/en/articles/): Curated permanent English editions of Manas Manuj's scholarly articles.`,
    `- [वीडियो एवं व्याख्यान (Videos)](${SITE_URL}/videos/): पुस्तक परिचय और सनातन विज्ञान व्याख्यान वीडियो गैलरी।`,
    `- [पॉडकास्ट एवं साहित्यिक संवाद (Podcast)](${SITE_URL}/podcast/): मानस वाणी — ग्रंथ, दर्शन और आध्यात्मिक संवाद।`,
    `- [पाठक समीक्षाएँ (Reader Reviews)](${SITE_URL}/reviews/): पुस्तकों और साहित्य पर पाठकों के अनुभव एवं समीक्षाएँ।`,
    `- [संपर्क करें एवं पुस्तक ऑर्डर (Contact)](${SITE_URL}/contact/): पुस्तक ऑर्डर (booking@manasmanuj.in), मार्गदर्शन (guidance@manasmanuj.in) और साहित्यिक संपर्क।`,
    "",
    "## प्रमुख पुस्तकें (Books)",
    ...bookLines,
    "",
    `## प्रकाशित हिंदी लेख (Published Hindi Articles — ${records.length})`,
    ...(articleLines.length ? articleLines : [`- [लेख संग्रह देखें](${SITE_URL}/articles/)`]),
    ""
  ];

  if (enArticleLines.length) {
    lines.push(`## Permanent English Articles (${enRecords.length})`, ...enArticleLines, "");
  }

  if (videoLines.length) {
    lines.push("## नवीनतम वीडियो (Latest Videos)", ...videoLines, "");
  }

  if (podcastLines.length) {
    lines.push("## नवीनतम पॉडकास्ट (Latest Podcasts)", ...podcastLines, "");
  }

  lines.push(
    "## आधिकारिक सोशल मीडिया एवं लेखक प्रोफ़ाइल (Official Social & Author Profiles)",
    `- [WhatsApp Channel (मानस मनुज)](${WHATSAPP_CHANNEL_URL})`,
    "- [YouTube (@ManasManuj)](https://www.youtube.com/@ManasManuj)",
    "- [Facebook (manasmanuj)](https://www.facebook.com/manasmanuj)",
    "- [Instagram (@manasmanuj)](https://www.instagram.com/manasmanuj/)",
    "- [Threads (@manasmanuj)](https://www.threads.com/@manasmanuj)",
    "- [X / Twitter (@Manas_manuj)](https://x.com/Manas_manuj)",
    "- [Pinterest (manasmanuj)](https://www.pinterest.com/manasmanuj/)",
    "- [LinkedIn (manasmanuj)](https://www.linkedin.com/in/manasmanuj)",
    "- [Medium (@manasmanuj)](https://medium.com/@manasmanuj)",
    "- [Quora हिंदी (Manas-Manuj)](https://hi.quora.com/profile/Manas-Manuj)",
    "- [Quora English (Manas-Manuj)](https://www.quora.com/profile/Manas-Manuj)",
    "- [Goodreads (manasmanuj)](https://www.goodreads.com/manasmanuj)",
    "- [Open Library Author Page (Manas Manuj)](https://openlibrary.org/authors/OL17113939A/Manas_Manuj)",
    "- [Open Library Book Record (ShivShakti Tridev Gatha)](https://openlibrary.org/books/OL64072150M)",
    "",
    "## फ़ीड, साइटमैप एवं नीतियाँ (Feeds, Sitemap & Legal)",
    `- [XML Sitemap](${SITE_URL}/sitemap.xml): वेबसाइट के सभी अनुक्रमित पृष्ठों की सूची।`,
    `- [RSS Feed](${SITE_URL}/rss.xml): नवीनतम साहित्यिक लेखों का स्वचालित फ़ीड।`,
    `- [Search Index JSON](${SITE_URL}/data/search-index.json): हिंदी, अंग्रेज़ी और हिंग्लिश खोज सूचकांक।`,
    `- [Privacy Policy](${SITE_URL}/legal/privacy-policy) | [Terms](${SITE_URL}/legal/terms) | [Shipping Policy](${SITE_URL}/legal/shipping-policy) | [Refund Policy](${SITE_URL}/legal/refund-policy) | [Disclaimer](${SITE_URL}/legal/disclaimer)`,
    ""
  );

  fs.writeFileSync(path.join(ROOT_DIR, "llms.txt"), lines.join("\n"), "utf8");
}

const { buildPhotoGallery, syncGalleryMeta } = require("./gallery-builder");
const { records, enRecords, booksCatalog } = buildArticles();
buildSearchIndex(records, booksCatalog);
buildRssFeed(records);
injectSeoIntoStaticPages();
injectHomeSubscribeBox();
const galleryItems = buildPhotoGallery(ROOT_DIR, SITE_URL, records);
const { totalPages, updatedCount } = ensureCanonicalOnAllPages();
const socialMetaUpdated = ensureSocialPreviewMetaOnAllPages(records);
const uiUpdated = ensurePwaAndSubscribeUiOnAllPages();
const { cleanedFiles, cleanedLinks } = cleanInternalHtmlLinks();
buildSitemap(records);
buildLlmsTxt(records, enRecords, booksCatalog);
syncGalleryMeta(ROOT_DIR, SITE_URL, galleryItems);
const faqArticlesCount = records.filter((r) => r.faqCount > 0).length;
console.log(`Build complete: ${records.length} Hindi articles, ${enRecords.length} permanent English articles (custom English SEO slugs + bidirectional hreflang), FAQPage schema on ${faqArticlesCount} articles, /gallery/ (${galleryItems.length} photos), social preview meta on ${socialMetaUpdated} pages, UI/PWA on ${uiUpdated} pages, canonical on ${totalPages} pages (${updatedCount} updated), ${cleanedLinks} links cleaned across ${cleanedFiles} files, search-index.json, rss.xml, sitemap.xml, and llms.txt updated.`);
