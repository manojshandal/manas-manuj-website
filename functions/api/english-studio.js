const ARTICLES_DIR = "content/articles";
const FALLBACK_MODELS = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-flash-latest"];
const GLOBAL_DEADLINE_MS = 85000;
const PRO_TIMEOUT_MS = 48000;
const FLASH_TIMEOUT_MS = 42000;
const LITE_TIMEOUT_MS = 28000;

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store"
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: JSON_HEADERS });
}

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(String(str || ""));
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUtf8(b64) {
  const binary = atob(String(b64 || "").replace(/\s+/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function isValidFilename(name) {
  return /^[A-Za-z0-9._-]+\.json$/.test(String(name || "")) && !String(name || "").includes("..");
}

function stripInvisibleChars(str) {
  return String(str || "").replace(/[\u200B-\u200D\uFEFF]/g, "");
}

function cleanSlugBase(rawSlug) {
  return String(rawSlug || "")
    .toLowerCase()
    .trim()
    .replace(/\.html$/i, "")
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

function sanitizeEnglishSlug(rawSlug) {
  return cleanSlugBase(
    String(rawSlug || "")
      .replace(/sadasiva/gi, "sadashiva")
      .replace(/shivashakti/gi, "shivshakti")
      .replace(/trimurti/gi, "tridev")
      .replace(/kshirsagar|kshirasagara/gi, "ksheersagar")
      .replace(/hateshvara/gi, "hatakeshvara")
      .replace(/svargaloka/gi, "swargaloka")
      .replace(/tapoloka/gi, "tapaloka")
      .replace(/chaturjugis?/gi, "chaturyugas")
      .replace(/brahm-khand/gi, "brahma-khand")
      .replace(/upvedas/gi, "upavedas")
      .replace(/upveda(?!s)/gi, "upaveda")
      .replace(/naad-brahma/gi, "nada-brahma")
      .replace(/nivritkavach/gi, "nivrittakavacha")
      .replace(/narayanan/gi, "narayana")
      .replace(/maharishi-kanad(?!a)/gi, "maharshi-kanada")
      .replace(/maharshi-kanad(?!a)/gi, "maharshi-kanada")
  );
}

function normalizeAiEnglishSlug(rawSlug) {
  let slug = sanitizeEnglishSlug(rawSlug);
  let words = slug.split("-").filter(Boolean);
  if (words.length > 6) {
    const fillers = new Set(["of", "the", "a", "an", "for", "and", "in", "to", "on", "from"]);
    const compact = words.filter((w, idx) => idx === 0 || !fillers.has(w));
    words = (compact.length >= 3 ? compact : words).slice(0, 6);
    slug = words.join("-");
  }
  return slug;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function getTrustedRepoConfig(request, env) {
  let repo = String(env.GITHUB_REPO || "").trim();
  let branch = String(env.GITHUB_BRANCH || "").trim();

  if (!repo) {
    try {
      const cfgUrl = new URL("/admin/config.yml", request.url);
      const cfgReq = new Request(cfgUrl.toString(), { method: "GET" });
      const res = env.ASSETS && typeof env.ASSETS.fetch === "function"
        ? await env.ASSETS.fetch(cfgReq)
        : await fetch(cfgReq);

      if (res && res.ok) {
        const yml = await res.text();
        const rMatch = yml.match(/^\s*repo\s*:\s*["']?([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)["']?/m);
        const bMatch = yml.match(/^\s*branch\s*:\s*["']?([A-Za-z0-9_./-]+)["']?/m);
        if (rMatch) repo = rMatch[1].trim();
        if (bMatch && !branch) branch = bMatch[1].trim();
      }
    } catch (e) {}
  }

  return { repo, branch: branch || "main" };
}

function ghHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "ManasManuj-English-Studio"
  };
}

async function verifyGitHubAdmin(repo, token) {
  const res = await fetch(`https://api.github.com/repos/${repo}`, {
    method: "GET",
    headers: ghHeaders(token)
  });

  if (!res.ok) {
    return { ok: false, status: res.status };
  }

  const data = await res.json();
  const canPush = Boolean(data && data.permissions && (data.permissions.push || data.permissions.admin));
  return { ok: canPush, status: canPush ? 200 : 403 };
}

function summarizeArticle(filename, art) {
  const title = String(art.title || "").trim();
  const slug = cleanSlugBase(art.slug || "");
  const slugEn = cleanSlugBase(art.slug_en || "");
  const titleEn = String(art.title_en || "").trim();
  const bodyEn = String(art.body_en || "").trim();
  return {
    filename,
    slug,
    slug_en: slugEn,
    title,
    category: String(art.category || "").trim(),
    cover_image: String(art.cover_image || "").trim(),
    excerpt: String(art.excerpt || "").trim(),
    is_poetry: Boolean(art.is_poetry),
    is_draft: Boolean(art.is_draft),
    is_series: Boolean(art.is_series),
    series_part: String(art.series_part || "").trim(),
    prev_article: String(art.prev_article || "").trim(),
    en_published: Boolean(art.en_published && titleEn && bodyEn),
    en_skip: Boolean(art.en_skip),
    has_en_content: Boolean(titleEn || bodyEn),
    title_en: titleEn,
    en_updated_at: String(art.en_updated_at || "").trim()
  };
}

async function listArticlesViaGraphQL(repo, branch, token) {
  const [owner, name] = repo.split("/");
  const query = `
    query($owner: String!, $name: String!, $expr: String!) {
      repository(owner: $owner, name: $name) {
        object(expression: $expr) {
          ... on Tree {
            entries {
              name
              object {
                ... on Blob {
                  text
                }
              }
            }
          }
        }
      }
    }
  `;

  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { ...ghHeaders(token), "Content-Type": "application/json" },
    body: JSON.stringify({
      query,
      variables: { owner, name, expr: `${branch}:${ARTICLES_DIR}` }
    })
  });

  if (!res.ok) {
    throw new Error(`GraphQL list error (${res.status})`);
  }

  const data = await res.json();
  const entries = data && data.data && data.data.repository && data.data.repository.object && data.data.repository.object.entries;
  if (!Array.isArray(entries)) {
    throw new Error("GraphQL entries unavailable");
  }

  const items = [];
  for (const entry of entries) {
    if (!entry || !isValidFilename(entry.name)) continue;
    const rawText = entry.object && typeof entry.object.text === "string" ? entry.object.text : "";
    if (!rawText) continue;
    try {
      const art = JSON.parse(rawText);
      items.push(summarizeArticle(entry.name, art));
    } catch (e) {}
  }

  items.sort((a, b) => b.filename.localeCompare(a.filename));
  return items;
}

async function readArticleFile(repo, branch, token, filename) {
  const path = `${ARTICLES_DIR}/${encodeURIComponent(filename)}`;
  const url = `https://api.github.com/repos/${repo}/contents/${path}?ref=${encodeURIComponent(branch)}`;
  const res = await fetch(url, { method: "GET", headers: ghHeaders(token) });

  if (res.status === 404) {
    throw new Error("यह लेख फ़ाइल GitHub पर नहीं मिली।");
  }
  if (!res.ok) {
    throw new Error(`लेख पढ़ने में त्रुटि (${res.status})`);
  }

  const data = await res.json();
  const decoded = base64ToUtf8(data.content || "");
  const article = JSON.parse(decoded);
  return { sha: data.sha || null, article };
}

async function listArticlesFallbackRest(repo, branch, token) {
  const url = `https://api.github.com/repos/${repo}/contents/${ARTICLES_DIR}?ref=${encodeURIComponent(branch)}`;
  const res = await fetch(url, { method: "GET", headers: ghHeaders(token) });
  if (!res.ok) {
    throw new Error(`लेख सूची पढ़ने में त्रुटि (${res.status})`);
  }

  const files = await res.json();
  const jsonFiles = (Array.isArray(files) ? files : [])
    .filter((f) => f && f.type === "file" && isValidFilename(f.name))
    .sort((a, b) => b.name.localeCompare(a.name))
    .slice(0, 40);

  const results = await Promise.all(
    jsonFiles.map(async (f) => {
      try {
        const { article } = await readArticleFile(repo, branch, token, f.name);
        return summarizeArticle(f.name, article);
      } catch (e) {
        return null;
      }
    })
  );

  return results.filter(Boolean);
}

async function listAllArticles(repo, branch, token) {
  try {
    return await listArticlesViaGraphQL(repo, branch, token);
  } catch (e) {
    return await listArticlesFallbackRest(repo, branch, token);
  }
}

async function resolvePreviousEnglishTitle(repo, branch, token, sourceArticle) {
  try {
    if (!sourceArticle || !sourceArticle.is_series) return "";
    const rawPrev = String(sourceArticle.prev_article || "").trim();
    if (!rawPrev) return "";
    const prevSlug = cleanSlugBase(rawPrev);
    const prevLower = rawPrev.toLowerCase();
    const items = await listAllArticles(repo, branch, token);
    const matched = items.find((item) => {
      if (!item || !item.title_en) return false;
      return (
        (prevSlug && (item.slug === prevSlug || item.slug_en === prevSlug)) ||
        String(item.filename || "").toLowerCase() === prevLower ||
        String(item.title || "").trim().toLowerCase() === prevLower
      );
    });
    return matched ? String(matched.title_en || "").trim() : "";
  } catch (e) {
    return "";
  }
}

async function writeArticleFile(repo, branch, token, filename, articleObj, sha, commitMessage) {
  const path = `${ARTICLES_DIR}/${encodeURIComponent(filename)}`;
  const url = `https://api.github.com/repos/${repo}/contents/${path}`;
  const payload = {
    message: commitMessage,
    content: utf8ToBase64(JSON.stringify(articleObj, null, 2) + "\n"),
    branch
  };
  if (sha) payload.sha = sha;

  const res = await fetch(url, {
    method: "PUT",
    headers: { ...ghHeaders(token), "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const errTxt = await res.text();
    throw new Error(`GitHub पर सेव करने में त्रुटि (${res.status}): ${errTxt.slice(0, 160)}`);
  }

  return res.json();
}

// ====================================================================
// STAGE 1: PRE-PROCESSING (LOCK :::verse AND IMAGE PATHS)
// ====================================================================
function protectBlocksForTranslation(markdown) {
  const lockedVerses = [];
  const imgUrls = [];
  const sourceImagePaths = [];

  let text = stripInvisibleChars(markdown).replace(/\r\n/g, "\n");

  // हर :::verse ... ::: को बिना एक भी अक्षर या (पलक)/(चंद्र) कोष्ठक बदले लॉक करें
  text = text.replace(/^[ \t]*:::verse[^\n]*\n([\s\S]*?)\n[ \t]*:::[ \t]*$/gim, (match, inner) => {
    const idx = lockedVerses.length;
    const cleanInner = String(inner || "")
      .split("\n")
      .map((l) => l.trim())
      .join("\n")
      .trim();
    lockedVerses.push(`:::verse\n${cleanInner}\n:::`);
    return `[[LOCKED_VERSE_${idx}]]`;
  });

  // सभी इमेज पाथ लॉक व पोस्ट-वैलिडेशन हेतु सुरक्षित करें (Alt text अनुवाद के लिए खुला रहेगा)
  text = text.replace(/!\[([^\]]*)\]\(([^)\s]+)((?:\s+"[^"]*")?)\)/g, (full, alt, url, titlePart) => {
    const idx = imgUrls.length;
    imgUrls.push(url);
    if (/\/images\/uploads\/[^\s)]+/i.test(url)) {
      sourceImagePaths.push(url);
    }
    return `![${alt}](MM_IMG_URL_${idx}${titlePart || ""})`;
  });

  return { protectedText: text, lockedVerses, imgUrls, sourceImagePaths };
}

// ====================================================================
// STAGE 3: DETERMINISTIC GLOSSARY, TYPO, PRONOUN & MARKDOWN AUTO-FIXER
// ====================================================================
function stripDuplicateBracketGlosses(text) {
  const preserveTerms = new Set([
    "brahmanda", "cosmic egg", "sanskrit", "veda", "vedas", "upanishad", "upanishads",
    "purana", "puranas", "dharma", "karma", "bhakti", "jnana", "yoga", "mantra", "mantras",
    "shloka", "doha", "chaupai", "pada", "tapovana", "vangmaya", "nada", "kalpa",
    "rishis", "rishi", "prakriti", "purusha", "adishakti", "parabrahman", "sanatana",
    "sanatan", "bharat", "mahabharata", "ramayana", "aachhadane", "chhanda",
    "mahashunya", "mahapralaya", "srishti khand", "the creation section", "creation section",
    "sadashiva", "tridev", "nishkama karma", "tapas", "tapasya", "sadhana", "laya",
    "samhara", "subuddhi", "khadga", "trishul", "trident", "sword", "kamandalu",
    "vanamala", "rudraksha", "parama-aushadhi", "nava-nidhi", "abhaya", "abhaya varadan",
    "boon of fearlessness", "nine treasures", "bhava-shool", "lila", "maya", "moksha",
    "samsara", "brahmavidya", "samskara", "purushartha", "triguna", "jyotirlinga",
    "ksheersagar", "right discernment", "ultimate medicine", "supreme remedy",
    "great time", "divine slumber", "ocean of milk", "primordial sound", "sacred offerings",
    "auxiliary vedas", "secondary vedas", "philosophical treatises", "dissolution",
    "kala-tattva", "kala", "lunar fortnights", "fortnights", "month", "year",
    "righteousness", "unrighteousness", "spiritual practice", "adho-lokas", "lokas",
    "nature", "consciousness", "prana", "life-force", "one nimesha", "nimesha",
    "yoganidra", "great void", "cosmic void", "mother of the vedas", "veda-mata",
    "karta", "karani", "tattva-ekata", "karma-bhumi", "rasa", "yonis", "yoni"
  ]);

  const stopWords = new Set(["that", "this", "with", "from", "into", "over", "their", "your", "have", "been", "true", "the"]);

  const normalizeWords = (s) =>
    String(s || "")
      .toLowerCase()
      .replace(/[*_`]/g, "")
      .replace(/[^a-z\s-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  return String(text || "").replace(
    /([A-Za-z*][A-Za-z\s'*_-]{1,75}?)\s*\(([A-Za-z][A-Za-z\s&'/-]{1,65}?)\)/g,
    (fullMatch, before, inside) => {
      const cleanBefore = normalizeWords(before);
      const cleanInside = normalizeWords(inside);
      if (!cleanBefore || !cleanInside) return fullMatch;

      if (cleanBefore === cleanInside) {
        return before.trimEnd();
      }

      if (preserveTerms.has(cleanInside)) {
        return fullMatch;
      }

      const beforeTokens = cleanBefore.split(" ").filter((w) => w.length >= 4 && !stopWords.has(w));
      const insideTokens = cleanInside.split(" ").filter((w) => w.length >= 4 && !stopWords.has(w));

      if (insideTokens.length > 0 && insideTokens.some((w) => beforeTokens.includes(w))) {
        return before.trimEnd();
      }

      const stemMatch = insideTokens.length > 0 && insideTokens.some((iw) => {
        const stem = iw.length >= 6 ? iw.slice(0, 5) : iw;
        return stem.length >= 5 && beforeTokens.some((bw) => bw.startsWith(stem) || (bw.length >= 5 && iw.startsWith(bw.slice(0, 5))));
      });
      if (stemMatch) {
        return before.trimEnd();
      }

      return fullMatch;
    }
  );
}

function fixDivinePronounConsistency(text) {
  return String(text || "")
    .replace(/\b(frighten|protect|protects|bless|blesses|guide|guides|sustain|sustains|shield|shields|for|of)\s+her\s+(devotees?)\b/g, "$1 Her $2")
    .replace(/\b(In\s+Her\s+hands,\s+)she\b/g, "$1She")
    .replace(/\b(the\s+Mother\b[^.\n]*?)\bshe\s+herself\b/g, "$1She Herself")
    .replace(/\b(the\s+Mother\b[^.\n]*?\btake\s+)her(\s+child's\s+hand)\b/g, "$1Her$2")
    .replace(/\b(wiping\s+the\s+sweat\s+from\s+)her(\s+child's\s+(?:forehead|brow),\s+She)\b/g, "$1Her$2");
}

function normalizeManasManujTerminology(text) {
  return fixDivinePronounConsistency(
    String(text || "")
      // लॉक्ड ब्रांड, देवता, लोक व ग्रंथ वर्तनी
      .replace(/\bShivashakti\b/g, "Shivshakti")
      .replace(/\bshivashakti\b/g, "shivshakti")
      .replace(/\bSadasiva\b/g, "Sadashiva")
      .replace(/\bsadasiva\b/g, "sadashiva")
      .replace(/\bTrimurti\b/g, "Tridev")
      .replace(/\b(Kshirsagar|Kshirasagara)\b/g, "Ksheersagar")
      .replace(/\bNarayanan\b/g, "Narayana")
      .replace(/\bShri\s+(Hari|Vishnu|Krishna|Ram|Rama)\b/g, "Sri $1")
      .replace(/\bHateshvara\b/g, "Hatakeshvara")
      .replace(/\bSvargaloka\b/g, "Swargaloka")
      .replace(/\bTapoloka\b/g, "Tapaloka")
      .replace(/\bChaturjugis?\b/g, "Chaturyugas")
      .replace(/\bBrahm\s+Khand\b/g, "Brahma Khand")
      .replace(/\bUpvedas\b/g, "Upavedas")
      .replace(/\bUpveda\b(?!s)/g, "Upaveda")
      .replace(/\bMahakal\b(?!a)/g, "Mahakala")
      .replace(/\bOmkar\b(?!a)/g, "Omkara")
      .replace(/\bNaad-[Bb]rahma\b/g, "Nada-Brahma")
      .replace(/\bdoha-choupai\b/gi, "doha and chaupai")
      .replace(/\bchoupai\b/gi, "chaupai")
      .replace(/\bpanch-mahabhutas\b/gi, "Pancha-Mahabhutas")
      .replace(/\bNivritkavach\b/gi, "Nivrittakavacha")
      .replace(/\bBrahma\s+Ji\b/g, "Lord Brahma")
      .replace(/\bMaharishi\s+Kanad(?:a)?\b/g, "Maharshi Kanada")
      .replace(/\bMaharshi\s+Kanad\b(?!a)/g, "Maharshi Kanada")
      .replace(/\bparmanu\b/g, "paramanu")
      .replace(/\bParmanu\b/g, "Paramanu")
      .replace(/\bJawar\s+region\b/g, "Zawar region")
      // भारतीय संख्या व प्रलय/महाप्रलय अंतर
      .replace(/\b4\s+billion\s+32\s+(?:million|crore)\b/gi, "4.32 billion")
      .replace(/\bgreat deluge(?:\s*\(Mahapralaya\))?/gi, "great dissolution (Mahapralaya)")
      .replace(/\bPralaya\s*\(great\s+dissolution\)/gi, "Pralaya (dissolution)")
      // शाब्दिक व व्याकरणिक दोष सुधार
      .replace(/\bself-strength\b/gi, "inner strength")
      .replace(/\btwo\s+Ayana\b/g, "two Ayanas")
      .replace(/\bone\s+day-night\b/gi, "one day and night")
      .replace(/\btoday's\s+modern\s+science\b/gi, "modern science")
      .replace(/\bascended\s+upward\b/gi, "ascended")
      .replace(/\bdescended\s+downward\b/gi, "descended")
      .replace(/\bin\s+a\s+auspicious\b/gi, "in an auspicious")
      .replace(/\bball\s+of\s+brilliance\b/gi, "radiant brilliance")
      .replace(/\b(seated\s+upon\s+(?:a|His)\s+)lotus\s+posture\b/gi, "$1lotus throne")
      .replace(/\bSupreme\s+Element\b/g, "Supreme Reality")
      .replace(/\bmusic-art\b/gi, "music and fine arts")
      .replace(/\bconstruction-art\b/gi, "architecture and construction")
      .replace(/\bthatahas\b/gi, "that has")
      .replace(/([?!])(['"”’])\./g, "$1$2")
  );
}

function cleanEnglishProseField(text) {
  return normalizeManasManujTerminology(stripDuplicateBracketGlosses(String(text || "").trim()));
}

function repairStructuralNewlines(text) {
  let out = stripInvisibleChars(text).replace(/\r\n/g, "\n").trim();

  // ब्लॉक-स्तरीय लाइन-ब्रेक सुरक्षित करें ताकि हेडिंग, इमेज, श्लोक, हाईलाइट या FAQ कभी चिपके नहीं
  out = out.replace(/([^\n])[ \t]+(#{2,3}[ \t]+)/g, "$1\n\n$2");
  out = out.replace(/([^\n])[ \t]+(!\[[^\]]*\]\(MM_IMG_URL_\d+(?:\s+"[^"]*")?\))/g, "$1\n\n$2");
  out = out.replace(/(!\[[^\]]*\]\(MM_IMG_URL_\d+(?:\s+"[^"]*")?\))[ \t]+([^\n])/g, "$1\n\n$2");
  out = out.replace(/([^\n])[ \t]+(\[\[\s*(?:LOCKED_VERSE|MM_VERSE)_\d+\s*\]\])/g, "$1\n\n$2");
  out = out.replace(/(\[\[\s*(?:LOCKED_VERSE|MM_VERSE)_\d+\s*\]\])[ \t]+([^\n])/g, "$1\n\n$2");
  out = out.replace(/([^\n])[ \t]+(:::(?:highlight|faq)\b)/gi, "$1\n\n$2");
  out = out.replace(/([^\n])[ \t]+(:::(?=[ \t]*(?:\n|$)))/g, "$1\n$2");
  out = out.replace(/(^|\n)[ \t]*:::[ \t]+([^\n])/g, "$1:::\n\n$2");
  out = out.replace(/([.:?!])[ \t]+(\*[ \t]+\*\*[^*\n]+\*\*)/g, "$1\n\n$2");

  // :::faq ब्लॉक के भीतर Q/A और अंतिम ::: को साफ़ अलग पंक्तियों में लाएँ
  out = out.replace(/(:::faq[^\n]*?)([\s\S]*?)(:::|\s*$)/gi, (full, openTag, inner, closeTag) => {
    const faqBody = String(inner || "")
      .replace(/[ \t]+((?:Question|Q)\s*\d*\s*:)/gi, "\n\n$1")
      .replace(/[ \t]+((?:Answer|Ans\.?|A)\s*\d*\s*:)/gi, "\n$1")
      .replace(/^\s+/, "")
      .replace(/\s+$/, "");
    const safeClose = closeTag && closeTag.trim() === ":::" ? ":::" : ":::";
    return `${openTag.trim()}\n${faqBody}\n${safeClose}`;
  });

  return out;
}

function restoreProtectedBlocks(translated, lockedVerses, imgUrls) {
  let out = repairStructuralNewlines(translated);
  out = out.replace(/\n*\s*\}\s*$/, "");

  let activeBlock = ""; // "highlight" | "faq" | ""
  let highlightFirstLineDone = false;

  const lines = out.split("\n");
  const cleanedLines = [];

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    const trimmed = line.trim();

    if (/^[ \t]*\[\[\s*(?:LOCKED_VERSE|MM_VERSE)_\d+\s*\]\][ \t]*$/.test(line)) {
      if (activeBlock) {
        cleanedLines.push(":::");
        activeBlock = "";
      }
      cleanedLines.push(trimmed);
      continue;
    }

    if (/^:::highlight\b/i.test(trimmed)) {
      if (activeBlock) cleanedLines.push(":::");
      activeBlock = "highlight";
      highlightFirstLineDone = false;
      cleanedLines.push(normalizeManasManujTerminology(stripDuplicateBracketGlosses(trimmed)));
      continue;
    }

    if (/^:::faq\b/i.test(trimmed)) {
      if (activeBlock) cleanedLines.push(":::");
      activeBlock = "faq";
      cleanedLines.push(trimmed);
      continue;
    }

    if (trimmed === ":::") {
      activeBlock = "";
      cleanedLines.push(":::");
      continue;
    }

    // यदि कोई :::highlight अनक्लोज़्ड रह गया और नया ## हेडिंग आ गया, तो उसे स्वतः बंद करें
    if (activeBlock === "highlight" && /^#{1,3}[ \t]+/.test(trimmed)) {
      cleanedLines.push(":::");
      cleanedLines.push("");
      activeBlock = "";
    }

    // हेडिंग से अतिरिक्त **बोल्ड** और पंक्ति के अंत से फालतू } हटाएँ
    let cleanedLine = line.replace(/^(#{1,4})\s+\*\*(.+?)\*\*\s*$/, "$1 $2");
    cleanedLine = cleanedLine.replace(/\}\s*$/, "");
    cleanedLine = stripDuplicateBracketGlosses(cleanedLine);
    cleanedLine = normalizeManasManujTerminology(cleanedLine);

    if (activeBlock === "highlight" && !highlightFirstLineDone && cleanedLine.trim()) {
      cleanedLine = cleanedLine.replace(/^[ \t]*→[ \t]+/, "");
      highlightFirstLineDone = true;
    }

    if (activeBlock === "faq") {
      cleanedLine = cleanedLine
        .replace(/^[ \t]*(?:Question\s*\d*|Q\d*)\s*:\s*/i, "Q: ")
        .replace(/^[ \t]*(?:Answer\s*\d*|Ans\.?\s*\d*|A\d*)\s*:\s*/i, "A: ");

      if (/^Q:\s+/i.test(cleanedLine.trim())) {
        const prev = cleanedLines.length ? cleanedLines[cleanedLines.length - 1].trim() : "";
        if (prev && !/^:::faq\b/i.test(prev)) {
          cleanedLines.push("");
        }
      }
    }

    cleanedLines.push(cleanedLine);
  }

  // यदि अंत में कोई :::highlight या :::faq खुला रह गया हो तो स्वतः बंद करें
  if (activeBlock) {
    cleanedLines.push(":::");
  }

  out = cleanedLines.join("\n");

  // अब इमेज URL और लॉक किए गए मूल देवनागरी :::verse बॉक्स ज्यों-के-त्यों रीस्टोर करें
  out = out.replace(/MM_IMG_URL_(\d+)/g, (m, num) => {
    const idx = Number(num);
    return imgUrls[idx] !== undefined ? imgUrls[idx] : m;
  });

  out = out.replace(/^[ \t]*\[\[\s*(?:LOCKED_VERSE|MM_VERSE)_(\d+)\s*\]\][ \t]*$/gm, (m, num) => {
    const idx = Number(num);
    return lockedVerses[idx] !== undefined ? `\n${lockedVerses[idx]}\n` : m;
  });

  out = out.replace(/\[\[\s*(?:LOCKED_VERSE|MM_VERSE)_(\d+)\s*\]\]/g, (m, num) => {
    const idx = Number(num);
    return lockedVerses[idx] !== undefined ? `\n\n${lockedVerses[idx]}\n\n` : m;
  });

  return out.replace(/\n{3,}/g, "\n\n").replace(/\n*\s*\}\s*$/, "").trim();
}

function validateTranslationOutput(sourceArticle, result, lockedVerses, sourceImagePaths) {
  const warnings = [];
  const bodyEn = String(result.body_en || "");
  const bodyHi = stripInvisibleChars(sourceArticle.body || "").replace(/\r\n/g, "\n");
  const slugEn = String(result.slug_en || "");

  // 1. Locked verses count & verbatim check
  const enVerses = bodyEn.match(/^[ \t]*:::verse[^\n]*\n[\s\S]*?\n[ \t]*:::[ \t]*$/gim) || [];
  if (enVerses.length !== lockedVerses.length) {
    warnings.push(`श्लोक (:::verse) संख्या असमान है: हिंदी ${lockedVerses.length}, अंग्रेज़ी ${enVerses.length}`);
  } else {
    for (let i = 0; i < lockedVerses.length; i++) {
      const expected = lockedVerses[i].replace(/\s+/g, " ").trim();
      const actual = String(enVerses[i] || "").replace(/\s+/g, " ").trim();
      if (expected !== actual) {
        warnings.push(`श्लोक #${i + 1} के मूल पाठ में बदलाव मिला है।`);
        break;
      }
    }
  }

  // 2. Image paths check
  const missingImgs = sourceImagePaths.filter((p) => !bodyEn.includes(p));
  if (missingImgs.length > 0) {
    warnings.push(`इमेज पाथ छूट गए हैं: ${missingImgs.join(", ")}`);
  }

  // 3. Even ::: fence count check
  const fenceLines = bodyEn.match(/^[ \t]*:::/gm) || [];
  if (fenceLines.length % 2 !== 0) {
    warnings.push(`अपूर्ण ब्लॉक (:::) मिला — कुल ${fenceLines.length} टैग (सम संख्या होनी चाहिए)।`);
  }

  // 4. Heading count check (## and ###)
  const hiH2 = (bodyHi.match(/^##[ \t]+/gm) || []).length;
  const enH2 = (bodyEn.match(/^##[ \t]+/gm) || []).length;
  const hiH3 = (bodyHi.match(/^###[ \t]+/gm) || []).length;
  const enH3 = (bodyEn.match(/^###[ \t]+/gm) || []).length;
  if (hiH2 !== enH2 || hiH3 !== enH3) {
    warnings.push(`हेडिंग संख्या अंतर — हिंदी (##:${hiH2}, ###:${hiH3}) बनाम अंग्रेज़ी (##:${enH2}, ###:${enH3})`);
  }

  // 5. Q1:/A1: check inside :::faq
  const faqMatches = bodyEn.match(/:::faq[\s\S]*?:::/gi) || [];
  const hasNumberedFaq = faqMatches.some((blk) => /^[ \t]*(?:Q\d+|A\d+|Question\s*\d*|Answer\s*\d*)\s*:/im.test(blk));
  if (hasNumberedFaq) {
    warnings.push("FAQ में Q1:/A1: मिला — केवल मानक Q: / A: रखें।");
  }

  // 6. Suspicious numeral or glossary drift check
  if (/\bbillion\s+\d+\s+(?:million|crore)\b/i.test(bodyEn)) {
    warnings.push("संदिग्ध संख्या पैटर्न मिला (जैसे 'billion ... million')।");
  }
  const proseOnly = bodyEn.replace(/^[ \t]*:::verse[\s\S]*?:::[ \t]*$/gim, "");
  if (/\b(?:Shivashakti|Sadasiva|Hateshvara|Kshirsagar|Kshirasagara|Brahm Khand|Shri Hari|Shri Vishnu|great deluge|Chaturjugi)\b/i.test(proseOnly)) {
    warnings.push("लॉक्ड ग्लॉसरी से बाहर की वर्तनी मिली।");
  }

  // 7. SEO Slug word count check
  const slugWords = slugEn.split("-").filter(Boolean).length;
  if (slugWords < 3 || slugWords > 6) {
    warnings.push(`SEO Slug में ${slugWords} शब्द हैं (मानक: 3 से 6 शब्द)।`);
  }

  return { ok: warnings.length === 0, warnings };
}

function parseGeminiJsonText(rawText) {
  const cleaned = String(rawText || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch (e) {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw e;
  }
}

function classifyAndScoreModel(name) {
  const n = String(name || "").toLowerCase();
  if (!n.includes("gemini")) return null;
  if (/(?:tts|audio|image|imagen|veo|lyria|live|embed|vision|robotics|computer|customtools|preview|exp|aqa|bison|gecko|gemma|1\.0|1\.5|2\.0|-001|-002)/.test(n)) {
    return null;
  }
  if (n === "gemini-2.5-pro") return null;

  if (n.includes("pro")) {
    let score = 70;
    if (/^gemini-3[\d.]*-pro$/.test(n)) score = 120;
    else if (n === "gemini-pro-latest") score = 108;
    return { name, tier: "pro", score };
  }

  if (n.includes("flash-lite")) {
    let score = 60;
    if (/^gemini-3[\d.]*-flash-lite$/.test(n)) score = 88;
    else if (n === "gemini-2.5-flash-lite") score = 84;
    else if (n === "gemini-flash-lite-latest") score = 80;
    return { name, tier: "lite", score };
  }

  if (n.includes("flash")) {
    let score = 65;
    if (/^gemini-3[\d.]*-flash$/.test(n)) score = 106;
    else if (n === "gemini-2.5-flash") score = 100;
    else if (n === "gemini-flash-latest") score = 92;
    return { name, tier: "flash", score };
  }

  return null;
}

async function getSmartPriorityModels(apiKey, preferredModel = "") {
  const preferred = String(preferredModel || "").trim().replace(/^models\//, "");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?pageSize=100&key=${encodeURIComponent(apiKey)}`,
      { method: "GET", signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) return preferred ? Array.from(new Set([preferred, ...FALLBACK_MODELS])) : FALLBACK_MODELS;

    const data = await res.json();
    const list = Array.isArray(data && data.models) ? data.models : [];
    const availableSet = new Set();
    const pros = [];
    const flashes = [];
    const lites = [];

    for (const m of list) {
      const methods = Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
      if (!methods.includes("generateContent")) continue;
      const shortName = String(m.name || "").replace(/^models\//, "").trim();
      availableSet.add(shortName);
      const info = classifyAndScoreModel(shortName);
      if (!info) continue;
      if (info.tier === "pro") pros.push(info);
      else if (info.tier === "flash") flashes.push(info);
      else if (info.tier === "lite") lites.push(info);
    }

    const byScore = (a, b) => b.score - a.score || b.name.localeCompare(a.name);
    pros.sort(byScore);
    flashes.sort(byScore);
    lites.sort(byScore);

    const queue = [];
    if (preferred) queue.push(preferred);
    if (pros.length) queue.push(pros[0].name);
    for (const f of flashes.slice(0, 2)) queue.push(f.name);
    for (const l of lites.slice(0, 2)) queue.push(l.name);

    for (const fb of FALLBACK_MODELS) {
      if (availableSet.has(fb)) queue.push(fb);
    }

    const unique = Array.from(new Set(queue));
    return unique.length ? unique : FALLBACK_MODELS;
  } catch (e) {
    clearTimeout(timer);
    return preferred ? Array.from(new Set([preferred, ...FALLBACK_MODELS])) : FALLBACK_MODELS;
  }
}

// ====================================================================
// STAGE 2: UPDATED MASTER AI SYSTEM PROMPT & TRANSLATION PIPELINE
// ====================================================================
async function translateWithGemini(apiKey, article, preferredModel = "", previousEnglishTitle = "") {
  const startedAt = Date.now();
  const titleHi = String(article.title || "").trim();
  const excerptHi = String(article.excerpt || "").trim();
  const bodyHi = String(article.body || "").trim();
  const categoryHi = String(article.category || "").trim();

  const { protectedText, lockedVerses, imgUrls, sourceImagePaths } = protectBlocksForTranslation(bodyHi);
  const sourceLineCount = protectedText.split("\n").filter((l) => l.trim()).length;

  const systemInstruction = [
    "You are the official English Studio literary translator and editor for manasmanuj.in (Author: Manas Manuj). Translate the given Hindi article (Title, Excerpt, Markdown Body, and FAQ) into dignified, natural, publication-grade English while strictly following every rule below:",
    "",
    "1. STRICT MARKDOWN & PLACEHOLDER PRESERVATION:",
    "- Preserve EVERY paragraph break (\\n\\n), blank line, heading (`## `, `### `), bullet list (`* `), bold (`**...**`), italic (`*...*`), image syntax (`![Translated Alt](MM_IMG_URL_N)`), `:::highlight Title ... :::`, and `:::faq ... :::`.",
    "- NEVER collapse multiple paragraphs, headings, lists, or blocks onto a single line. Always keep one blank line before and after every heading, image, list, placeholder, and `:::` block.",
    "- NEVER modify, translate, indent, or remove `[[LOCKED_VERSE_N]]` or `MM_IMG_URL_N` placeholders. Keep each `[[LOCKED_VERSE_N]]` on its own flush-left line.",
    "- NEVER put bold stars inside headings (write `## Heading`, NOT `## **Heading**`), and never add stray trailing `}` characters.",
    "- Inside `:::faq ... :::`: ALWAYS use exact unnumbered `Q:` and `A:` prefixes (NEVER `Q1:` / `A1:` or `Question 1:`). Separate each Q/A pair with one blank line and ALWAYS close the block with `:::` on a new line.",
    "- Inside `:::highlight` arrow chains, never place a leading `→` before the first item.",
    "",
    "2. ACCURATE NUMBERS & INDIAN NUMERAL CONVERSION:",
    "- Double-check every number, century, and cosmic time unit against the Hindi source:",
    "  * सोलह सौ = 1,600 / sixteen hundred (NEVER sixteen)",
    "  * 43 लाख 20 हजार = 4.32 million",
    "  * 4 अरब 32 करोड़ = 4.32 billion (NEVER '4 billion 32 million')",
    "  * 311 ट्रिलियन = 311 trillion",
    "- Preserve exact percentages (e.g., 99.8%) and counts (4 Vedas, 14 lokas, 24 syllables, 71 Mahayugas, 14 Manvantaras, 1,000 Mahayugas).",
    "- If `previous_english_title` is provided in the input JSON, cite that EXACT title verbatim whenever referencing the previous installment (never invent a different translation).",
    "",
    "3. LOCKED BRAND, DEITY, REALM & PHILOSOPHICAL GLOSSARY (MANDATORY):",
    "Always use these exact spellings consistently across Slug, Title, Excerpt, Body, Alt Text, and FAQ:",
    "- Books: `Shivshakti Tridev Gatha` (NEVER Shivashakti), `Sanatan Gaurav Gatha`",
    "- Sections: `Srishti Khand (the Creation Section)`, `Brahma Khand` (NEVER Brahm Khand), `Shakti Khand`",
    "- Deities & Sages: `Sadashiva` (NEVER Sadasiva), `Adishakti`, `Tridev` (NEVER Trimurti), `Sri Hari` / `Sri Vishnu` / `Sri Krishna` (NEVER Shri), `Narayana` (NEVER Narayanan), `Lord Brahma` (instead of `Brahma Ji`), `Hatakeshvara` (NEVER Hateshvara), `Veda-Mata (Mother of the Vedas)`, `Maharshi Kanada`, `Acharya Aryabhata`, `Acharya Brahmagupta`, `Acharya Charaka`, `Acharya Sushruta`",
    "- Cosmology & Terms: `Ksheersagar` (NEVER Kshirsagar/Kshirasagara), `Swargaloka` (NEVER Svargaloka), `Tapaloka` (NEVER Tapoloka), `Adho-lokas` (for सात अधो-लोक — NEVER translate the collective seven lower realms as Patala), `Chaturyugas` (NEVER Chaturjugis), `Pancha-Mahabhutas`, `Upavedas` (NEVER Upvedas), `six Shastras`, `Mahakala` (NEVER Mahakal), `Omkara` (NEVER Omkar), `Nada-Brahma` (NEVER Naad-brahma), `Brahma-Shakti`, `Nivrittakavacha`, `doha and chaupai` (NEVER choupai), `paramanu`, `Zawar`",
    "- NEVER erase core philosophical terms: preserve `Nishkama Karma`, `Purusha`, `Prakriti`, `Mahashunya`, `Mahapralaya`, `Vangmaya`, `Tapovana`, `Nada-Brahma`, `Parabrahman`, `Brahmavidya`, `Samskara`, `laya`, `sadhana`, `karma-bhumi`, `Karta`, `Karani`, `tattva-ekata`. Translate `महा-अंधकार` as `great darkness` (do NOT confuse it with `Mahashunya`).",
    "- First-mention gloss rule: When introducing a Sanskrit/cultural term (such as `abhaya varadan`, `nava-nidhi`, `khadga`, `trishul`, `kamandalu`, `subuddhi`, `parama-aushadhi`, `bhava-shool`, `Prakriti`, `Purusha`), provide a concise English gloss in parentheses on first mention only—e.g., `abhaya varadan (boon of fearlessness)`. Never create redundant doubled brackets like `foundation (solid foundation)` or `consciousness (Consciousness)`.",
    "- Dissolution distinction: Translate `महाप्रलय` strictly as `great dissolution (Mahapralaya)` (NEVER 'great deluge'). Translate ordinary `प्रलय` as `Pralaya (dissolution)`.",
    "",
    "4. REVERENT PRONOUNS, NATURAL ENGLISH & CAPITALIZATION:",
    "- Divine pronoun consistency: Capitalize pronouns consistently throughout the entire article, alt text, and FAQ—`She / Her / Herself` for Goddesses, `He / His / Himself` for Gods, `They / Their` for Sadashiva and Adishakti together, and strictly `It / Its` for formless `Parabrahman`. Keep lowercase `her/his` only for ordinary human examples.",
    "- No unnecessary mid-sentence capitalization for common nouns/concepts (`consciousness`, `time`, `time dilation`, `samadhi`, `dharma`, `sadhana`, `trigonometry`, `metallurgy`, `immunity`, `negative numbers`, `four Vedas`).",
    "- Avoid literal Hinglish calques, redundancies, and grammar slips (`in an auspicious`, subject-verb agreement like `The journey ... is`, `The goal ... is`). Use natural idioms: `Shelter of Motherly Love` (not Shadow), `radiant brilliance` (not ball of brilliance), `withdrew into the unmanifest` (not vanished/disappeared), `lotus throne` (not lotus posture for कमलासन), `sacred tradition tells us` (not legend says), `ways/paths` (not mediums), `allure (rasa)` (not juice of worldly delusion), `diverse life-forms (yonis)` (not diverse wombs), `one day and night` (not day-night), `ascended / descended` (not ascended upward / descended downward), `modern science` (not today's modern science), `equal roles` (for समान भूमिकाएँ).",
    "- When quoting a Hindi/Awadhi line inside prose, use Roman transliteration + one clear English meaning (never duplicate the English meaning).",
    "",
    "5. ENGLISH URL SLUG (SEO):",
    "- Generate a clean, lowercase, hyphenated English SEO slug of strictly 3 to 6 words (`a-z`, `0-9`, `-` only; no `.html`) containing the primary subject keywords and locked glossary spellings (e.g., `ksheersagar`, `adishakti`, `tridev`, `navdurga`, `sadashiva`).",
    "",
    "6. EXCERPT RULE:",
    "- For articles based on `Shivshakti Tridev Gatha`, clearly state that the article is 'a concise summary of [section/chapter] of the Shivshakti Tridev Gatha' (never claim it is a direct chapter/part of the book).",
    "",
    "Return ONLY valid JSON with keys: slug_en, title_en, excerpt_en, body_en."
  ].join("\n");

  const promptPayload = {
    category_hi: categoryHi,
    title_hi: titleHi,
    excerpt_hi: excerptHi,
    body_hi: protectedText
  };
  if (previousEnglishTitle) {
    promptPayload.previous_english_title = previousEnglishTitle;
  }
  const userPrompt = JSON.stringify(promptPayload);

  const modelsToTry = await getSmartPriorityModels(apiKey, preferredModel);
  const attemptErrors = [];
  let fallbackCollapsedResult = null;

  for (const model of modelsToTry) {
    const maxTriesForModel = 2;

    for (let attempt = 1; attempt <= maxTriesForModel; attempt++) {
      const remainingMs = GLOBAL_DEADLINE_MS - (Date.now() - startedAt);
      if (remainingMs < 7000) break;

      const lowerModel = model.toLowerCase();
      const isPro = lowerModel.includes("pro");
      const isLite = lowerModel.includes("flash-lite");
      const baseTimeout = isPro ? PRO_TIMEOUT_MS : (isLite ? LITE_TIMEOUT_MS : FLASH_TIMEOUT_MS);
      const timeoutMs = Math.min(baseTimeout, remainingMs - 1500);
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const genConfig = {
        temperature: 0.2,
        maxOutputTokens: 16384,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            slug_en: { type: "STRING" },
            title_en: { type: "STRING" },
            excerpt_en: { type: "STRING" },
            body_en: { type: "STRING" }
          },
          required: ["slug_en", "title_en", "excerpt_en", "body_en"]
        }
      };

      if (/^gemini-2\.5-flash(?!-lite)/.test(lowerModel)) {
        genConfig.thinkingConfig = { thinkingBudget: 1024 };
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      let res;
      try {
        res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: genConfig
          })
        });
      } catch (fetchErr) {
        clearTimeout(timer);
        attemptErrors.push(`${model}: ${fetchErr && fetchErr.name === "AbortError" ? "timeout" : "network error"}`);
        break;
      }
      clearTimeout(timer);

      if (!res.ok) {
        let msg = `HTTP ${res.status}`;
        try {
          const errJson = await res.json();
          if (errJson && errJson.error && errJson.error.message) {
            msg = `${res.status} (${String(errJson.error.message).slice(0, 90)})`;
          }
        } catch (e) {}
        if (res.status === 503 && attempt < maxTriesForModel && (GLOBAL_DEADLINE_MS - (Date.now() - startedAt)) > 18000) {
          await sleep(1500);
          continue;
        }
        attemptErrors.push(`${model}: ${msg}`);
        break;
      }

      const data = await res.json();
      const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
      const rawText = Array.isArray(parts) ? parts.map((p) => (p.thought ? "" : (p.text || ""))).join("") : "";
      if (!rawText) {
        attemptErrors.push(`${model}: empty response`);
        break;
      }

      try {
        const parsed = parseGeminiJsonText(rawText);
        const rawBodyEn = String(parsed.body_en || "").replace(/\r\n/g, "\n");
        const titleEn = cleanEnglishProseField(parsed.title_en || "");
        const excerptEn = cleanEnglishProseField(parsed.excerpt_en || "");
        const bodyEn = restoreProtectedBlocks(rawBodyEn, lockedVerses, imgUrls);
        const slugEn = normalizeAiEnglishSlug(parsed.slug_en || titleEn.split(/[:—-]/)[0] || article.slug || "");

        if (!titleEn || !bodyEn) {
          attemptErrors.push(`${model}: incomplete JSON`);
          break;
        }

        const rawLineCount = rawBodyEn.split("\n").filter((l) => l.trim()).length;
        const isSeverelyCollapsed = sourceLineCount >= 8 && rawLineCount <= Math.max(3, Math.floor(sourceLineCount * 0.25));

        const resultObj = {
          model,
          slug_en: slugEn,
          title_en: titleEn,
          excerpt_en: excerptEn,
          body_en: bodyEn,
          validation: validateTranslationOutput(article, { slug_en: slugEn, title_en: titleEn, excerpt_en: excerptEn, body_en: bodyEn }, lockedVerses, sourceImagePaths)
        };

        if (isSeverelyCollapsed) {
          if (!fallbackCollapsedResult) fallbackCollapsedResult = resultObj;
          attemptErrors.push(`${model}: collapsed newlines (${rawLineCount}/${sourceLineCount})`);
          if (attempt < maxTriesForModel && (GLOBAL_DEADLINE_MS - (Date.now() - startedAt)) > 20000) {
            await sleep(800);
            continue;
          }
          break;
        }

        return resultObj;
      } catch (parseErr) {
        attemptErrors.push(`${model}: JSON parse error`);
        break;
      }
    }
  }

  if (fallbackCollapsedResult) {
    return fallbackCollapsedResult;
  }

  throw new Error(`Gemini अनुवाद विफल — ${attemptErrors.join(" | ")}`);
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const authHeader = request.headers.get("authorization") || "";
    const ghToken = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!ghToken) {
      return jsonResponse({ ok: false, error: "कृपया पहले एडमिन पैनल में लॉगिन करें।" }, 401);
    }

    const { repo, branch } = await getTrustedRepoConfig(request, env);
    if (!repo) {
      return jsonResponse({ ok: false, error: "admin/config.yml से GitHub रिपॉज़िटरी का नाम नहीं मिला।" }, 500);
    }

    const authCheck = await verifyGitHubAdmin(repo, ghToken);
    if (!authCheck.ok) {
      return jsonResponse(
        { ok: false, error: "एडमिन प्रमाणीकरण विफल रहा। कृपया एडमिन पैनल में पुनः लॉगिन करें।" },
        authCheck.status === 401 ? 401 : 403
      );
    }

    const body = await request.json().catch(() => ({}));
    const action = String(body.action || "list").trim();

    if (action === "list") {
      const items = await listAllArticles(repo, branch, ghToken);
      const geminiReady = Boolean(String(env.GEMINI_API_KEY || env.GEMINI_API || "").trim());
      return jsonResponse({ ok: true, repo, branch, geminiReady, items });
    }

    if (action === "get") {
      const filename = String(body.filename || "").trim();
      if (!isValidFilename(filename)) {
        return jsonResponse({ ok: false, error: "अमान्य लेख फ़ाइल नाम।" }, 400);
      }
      const { sha, article } = await readArticleFile(repo, branch, ghToken, filename);
      return jsonResponse({ ok: true, filename, sha, article });
    }

    if (action === "translate") {
      const apiKey = String(env.GEMINI_API_KEY || env.GEMINI_API || "").trim();
      if (!apiKey) {
        return jsonResponse({ ok: false, error: "Cloudflare में GEMINI_API_KEY कॉन्फ़िगर नहीं है।" }, 500);
      }

      const filename = String(body.filename || "").trim();
      let sourceArticle = null;
      if (filename) {
        if (!isValidFilename(filename)) {
          return jsonResponse({ ok: false, error: "अमान्य लेख फ़ाइल नाम।" }, 400);
        }
        const loaded = await readArticleFile(repo, branch, ghToken, filename);
        sourceArticle = loaded.article;
      } else {
        sourceArticle = {
          title: body.title || "",
          excerpt: body.excerpt || "",
          body: body.body || "",
          category: body.category || "",
          slug: body.slug || "",
          is_series: Boolean(body.is_series),
          prev_article: body.prev_article || ""
        };
      }

      if (!String(sourceArticle.title || "").trim() || !String(sourceArticle.body || "").trim()) {
        return jsonResponse({ ok: false, error: "अनुवाद के लिए लेख का शीर्षक और मुख्य पाठ आवश्यक है।" }, 400);
      }

      const preferredModel = String(env.GEMINI_MODEL || "").trim();
      const previousEnglishTitle = await resolvePreviousEnglishTitle(repo, branch, ghToken, sourceArticle);
      const translated = await translateWithGemini(apiKey, sourceArticle, preferredModel, previousEnglishTitle);
      return jsonResponse({ ok: true, ...translated });
    }

    if (action === "publish" || action === "save_draft" || action === "unpublish" || action === "skip" || action === "unskip") {
      const filename = String(body.filename || "").trim();
      if (!isValidFilename(filename)) {
        return jsonResponse({ ok: false, error: "अमान्य लेख फ़ाइल नाम।" }, 400);
      }

      const { sha, article } = await readArticleFile(repo, branch, ghToken, filename);
      const updated = { ...article };
      const nowIso = new Date().toISOString();
      let commitMessage = `Update English status: ${filename}`;

      if (action === "publish" || action === "save_draft") {
        const titleEn = String(body.title_en || "").trim();
        const excerptEn = String(body.excerpt_en || "").trim();
        const bodyEn = String(body.body_en || "").trim().replace(/\n*\s*\}\s*$/, "");
        const slugEn = sanitizeEnglishSlug(body.slug_en || "");

        if (!titleEn || !bodyEn) {
          return jsonResponse({ ok: false, error: "अंग्रेज़ी शीर्षक (Title) और मुख्य पाठ (Body) खाली नहीं हो सकते।" }, 400);
        }

        updated.title_en = titleEn;
        updated.excerpt_en = excerptEn;
        updated.body_en = bodyEn;
        if (slugEn) {
          updated.slug_en = slugEn;
        } else {
          delete updated.slug_en;
        }
        updated.en_published = action === "publish";
        updated.en_skip = false;
        updated.en_updated_at = nowIso;
        commitMessage = action === "publish"
          ? `Publish English article: ${slugEn || article.slug || filename}`
          : `Save English draft: ${slugEn || article.slug || filename}`;
      } else if (action === "unpublish") {
        updated.en_published = false;
        updated.en_updated_at = nowIso;
        commitMessage = `Unpublish English article: ${article.slug_en || article.slug || filename}`;
      } else if (action === "skip") {
        updated.en_skip = true;
        updated.en_published = false;
        updated.en_updated_at = nowIso;
        commitMessage = `Mark article as Hindi-only: ${article.slug || filename}`;
      } else if (action === "unskip") {
        updated.en_skip = false;
        updated.en_updated_at = nowIso;
        commitMessage = `Re-enable English translation: ${article.slug || filename}`;
      }

      await writeArticleFile(repo, branch, ghToken, filename, updated, sha, commitMessage);
      return jsonResponse({
        ok: true,
        filename,
        item: summarizeArticle(filename, updated),
        article: updated
      });
    }

    return jsonResponse({ ok: false, error: "अमान्य अनुरोध।" }, 400);
  } catch (err) {
    return jsonResponse({ ok: false, error: err && err.message ? err.message : "सर्वर त्रुटि।" }, 500);
  }
}
