const LOG_FILE_PATH = "data/whatsapp-log.json";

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
    "User-Agent": "ManasManuj-WhatsApp-Poster"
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

async function readWhatsAppLog(repo, branch, token) {
  const url = `https://api.github.com/repos/${repo}/contents/${LOG_FILE_PATH}?ref=${encodeURIComponent(branch)}`;
  const res = await fetch(url, { method: "GET", headers: ghHeaders(token) });

  if (res.status === 404) {
    return { exists: false, sha: null, log: { postedIds: [], bookStats: {}, history: [] } };
  }
  if (!res.ok) {
    throw new Error(`GitHub से whatsapp-log पढ़ने में त्रुटि (${res.status})`);
  }

  const data = await res.json();
  let parsed = { postedIds: [], bookStats: {}, history: [] };
  try {
    const decoded = base64ToUtf8(data.content || "");
    const obj = JSON.parse(decoded);
    parsed = {
      postedIds: Array.isArray(obj.postedIds) ? obj.postedIds : [],
      bookStats: obj.bookStats && typeof obj.bookStats === "object" && !Array.isArray(obj.bookStats) ? obj.bookStats : {},
      history: Array.isArray(obj.history) ? obj.history : []
    };
  } catch (e) {}

  return { exists: true, sha: data.sha || null, log: parsed };
}

