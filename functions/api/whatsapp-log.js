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
    return { exists: false, sha: null, log: { postedIds: [], history: [] } };
  }
  if (!res.ok) {
    throw new Error(`GitHub से whatsapp-log पढ़ने में त्रुटि (${res.status})`);
  }

  const data = await res.json();
  let parsed = { postedIds: [], history: [] };
  try {
    const decoded = base64ToUtf8(data.content || "");
    const obj = JSON.parse(decoded);
    parsed = {
      postedIds: Array.isArray(obj.postedIds) ? obj.postedIds : [],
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
    history: Array.isArray(logObj.history) ? logObj.history.slice(0, 120) : []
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

    if (action === "status") {
      const logRes = await readWhatsAppLog(repo, branch, ghToken);
      return jsonResponse({
        ok: true,
        postedIds: logRes.log.postedIds,
        history: logRes.log.history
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
          history: [...newHistEntries, ...logRes.log.history]
        },
        logRes.sha,
        `Log ${cleanItems.length} post(s) shared to WhatsApp Channel`
      );

      return jsonResponse({
        ok: true,
        postedIds: updatedLog.postedIds,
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
          history: logRes.log.history
        },
        logRes.sha,
        `Restore ${ids.length} post(s) in WhatsApp poster queue`
      );

      return jsonResponse({
        ok: true,
        postedIds: updatedLog.postedIds,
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
