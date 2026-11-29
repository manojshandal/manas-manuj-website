const fs = require("fs");
const path = require("path");

const SITE_URL = "https://manasmanuj.in";
const ROOT_DIR = __dirname;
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

function makeSlug(rawSlug, idx) {
  const clean = String(rawSlug || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return clean ? `${clean}.html` : `article-${idx + 1}.html`;
}

function formatInline(text) {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>");
}

function markdownToHtml(md) {
  const lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
  const html = [];
  let inList = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      if (inList) {
        html.push("</ul>");
        inList = false;
      }
      continue;
    }

    if (line.startsWith("### ")) {
      if (inList) { html.push("</ul>"); inList = false; }
      html.push(`<h3>${formatInline(line.slice(4))}</h3>`);
    } else if (line.startsWith("## ")) {
      if (inList) { html.push("</ul>"); inList = false; }
      html.push(`<h3>${formatInline(line.slice(3))}</h3>`);
    } else if (line.startsWith("# ")) {
      if (inList) { html.push("</ul>"); inList = false; }
      html.push(`<h2>${formatInline(line.slice(2))}</h2>`);
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      if (!inList) {
        html.push('<ul style="margin:0.8rem 0 1.2rem 1.4rem;">');
        inList = true;
      }
      html.push(`<li style="margin-bottom:0.45rem;">${formatInline(line.slice(2))}</li>`);
    } else {
      if (inList) { html.push("</ul>"); inList = false; }
      html.push(`<p>${formatInline(line)}</p>`);
    }
  }

  if (inList) html.push("</ul>");
  return html.join("\n      ");
}

function renderArticlePage(art, fileName) {
  const title = art.title || "साहित्यिक लेख";
  const category = art.category || "साहित्यिक चिंतन";
  const readTime = art.readTime || "4 मिनट";
  const excerpt = art.excerpt || title;
  const bodyHtml = markdownToHtml(art.body || art.excerpt || "");
  const canonicalUrl = `${SITE_URL}/articles/${fileName}`;

  const schemaData = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Article",
    headline: title,
    description: excerpt,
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
        url: `${SITE_URL}/images/author.jpg`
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
  <link rel="icon" type="image/jpeg" href="../images/author.jpg" />

  <meta name="description" content="${escapeHtml(excerpt)}" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />

  <!-- Open Graph (WhatsApp / Facebook Share) -->
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${escapeHtml(title)} | मानस मनुज" />
  <meta property="og:description" content="${escapeHtml(excerpt)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:image" content="${SITE_URL}/images/author.jpg" />

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Noto+Serif+Devanagari:wght@500;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../css/style.css" />
  <script type="application/ld+json">${schemaData}</script>
</head>
<body>

  <header>
    <div class="nav-container">
      <a href="../index.html" class="brand-title">
        <span class="brand-name-row">
          <span data-hi="मानस मनुज" data-en="Manas Manuj">मानस मनुज</span>
          <span class="brand-role" data-hi="• लेखक एवं शोधकर्ता" data-en="• Author & Researcher">• लेखक एवं शोधकर्ता</span>
        </span>
        <span class="brand-sub" data-hi="सनातन दर्शन • पौराणिक साहित्य एवं वैदिक विज्ञान" data-en="Sanatan Philosophy • Pauranik Literature & Vedic Science">सनातन दर्शन • पौराणिक साहित्य एवं वैदिक विज्ञान</span>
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
          <li><a href="../index.html#consultation" data-hi="परामर्श" data-en="Consultation">परामर्श</a></li>
          <li><a href="../index.html#contact" class="nav-contact-btn" data-hi="संपर्क करें" data-en="Contact Us">संपर्क करें</a></li>
        </ul>
      </nav>
    </div>
  </header>

  <section>
    <p style="margin-bottom:1.2rem;">
      <a href="index.html" style="color:var(--maroon); font-weight:600;" data-hi="← सभी लेखों पर वापस जाएँ" data-en="← Back to All Articles">← सभी लेखों पर वापस जाएँ</a>
    </p>

    <article class="card about-bio" style="max-width:860px; margin:auto;">
      <span class="book-badge">${escapeHtml(category)} • पढ़ने का समय: ${escapeHtml(readTime)}</span>
      <h1 style="font-size:clamp(1.65rem, 3.4vw, 2.25rem); margin:0.4rem 0 0.7rem; line-height:1.35;">${escapeHtml(title)}</h1>
      <p style="font-size:0.92rem; color:var(--text-muted); border-bottom:1px solid rgba(122,28,28,0.12); padding-bottom:0.9rem; margin-bottom:1.3rem;">
        लेखक: <strong>मानस मनुज</strong> • श्रेणी: ${escapeHtml(category)}
      </p>

      ${bodyHtml}

      <div class="quote-box" style="margin-top:2rem; padding:1.6rem;">
        <div class="sacred-badge" data-hi="संबंधित प्रकाशित कृति" data-en="Related Published Work">संबंधित प्रकाशित कृति</div>
        <h3 style="margin:0.6rem 0 0.5rem;" data-hi="शिवशक्ति त्रिदेव गाथा" data-en="ShivShakti Tridev Gatha">शिवशक्ति त्रिदेव गाथा</h3>
        <p style="color:var(--text-muted); margin-bottom:1.2rem;" data-hi="श्लोक, दोहा-चौपाई और सरल हिंदी भावार्थ में रचित 6 खंडों (109 अध्याय) के इस संपूर्ण काव्य ग्रंथ के बारे में विस्तार से जानें।" data-en="Explore this complete poetic work spanning 6 Khands (109 Chapters), written in Shlokas, Doha-Chaupai verses, and lucid Hindi explanations.">
          श्लोक, दोहा-चौपाई और सरल हिंदी भावार्थ में रचित 6 खंडों (109 अध्याय) के इस संपूर्ण काव्य ग्रंथ के बारे में विस्तार से जानें।
        </p>
        <a href="../books/shivshakti-tridev-gatha.html" class="btn btn-primary" data-hi="पुस्तक का विवरण पढ़ें →" data-en="Read Book Details →">पुस्तक का विवरण पढ़ें →</a>
      </div>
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

function buildArticles() {
  if (!fs.existsSync(ARTICLES_JSON)) return;
  const data = JSON.parse(fs.readFileSync(ARTICLES_JSON, "utf8"));
  const items = Array.isArray(data.items) ? data.items : [];

  items.forEach((art, idx) => {
    if (art.legacyFile && art.legacyFile.trim()) return;
    const fileName = makeSlug(art.slug, idx);
    const outPath = path.join(ARTICLES_DIR, fileName);
    fs.writeFileSync(outPath, renderArticlePage(art, fileName), "utf8");
  });
}

function collectHtmlFiles(dir, list = []) {
  const skipDirs = new Set([".git", "node_modules", "admin", "netlify", "css", "js", "images", "data"]);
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
console.log("Build complete: articles and sitemap.xml updated.");
