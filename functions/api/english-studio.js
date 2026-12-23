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

function cleanSlugBase(rawSlug) {
  return String(rawSlug || "")
    .toLowerCase()
    .trim()
    .replace(/\.html$/i, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

function normalizeEnglishSlug(rawSlug) {
  let slug = cleanSlugBase(
    String(rawSlug || "")
      .replace(/sadasiva/gi, "sadashiva")
      .replace(/shivashakti/gi, "shivshakti")
      .replace(/trimurti/gi, "tridev")
      .replace(/maharishi-kanad(?!a)/gi, "maharshi-kanada")
      .replace(/maharshi-kanad(?!a)/gi, "maharshi-kanada")
      .replace(/brahm-khand/gi, "brahma-khand")
  );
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

function protectBlocksForTranslation(markdown) {
  const verses = [];
  const imgUrls = [];

  let text = String(markdown || "").replace(/\r\n/g, "\n");

  text = text.replace(/^[ \t]*:::verse[ \t]*\n([\s\S]*?)\n[ \t]*:::[ \t]*$/gm, (match, inner) => {
    const idx = verses.length;
    const cleanInner = String(inner || "")
      .split("\n")
      .map((l) => l.trim())
      .join("\n")
      .trim();
    verses.push(`:::verse\n${cleanInner}\n:::`);
    return `[[MM_VERSE_${idx}]]`;
  });

  text = text.replace(/!\[([^\]]*)\]\(([^)\s]+)((?:\s+"[^"]*")?)\)/g, (full, alt, url, titlePart) => {
    const idx = imgUrls.length;
    imgUrls.push(url);
    return `![${alt}](MM_IMG_URL_${idx}${titlePart || ""})`;
  });

  return { protectedText: text, verses, imgUrls };
}

function stripDuplicateBracketGlosses(text) {
  const preserveTerms = new Set([
    "brahmanda", "cosmic egg", "sanskrit", "veda", "vedas", "upanishad", "upanishads",
    "purana", "puranas", "dharma", "karma", "bhakti", "jnana", "yoga", "mantra", "mantras",
    "shloka", "doha", "chaupai", "pada", "tapovana", "vangmaya", "nada", "kalpa",
    "rishis", "rishi", "prakriti", "purusha", "adishakti", "parabrahman", "sanatana",
    "sanatan", "bharat", "mahabharata", "ramayana", "aachhadane", "chhanda",
    "mahashunya", "mahapralaya", "srishti khand", "the creation section",
    "sadashiva", "tridev", "nishkama karma", "tapas", "tapasya", "sadhana", "laya",
    "samhara", "subuddhi", "khadga", "trishul", "trident", "sword", "kamandalu",
    "vanamala", "rudraksha", "parama-aushadhi", "nava-nidhi", "abhaya", "abhaya varadan",
    "boon of fearlessness", "nine treasures", "bhava-shool", "lila", "maya", "moksha",
    "samsara", "brahmavidya", "samskara", "purushartha", "triguna", "jyotirlinga",
    "ksheersagar", "right discernment", "ultimate medicine", "supreme remedy",
    "great time", "divine slumber", "ocean of milk", "primordial sound", "sacred offerings",
    "auxiliary vedas", "philosophical treatises", "dissolution", "kala-tattva", "kala",
    "lunar fortnights", "fortnights", "month", "year", "righteousness", "unrighteousness",
    "spiritual practice", "adho-lokas", "lokas", "nature", "consciousness", "prana",
    "life-force", "one nimesha", "nimesha", "yoganidra", "great void"
  ]);

  const stopWords = new Set(["that", "this", "with", "from", "into", "over", "their", "your", "have", "been", "true"]);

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

      const beforeTokens = cleanBefore.split(" ").filter((w) => w.length >= 4 && !stopWords.has(w));
      const insideTokens = cleanInside.split(" ").filter((w) => w.length >= 4 && !stopWords.has(w));

      if (preserveTerms.has(cleanInside) && !insideTokens.some((w) => beforeTokens.includes(w))) {
        return fullMatch;
      }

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
      .replace(/\bSadasiva\b/g, "Sadashiva")
      .replace(/\bsadasiva\b/g, "sadashiva")
      .replace(/\bShivashakti\b/g, "Shivshakti")
      .replace(/\bshivashakti\b/g, "shivshakti")
      .replace(/\bBrahm\s+Khand\b/g, "Brahma Khand")
      .replace(/\bKshirasagara\b/g, "Ksheersagar")
      .replace(/\bShri\s+(Hari|Vishnu|Krishna|Ram|Rama)\b/g, "Sri $1")
      .replace(/\bSvargaloka\b/g, "Swargaloka")
      .replace(/\bMaharishi\s+Kanad(?:a)?\b/g, "Maharshi Kanada")
      .replace(/\bMaharshi\s+Kanad\b(?!a)/g, "Maharshi Kanada")
      .replace(/\bparmanu\b/g, "paramanu")
      .replace(/\bParmanu\b/g, "Paramanu")
      .replace(/\bJawar\s+region\b/g, "Zawar region")
      .replace(/\bgreat deluge(?:\s*\(Mahapralaya\))?/gi, "great dissolution (Mahapralaya)")
      .replace(/\bPralaya\s*\(great\s+dissolution\)/gi, "Pralaya (dissolution)")
      .replace(/\bTrimurti\b/g, "Tridev")
      .replace(/\bself-strength\b/gi, "inner strength")
      .replace(/\btwo\s+Ayana\b/g, "two Ayanas")
      .replace(/\bone\s+day-night\b/gi, "one day and night")
      .replace(/\btoday's\s+modern\s+science\b/gi, "modern science")
      .replace(/\bSupreme\s+Element\b/g, "Supreme Reality")
      .replace(/\bmusic-art\b/gi, "music and fine arts")
      .replace(/\bconstruction-art\b/gi, "architecture and construction")
      .replace(/([?!])(['"”’])\./g, "$1$2")
  );
}

function cleanEnglishProseField(text) {
  return normalizeManasManujTerminology(stripDuplicateBracketGlosses(String(text || "").trim()));
}

function repairStructuralNewlines(text) {
  let out = String(text || "").replace(/\r\n/g, "\n").trim();

  // यदि मॉडल ने हेडिंग्स, इमेज, बुलेट्स, हाईलाइट या FAQ को एक ही लाइन में चिपका दिया हो तो लाइन-ब्रेक बहाल करें
  out = out.replace(/([^\n])[ \t]+(#{2,3}[ \t]+)/g, "$1\n\n$2");
  out = out.replace(/([^\n])[ \t]+(!\[[^\]]*\]\(MM_IMG_URL_\d+(?:\s+"[^"]*")?\))/g, "$1\n\n$2");
  out = out.replace(/(!\[[^\]]*\]\(MM_IMG_URL_\d+(?:\s+"[^"]*")?\))[ \t]+([^\n])/g, "$1\n\n$2");
  out = out.replace(/([^\n])[ \t]+(\[\[\s*MM_VERSE_\d+\s*\]\])/g, "$1\n\n$2");
  out = out.replace(/(\[\[\s*MM_VERSE_\d+\s*\]\])[ \t]+([^\n])/g, "$1\n\n$2");
  out = out.replace(/([^\n])[ \t]+(:::(?:highlight|faq)\b)/gi, "$1\n\n$2");
  out = out.replace(/([^\n])[ \t]+(:::(?=[ \t]*(?:\n|$)))/g, "$1\n$2");
  out = out.replace(/([.:?!])[ \t]+(\*[ \t]+\*\*[^*\n]+\*\*)/g, "$1\n\n$2");

  // :::faq ब्लॉक के भीतर Q/A के बीच और बंद करने वाले ::: से पहले सटीक लाइन-ब्रेक सुनिश्चित करें
  out = out.replace(/(:::faq[^\n]*?)([\s\S]*?)(:::)(?=\s|$)/gi, (full, openTag, inner, closeTag) => {
    const faqBody = String(inner || "")
      .replace(/[ \t]+(Q\d*\s*:)/g, "\n\n$1")
      .replace(/[ \t]+(A\d*\s*:)/g, "\n$1")
      .replace(/^\s+/, "")
      .replace(/\s+$/, "");
    return `${openTag.trim()}\n${faqBody}\n${closeTag}`;
  });

  return out;
}

function restoreProtectedBlocks(translated, verses, imgUrls) {
  let out = repairStructuralNewlines(translated);

  out = out.replace(/\n*\s*\}\s*$/, "");

  let inHighlight = false;
  let highlightFirstLineDone = false;
  let inFaq = false;

  const lines = out.split("\n");
  const cleanedLines = [];

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    const trimmed = line.trim();

    if (/^[ \t]*\[\[\s*MM_VERSE_\d+\s*\]\][ \t]*$/.test(line)) {
      cleanedLines.push(trimmed);
      continue;
    }

    if (/^:::highlight\b/i.test(trimmed)) {
      inHighlight = true;
      highlightFirstLineDone = false;
      cleanedLines.push(normalizeManasManujTerminology(stripDuplicateBracketGlosses(trimmed)));
      continue;
    }

    if (/^:::faq\b/i.test(trimmed)) {
      inFaq = true;
      cleanedLines.push(trimmed);
      continue;
    }

    if (trimmed === ":::") {
      inHighlight = false;
      inFaq = false;
      cleanedLines.push(":::");
      continue;
    }

    let cleanedLine = line.replace(/^(#{1,4})\s+\*\*(.+?)\*\*\s*$/, "$1 $2");
    cleanedLine = stripDuplicateBracketGlosses(cleanedLine);
    cleanedLine = normalizeManasManujTerminology(cleanedLine);

    if (inHighlight && !highlightFirstLineDone && cleanedLine.trim()) {
      cleanedLine = cleanedLine.replace(/^[ \t]*→[ \t]+/, "");
      highlightFirstLineDone = true;
    }

    if (inFaq) {
      cleanedLine = cleanedLine
        .replace(/^[ \t]*Q\d*\s*:\s*/i, "Q: ")
        .replace(/^[ \t]*A\d*\s*:\s*/i, "A: ");

      if (/^Q:\s+/i.test(cleanedLine.trim())) {
        const prev = cleanedLines.length ? cleanedLines[cleanedLines.length - 1].trim() : "";
        if (prev && !/^:::faq\b/i.test(prev)) {
          cleanedLines.push("");
        }
      }
    }

    cleanedLines.push(cleanedLine);
  }

  out = cleanedLines.join("\n");

  out = out.replace(/MM_IMG_URL_(\d+)/g, (m, num) => {
    const idx = Number(num);
    return imgUrls[idx] !== undefined ? imgUrls[idx] : m;
  });

  out = out.replace(/^[ \t]*\[\[\s*MM_VERSE_(\d+)\s*\]\][ \t]*$/gm, (m, num) => {
    const idx = Number(num);
    return verses[idx] !== undefined ? verses[idx] : m;
  });

  out = out.replace(/\[\[\s*MM_VERSE_(\d+)\s*\]\]/g, (m, num) => {
    const idx = Number(num);
    return verses[idx] !== undefined ? `\n\n${verses[idx]}\n\n` : m;
  });

  return out.replace(/\n{3,}/g, "\n\n").replace(/\n*\s*\}\s*$/, "").trim();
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

async function translateWithGemini(apiKey, article, preferredModel = "") {
  const startedAt = Date.now();
  const titleHi = String(article.title || "").trim();
  const excerptHi = String(article.excerpt || "").trim();
  const bodyHi = String(article.body || "").trim();
  const categoryHi = String(article.category || "").trim();

  const { protectedText, verses, imgUrls } = protectBlocksForTranslation(bodyHi);
  const sourceLineCount = protectedText.split("\n").filter((l) => l.trim()).length;

  const systemInstruction = [
    "You are the chief literary editor and translator for 'Manas Manuj' (manasmanuj.in), a prestigious Hindi-English platform on Sanatan Philosophy, Puranic Literature, and Vedic Science.",
    "Produce a FINAL, publication-ready, self-proofread English translation in one pass—so polished that zero further copyediting is required—strictly obeying these rules:",
    "1. PRESERVE ALL MARKDOWN LINE BREAKS & PLACEHOLDERS EXACTLY: Inside the JSON string 'body_en', ALWAYS preserve every paragraph break (\\n\\n) and line break (\\n) from 'body_hi'. NEVER flatten or merge paragraphs, ##/### headings, images, bullet items, :::highlight, or :::faq onto a single line. Every heading, image, bullet point, :::highlight opener/body/closer, :::faq opener/Q:/A:/closer, and [[MM_VERSE_N]] placeholder MUST sit on its own separate line. Never modify, translate, indent, or remove any [[MM_VERSE_N]] or MM_IMG_URL_N placeholder.",
    "2. STRICT FACTUAL & NUMERICAL ACCURACY: Double-check every number, year, century, and metaphor against the Hindi original (e.g., 'सोलह सौ वर्ष' MUST be 'sixteen hundred years', never 'sixteen years'; keep 'the crest of a peacock' and 'the jewel of a serpent' distinct). Preserve nuances like 'मानो' ('as if'). Do not mislabel all seven lower realms ('अधो-लोक') as 'Patala'—use 'Adho-lokas' (Patala is only the seventh realm). Translate 'प्रलय' as 'Pralaya (dissolution)' and reserve 'great dissolution (Mahapralaya)' strictly for 'महाप्रलय'.",
    "3. REVERENT, IDIOMATIC LITERARY ENGLISH (BODY & HEADINGS): Avoid clunky literal Hindi-to-English calques and mid-sentence unnecessary capitals (write 'consciousness', 'time', 'time dilation', 'samadhi', 'dharma', 'sadhana', 'four Vedas' in natural lowercase mid-sentence). Use dignified prose: 'ममता की छाया' -> 'the shelter of motherly love', 'कथा कहती है' -> 'sacred tradition tells us', 'माध्यम' -> 'ways/paths', 'अंतर्धान हो गए' -> 'withdrew into the unmanifest' (not 'vanished'), 'परम तत्व' -> 'Supreme Reality' (not 'Supreme Element'), 'एक दिन-रात' -> 'one day and night' (not 'one day-night'), 'आधुनिक विज्ञान' -> 'modern science' (not 'today's modern science'), 'हर कमी की पूर्ति' -> 'Fulfillment of Every Need', 'मन का हल्कापन' -> 'Lightness of Mind', 'अचल संपदा' -> 'enduring prosperity', 'आत्मबल' -> 'inner strength', 'दुष्ट' -> 'malevolent'.",
    "4. STRICT DIVINE PRONOUN & BRAND SPELLING CONSISTENCY: Capitalize divine pronouns consistently everywhere including image captions—NEVER mix uppercase and lowercase for the same deity. Always use 'She/Her/Hers/Herself' for Devi/Adishakti/Navdurga, 'He/His/Him/Himself' for Shiva/Vishnu/Brahma, and 'It/Its' for formless Parabrahman. Use exact brand spellings: 'Shivshakti Tridev Gatha', 'Sanatan Gaurav Gatha', 'Sadashiva', 'Adishakti', 'Tridev', 'Srishti Khand', 'Brahma Khand' (never 'Brahm Khand'), 'Ksheersagar' (never 'Kshirasagara'), 'Sri Hari / Sri Vishnu / Sri Krishna' (never 'Shri'), 'Swargaloka' (never 'Svargaloka'), 'Maharshi Kanada', 'Acharya Aryabhata', 'Acharya Brahmagupta', 'Acharya Charaka', 'Acharya Sushruta', 'paramanu', 'Zawar', 'two Ayanas'.",
    "5. FIRST-MENTION GLOSS FOR SANSKRIT TERMS, NO DUPLICATE ENGLISH BRACKETS: Retain authentic Sanskrit/Indic terms (including 'Mahashunya (great void)', 'Prakriti (nature) and Purusha (consciousness)', 'Nishkama Karma', 'abhaya varadan (boon of fearlessness)', 'nava-nidhi (nine treasures)', 'khadga (sword)', 'trishul (trident)', 'parama-aushadhi (supreme remedy)', 'subuddhi (right discernment)', 'tapas (austerity)', 'bhava-shool (thorns of worldly suffering)') with a concise English gloss in parentheses on FIRST mention. Conversely, when the Hindi original has common English glosses in parentheses like 'मजबूत आधार (Solid Foundation)' or 'चेतना (Consciousness)', integrate them naturally in lowercase mid-sentence WITHOUT repeating them in parentheses.",
    "6. PRESERVE INLINE BOLD/ITALICS & CLEAN MARKDOWN BLOCKS: STRICTLY preserve inline Markdown bold (**...**) and italics (*...*) from the Hindi source inside paragraphs and bullet lists. Keep ## and ### headings clean WITHOUT wrapping heading text in **bold**. Preserve :::highlight <English Heading> ... ::: (never start the first item with a leading '→') and :::faq ... :::. Inside :::faq, ALWAYS use unnumbered 'Q: ' and 'A: ' (NEVER 'Q1:'/'A1:') on separate lines with a blank line between every Q/A pair, always closing with ':::'. Never emit stray braces or code fences.",
    "7. CONCISE ENGLISH SEO SLUG (slug_en): Generate a crisp lowercase ASCII URL slug of STRICTLY 3 to 6 words (e.g., 'first-law-of-creation-vedas-time', 'navdurga-nine-forms-adishakti', 'ancient-indian-science').",
    "Return ONLY valid JSON with keys: slug_en, title_en, excerpt_en, body_en."
  ].join("\n");

  const userPrompt = JSON.stringify({
    category_hi: categoryHi,
    title_hi: titleHi,
    excerpt_hi: excerptHi,
    body_hi: protectedText
  });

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
        temperature: 0.25,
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
        const bodyEn = restoreProtectedBlocks(rawBodyEn, verses, imgUrls);
        const slugEn = normalizeEnglishSlug(parsed.slug_en || titleEn.split(/[:—-]/)[0] || article.slug || "");

        if (!titleEn || !bodyEn) {
          attemptErrors.push(`${model}: incomplete JSON`);
          break;
        }

        // जाँचें कि कहीं मॉडल ने सभी पैराग्राफ़/हेडिंग्स को एक ही लाइन में तो नहीं चिपका दिया
        const rawLineCount = rawBodyEn.split("\n").filter((l) => l.trim()).length;
        const isSeverelyCollapsed = sourceLineCount >= 8 && rawLineCount <= Math.max(3, Math.floor(sourceLineCount * 0.25));

        const resultObj = {
          model,
          slug_en: slugEn,
          title_en: titleEn,
          excerpt_en: excerptEn,
          body_en: bodyEn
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
          slug: body.slug || ""
        };
      }

      if (!String(sourceArticle.title || "").trim() || !String(sourceArticle.body || "").trim()) {
        return jsonResponse({ ok: false, error: "अनुवाद के लिए लेख का शीर्षक और मुख्य पाठ आवश्यक है।" }, 400);
      }

      const preferredModel = String(env.GEMINI_MODEL || "").trim();
      const translated = await translateWithGemini(apiKey, sourceArticle, preferredModel);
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
        const slugEn = normalizeEnglishSlug(body.slug_en || "");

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
