const ARTICLES_DIR = "content/articles";
const FALLBACK_MODELS = ["gemini-2.5-pro", "gemini-2.5-flash", "gemini-2.5-flash-lite"];
const GLOBAL_DEADLINE_MS = 78000;
const PRO_TIMEOUT_MS = 42000;
const FLASH_TIMEOUT_MS = 26000;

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
  const slug = String(art.slug || "").trim();
  const titleEn = String(art.title_en || "").trim();
  const bodyEn = String(art.body_en || "").trim();
  return {
    filename,
    slug,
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

  text = text.replace(/^:::verse[ \t]*\n[\s\S]*?\n:::[ \t]*$/gm, (match) => {
    const idx = verses.length;
    verses.push(match);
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
    "sanatan", "bharat", "mahabharata", "ramayana"
  ]);

  const normalizeWords = (s) =>
    String(s || "")
      .toLowerCase()
      .replace(/[^a-z\s-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  return String(text || "").replace(
    /([A-Za-z][A-Za-z\s'-]{1,60}?)\s*\(([A-Za-z][A-Za-z\s'/-]{1,60}?)\)/g,
    (fullMatch, before, inside) => {
      const cleanBefore = normalizeWords(before);
      const cleanInside = normalizeWords(inside);
      if (!cleanBefore || !cleanInside) return fullMatch;

      if (preserveTerms.has(cleanInside) && cleanInside !== cleanBefore) {
        return fullMatch;
      }

      if (cleanBefore === cleanInside) {
        return before.trim();
      }

      const beforeTokens = cleanBefore.split(" ").filter((w) => w.length > 2);
      const insideTokens = cleanInside.split(" ").filter((w) => w.length > 2);
      if (insideTokens.length > 0 && insideTokens.every((w) => beforeTokens.includes(w))) {
        return before.trim();
      }

      return fullMatch;
    }
  );
}

function restoreProtectedBlocks(translated, verses, imgUrls) {
  let out = String(translated || "").replace(/\r\n/g, "\n");

  out = out.replace(/MM_IMG_URL_(\d+)/g, (m, num) => {
    const idx = Number(num);
    return imgUrls[idx] !== undefined ? imgUrls[idx] : m;
  });

  out = out.replace(/\[\[\s*MM_VERSE_(\d+)\s*\]\]/g, (m, num) => {
    const idx = Number(num);
    return verses[idx] !== undefined ? verses[idx] : m;
  });

  out = out
    .split("\n")
    .map((line) => {
      if (line.trim().startsWith(":::verse") || line.trim() === ":::") return line;
      return stripDuplicateBracketGlosses(line);
    })
    .join("\n");

  return out.trim();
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
  if (/(?:tts|audio|image|imagen|veo|lyria|live|embed|vision|robotics|computer|aqa|bison|gecko|gemma|1\.0|1\.5|2\.0|-001|-002)/.test(n)) {
    return null;
  }

  if (n.includes("pro")) {
    let score = 70;
    if (/^gemini-3[\d.]*-pro$/.test(n)) score = 120;
    else if (n === "gemini-2.5-pro") score = 115;
    else if (/^gemini-3[\d.]*-pro/.test(n)) score = 112;
    else if (n === "gemini-pro-latest") score = 108;
    return { name, tier: "pro", score };
  }

  if (n.includes("flash-lite")) {
    let score = 60;
    if (/^gemini-3[\d.]*-flash-lite$/.test(n)) score = 88;
    else if (n === "gemini-2.5-flash-lite") score = 84;
    else if (/^gemini-3[\d.]*-flash-lite/.test(n)) score = 80;
    return { name, tier: "lite", score };
  }

  if (n.includes("flash")) {
    let score = 65;
    if (/^gemini-3[\d.]*-flash$/.test(n)) score = 104;
    else if (n === "gemini-2.5-flash") score = 100;
    else if (/^gemini-3[\d.]*-flash/.test(n)) score = 96;
    else if (n === "gemini-flash-latest") score = 92;
    return { name, tier: "flash", score };
  }

  return null;
}

async function getSmartPriorityModels(apiKey) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?pageSize=100&key=${encodeURIComponent(apiKey)}`,
      { method: "GET", signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) return FALLBACK_MODELS;

    const data = await res.json();
    const list = Array.isArray(data && data.models) ? data.models : [];
    const pros = [];
    const flashes = [];
    const lites = [];

    for (const m of list) {
      const methods = Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
      if (!methods.includes("generateContent")) continue;
      const shortName = String(m.name || "").replace(/^models\//, "").trim();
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
    if (pros.length) queue.push(pros[0].name);
    for (const f of flashes.slice(0, 2)) queue.push(f.name);
    if (lites.length) queue.push(lites[0].name);

    const unique = Array.from(new Set(queue));
    return unique.length ? unique : FALLBACK_MODELS;
  } catch (e) {
    clearTimeout(timer);
    return FALLBACK_MODELS;
  }
}

async function translateWithGemini(apiKey, article) {
  const startedAt = Date.now();
  const titleHi = String(article.title || "").trim();
  const excerptHi = String(article.excerpt || "").trim();
  const bodyHi = String(article.body || "").trim();
  const categoryHi = String(article.category || "").trim();

  const { protectedText, verses, imgUrls } = protectBlocksForTranslation(bodyHi);

  const systemInstruction = [
    "You are the senior editorial translator for 'Manas Manuj' (manasmanuj.in), a scholarly Hindi-English platform dedicated to Sanatan Philosophy, Puranic Literature, and Vedic Science.",
    "Translate the provided Hindi article into refined, dignified, publication-grade English with utmost fidelity to philosophical nuance while strictly following these rules:",
    "1. PRESERVE PLACEHOLDERS EXACTLY: Never modify, translate, or remove any [[MM_VERSE_N]] or MM_IMG_URL_N placeholder. Keep them on their exact lines.",
    "2. NO BRACKET DUPLICATION: When the Hindi text contains English glosses in parentheses such as 'चेतना (Consciousness)', 'लय (Rhythm)', or 'ब्रह्मांड (Universe)', NEVER write redundant duplicates like 'consciousness (Consciousness)' or 'rhythm (Rhythm)'. Use natural scholarly phrasing; retain authentic Sanskrit/philosophical terms cleanly when appropriate like 'Brahmanda (Cosmic Egg)', 'Parabrahman', 'Adishakti', 'Kalpa', 'Nada-Brahma', 'Sanatana Dharma', 'Tapovana'.",
    "3. PRESERVE ALL MARKDOWN & CUSTOM BLOCKS: Keep all headings (##, ###), bold (**), italic (*), bullet/numbered lists, image captions, and custom container delimiters exactly intact: ':::highlight <English Heading> ... :::' and ':::faq <English Heading> ... :::'. Inside :::faq blocks, format every question starting with 'Q: ' and every answer starting with 'A: '.",
    "4. COMPLETENESS & PRECISION: Translate every paragraph faithfully without summarizing, omitting points, or adding outside commentary.",
    "Return ONLY valid JSON with keys: title_en, excerpt_en, body_en."
  ].join("\n");

  const userPrompt = JSON.stringify({
    category_hi: categoryHi,
    title_hi: titleHi,
    excerpt_hi: excerptHi,
    body_hi: protectedText
  });

  const modelsToTry = await getSmartPriorityModels(apiKey);
  const attemptErrors = [];

  for (const model of modelsToTry) {
    const remainingMs = GLOBAL_DEADLINE_MS - (Date.now() - startedAt);
    if (remainingMs < 7000) break;

    const isPro = model.toLowerCase().includes("pro");
    const timeoutMs = Math.min(isPro ? PRO_TIMEOUT_MS : FLASH_TIMEOUT_MS, remainingMs - 1500);
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const genConfig = {
      temperature: 0.25,
      maxOutputTokens: 16384,
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          title_en: { type: "STRING" },
          excerpt_en: { type: "STRING" },
          body_en: { type: "STRING" }
        },
        required: ["title_en", "excerpt_en", "body_en"]
      }
    };

    if (model.startsWith("gemini-2.5-pro")) {
      genConfig.thinkingConfig = { thinkingBudget: 512 };
    } else if (/^gemini-2\.5-flash(?!-lite)/.test(model)) {
      genConfig.thinkingConfig = { thinkingBudget: 0 };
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
      continue;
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
      attemptErrors.push(`${model}: ${msg}`);
      continue;
    }

    const data = await res.json();
    const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
    const rawText = Array.isArray(parts) ? parts.map((p) => p.text || "").join("") : "";
    if (!rawText) {
      attemptErrors.push(`${model}: empty response`);
      continue;
    }

    try {
      const parsed = parseGeminiJsonText(rawText);
      const titleEn = stripDuplicateBracketGlosses(String(parsed.title_en || "").trim());
      const excerptEn = stripDuplicateBracketGlosses(String(parsed.excerpt_en || "").trim());
      const bodyEn = restoreProtectedBlocks(parsed.body_en || "", verses, imgUrls);

      if (!titleEn || !bodyEn) {
        attemptErrors.push(`${model}: incomplete JSON`);
        continue;
      }

      return {
        model,
        title_en: titleEn,
        excerpt_en: excerptEn,
        body_en: bodyEn
      };
    } catch (parseErr) {
      attemptErrors.push(`${model}: JSON parse error`);
      continue;
    }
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
          category: body.category || ""
        };
      }

      if (!String(sourceArticle.title || "").trim() || !String(sourceArticle.body || "").trim()) {
        return jsonResponse({ ok: false, error: "अनुवाद के लिए लेख का शीर्षक और मुख्य पाठ आवश्यक है।" }, 400);
      }

      const translated = await translateWithGemini(apiKey, sourceArticle);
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
        const bodyEn = String(body.body_en || "").trim();

        if (!titleEn || !bodyEn) {
          return jsonResponse({ ok: false, error: "अंग्रेज़ी शीर्षक (Title) और मुख्य पाठ (Body) खाली नहीं हो सकते।" }, 400);
        }

        updated.title_en = titleEn;
        updated.excerpt_en = excerptEn;
        updated.body_en = bodyEn;
        updated.en_published = action === "publish";
        updated.en_skip = false;
        updated.en_updated_at = nowIso;
        commitMessage = action === "publish"
          ? `Publish English article: ${article.slug || filename}`
          : `Save English draft: ${article.slug || filename}`;
      } else if (action === "unpublish") {
        updated.en_published = false;
        updated.en_updated_at = nowIso;
        commitMessage = `Unpublish English article: ${article.slug || filename}`;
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