async function writeWhatsAppLog(repo, branch, token, logObj, sha, commitMessage) {
  const url = `https://api.github.com/repos/${repo}/contents/${LOG_FILE_PATH}`;
  const cleanLog = {
    updatedAt: new Date().toISOString(),
    postedIds: Array.from(new Set(Array.isArray(logObj.postedIds) ? logObj.postedIds : [])),
    bookStats: logObj.bookStats && typeof logObj.bookStats === "object" ? logObj.bookStats : {},
    history: Array.isArray(logObj.history) ? logObj.history.slice(0, 150) : []
  };

  const body = {
    message: `${commitMessage} [skip ci]`,
    content: utf8ToBase64(JSON.stringify(cleanLog, null, 2) + "\n"),
    branch
  };
  if (sha) body.sha = sha;

  const res = await fetch(url, {
    method: "PUT",
    headers: { ...ghHeaders(token), "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const errTxt = await res.text();
    throw new Error(`WhatsApp लॉग सेव करने में त्रुटि (${res.status}): ${errTxt.slice(0, 160)}`);
  }

  return cleanLog;
}

async function generateBookPostWithGemini(env, book, angleHint, previousText) {
  const apiKey = String(env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error("Cloudflare Pages के Variables & Secrets में GEMINI_API_KEY सेव नहीं है। अभी आप '🔄 अगला टेम्पलेट' बटन से तुरंत नया पोस्ट ले सकते हैं।");
  }

  const model = String(env.GEMINI_MODEL || "gemini-2.5-flash").trim();
  const bookTitle = String((book && book.title) || "").trim();
  const bookUrl = String((book && book.url) || "https://manasmanuj.in/").trim();
  const bookFacts = String((book && book.facts) || "").trim();
  const ctaLabel = String((book && book.ctaLabel) || "📖 विवरण व ऑर्डर:").trim();

  const prompt = [
    "आप हिंदी साहित्यकार एवं सनातन दर्शन के शोधकर्ता 'मानस मनुज' (manasmanuj.in) के आधिकारिक WhatsApp Channel के लिए एक अत्यंत गरिमामय, परिपक्व और आकर्षक पुस्तक प्रचार संदेश लिख रहे हैं।",
    "",
    "पुस्तक के प्रामाणिक तथ्य (इन तथ्यों से बाहर कोई नया दाम, पृष्ठ संख्या या काल्पनिक दावा न जोड़ें):",
    `- पुस्तक का नाम: ${bookTitle}`,
    `- मुख्य विवरण: ${bookFacts}`,
    `- आधिकारिक लिंक (अंत में ज्यों का त्यों शामिल करें): ${bookUrl}`,
    "",
    `इस बार का विशेष दृष्टिकोण (Angle): ${angleHint || "पाठकों के लिए एक ताज़ा, विचारोत्तेजक और साहित्यिक प्रस्तुति"}`,
    previousText ? `\nपिछला संदेश (इससे बिल्कुल अलग शुरुआत, अलग शब्द और अलग संरचना रखें):\n"""\n${String(previousText).slice(0, 600)}\n"""` : "",
    "",
    "कड़े नियम:",
    "1. भाषा शुद्ध, सहज, आधुनिक और गरिमामय हिंदी हो। सस्ता मार्केटिंग लहजा (जैसे 'जल्दी करें ऑफर खत्म', 'धमाका') बिल्कुल न हो।",
    "2. लंबाई 75 से 125 शब्दों के बीच रखें ताकि मोबाइल WhatsApp पर एक नज़र में सुंदर लगे।",
    "3. WhatsApp फ़ॉर्मेटिंग का सलीके से उपयोग करें: शीर्षक को *बोल्ड* में रखें और 2–3 छोटे अनुच्छेद या बुलेट बिंदु रखें। इमोजी बहुत सीमित (अधिकतम 3–4) और सौम्य रखें।",
    `4. अंत में लिंक इस तरह दें:\n${ctaLabel}\n${bookUrl}`,
    "5. सबसे अंत में हस्ताक्षर लाइन रखें: — मानस मनुज | सनातन दर्शन एवं वैदिक विज्ञान",
    "6. केवल तैयार WhatsApp संदेश ही आउटपुट दें—कोई शुरुआती या अंतिम टिप्पणी न लिखें।"
  ].filter(Boolean).join("\n");

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.92,
        topP: 0.95,
        maxOutputTokens: 650
      }
    })
  });

  if (!res.ok) {
    if (res.status === 429) {
      throw new Error("Gemini API की तात्कालिक सीमा पूरी हुई है—कुछ क्षण बाद प्रयास करें या '🔄 अगला टेम्पलेट' उपयोग करें।");
    }
    const errTxt = await res.text();
    throw new Error(`Gemini AI से संदेश नहीं बन सका (${res.status}): ${errTxt.slice(0, 140)}`);
  }

  const data = await res.json();
  const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && Array.isArray(data.candidates[0].content.parts)
    ? data.candidates[0].content.parts
    : [];

  let text = parts
    .map((p) => (p && typeof p.text === "string" ? p.text : ""))
    .join("")
    .trim()
    .replace(/^```[a-z]*\n?/i, "")
    .replace(/\n?```$/i, "")
    .trim();

  if (!text) {
    throw new Error("AI से खाली उत्तर मिला। कृपया दोबारा टैप करें या '🔄 अगला टेम्पलेट' उपयोग करें।");
  }

  if (!text.includes(bookUrl)) {
    text = `${text}\n\n${ctaLabel}\n${bookUrl}`;
  }

  return text;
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
    const action = String(body.action || "status").trim();
    const aiEnabled = Boolean(String(env.GEMINI_API_KEY || "").trim());

    if (action === "status") {
      const logRes = await readWhatsAppLog(repo, branch, ghToken);
      return jsonResponse({
        ok: true,
        aiEnabled,
        postedIds: logRes.log.postedIds,
        bookStats: logRes.log.bookStats,
        history: logRes.log.history
      });
    }

    if (action === "generate_book_post") {
      const text = await generateBookPostWithGemini(
        env,
        body.book || {},
        String(body.angleHint || "").trim(),
        String(body.previousText || "").trim()
      );
      return jsonResponse({ ok: true, text });
    }

    if (action === "mark_book_posted") {
      const bookId = String(body.bookId || "").trim();
      const title = String(body.title || bookId).trim();
      const url = String(body.url || "").trim();
      const angleIndex = Number.isFinite(Number(body.angleIndex)) ? Number(body.angleIndex) : 0;
      const mode = String(body.mode || "template").trim();

      if (!bookId) {
        return jsonResponse({ ok: false, error: "पुस्तक की पहचान नहीं मिली।" }, 400);
      }

      const logRes = await readWhatsAppLog(repo, branch, ghToken);
      const nowIso = new Date().toISOString();
      const bookStats = { ...(logRes.log.bookStats || {}) };
      const prev = bookStats[bookId] || { count: 0, lastDate: "", lastAngleIndex: -1 };

      bookStats[bookId] = {
        count: Number(prev.count || 0) + 1,
        lastDate: nowIso,
        lastAngleIndex: angleIndex
      };

      const histEntry = {
        date: nowIso,
        id: `book:${bookId}`,
        type: "book",
        title: `${title}${mode === "ai" ? " (AI पोस्ट)" : ""}`,
        url
      };

      const updatedLog = await writeWhatsAppLog(
        repo,
        branch,
        ghToken,
        {
          postedIds: logRes.log.postedIds,
          bookStats,
          history: [histEntry, ...logRes.log.history]
        },
        logRes.sha,
        `Log book promotion shared to WhatsApp Channel (${bookId})`
      );

      return jsonResponse({
        ok: true,
        postedIds: updatedLog.postedIds,
        bookStats: updatedLog.bookStats,
        history: updatedLog.history
      });
    }

    if (action === "mark_posted") {
      const rawItems = Array.isArray(body.items) ? body.items : [];
      const cleanItems = rawItems
        .map((it) => ({
          id: String((it && it.id) || "").trim(),
          type: String((it && it.type) || "article").trim(),
          title: String((it && it.title) || "").trim(),
          url: String((it && it.url) || "").trim()
        }))
        .filter((it) => Boolean(it.id));

      if (!cleanItems.length) {
        return jsonResponse({ ok: false, error: "लॉग करने के लिए कोई मान्य पोस्ट नहीं मिली।" }, 400);
      }

      const logRes = await readWhatsAppLog(repo, branch, ghToken);
      const idSet = new Set(logRes.log.postedIds);
      const nowIso = new Date().toISOString();
      const newHistEntries = [];

      for (const it of cleanItems) {
        idSet.add(it.id);
        newHistEntries.push({
          date: nowIso,
          id: it.id,
          type: it.type,
          title: it.title || it.id,
          url: it.url
        });
      }

      const updatedLog = await writeWhatsAppLog(
        repo,
        branch,
        ghToken,
        {
          postedIds: Array.from(idSet),
          bookStats: logRes.log.bookStats,
          history: [...newHistEntries, ...logRes.log.history]
        },
        logRes.sha,
        `Log ${cleanItems.length} post(s) shared to WhatsApp Channel`
      );

      return jsonResponse({
        ok: true,
        postedIds: updatedLog.postedIds,
        bookStats: updatedLog.bookStats,
        history: updatedLog.history
      });
    }

    if (action === "unmark_posted") {
      const ids = Array.isArray(body.ids)
        ? body.ids.map((x) => String(x || "").trim()).filter(Boolean)
        : [];
      if (!ids.length) {
        return jsonResponse({ ok: false, error: "कम से कम 1 पोस्ट चुनें।" }, 400);
      }

      const logRes = await readWhatsAppLog(repo, branch, ghToken);
      const idSet = new Set(logRes.log.postedIds);
      ids.forEach((id) => idSet.delete(id));

      const updatedLog = await writeWhatsAppLog(
        repo,
        branch,
        ghToken,
        {
          postedIds: Array.from(idSet),
          bookStats: logRes.log.bookStats,
          history: logRes.log.history
        },
        logRes.sha,
        `Restore ${ids.length} post(s) in WhatsApp poster queue`
      );

      return jsonResponse({
        ok: true,
        postedIds: updatedLog.postedIds,
        bookStats: updatedLog.bookStats,
        history: updatedLog.history
      });
    }

    return jsonResponse({ ok: false, error: "अमान्य अनुरोध।" }, 400);
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err && err.message ? err.message : "सर्वर त्रुटि।" },
      500
    );
  }
}
