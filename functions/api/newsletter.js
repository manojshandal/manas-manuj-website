const SITE_URL = "https://manasmanuj.in";
const LOG_FILE_PATH = "data/newsletter-log.json";

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store"
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: JSON_HEADERS });
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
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

function toAbsoluteUrl(rawUrl, fallbackPath = "/") {
  const s = String(rawUrl || "").trim();
  if (!s) return `${SITE_URL}${fallbackPath}`;
  if (/^https?:\/\//i.test(s)) return s;
  return `${SITE_URL}/${s.replace(/^(\.\.\/|\.\/|\/)+/, "")}`;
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
    "User-Agent": "ManasManuj-Newsletter-Admin"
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

async function readSentLog(repo, branch, token) {
  const url = `https://api.github.com/repos/${repo}/contents/${LOG_FILE_PATH}?ref=${encodeURIComponent(branch)}`;
  const res = await fetch(url, { method: "GET", headers: ghHeaders(token) });

  if (res.status === 404) {
    return { exists: false, sha: null, log: { sentIds: [], history: [] } };
  }
  if (!res.ok) {
    throw new Error(`GitHub से sent-log पढ़ने में त्रुटि (${res.status})`);
  }

  const data = await res.json();
  let parsed = { sentIds: [], history: [] };
  try {
    const decoded = base64ToUtf8(data.content || "");
    const obj = JSON.parse(decoded);
    parsed = {
      sentIds: Array.isArray(obj.sentIds) ? obj.sentIds : [],
      history: Array.isArray(obj.history) ? obj.history : []
    };
  } catch (e) {}

  return { exists: true, sha: data.sha || null, log: parsed };
}

async function writeSentLog(repo, branch, token, logObj, sha, commitMessage) {
  const url = `https://api.github.com/repos/${repo}/contents/${LOG_FILE_PATH}`;
  const cleanLog = {
    updatedAt: new Date().toISOString(),
    sentIds: Array.from(new Set(Array.isArray(logObj.sentIds) ? logObj.sentIds : [])),
    history: Array.isArray(logObj.history) ? logObj.history.slice(0, 60) : []
  };

  const body = {
    message: commitMessage,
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
    throw new Error(`Sent-log सेव करने में त्रुटि (${res.status}): ${errTxt.slice(0, 160)}`);
  }

  return cleanLog;
}

async function getBrevoListInfo(apiKey, listId) {
  const res = await fetch(`https://api.brevo.com/v3/contacts/lists/${listId}`, {
    method: "GET",
    headers: { accept: "application/json", "api-key": apiKey }
  });

  if (!res.ok) {
    return { name: "Manas Manuj Readers", subscribers: 0, totalBlacklisted: 0, ok: false };
  }

  const data = await res.json();
  const total = Number(data.uniqueSubscribers ?? data.totalSubscribers ?? 0);
  const blacklisted = Number(data.totalBlacklisted || 0);
  return {
    ok: true,
    name: data.name || "Manas Manuj Readers",
    subscribers: Math.max(0, total - blacklisted),
    totalBlacklisted: blacklisted
  };
}

function buildNewsletterHtml({ subject, intro, items, isTest = false }) {
  const safeIntro = String(intro || "").trim();
  const introBlock = safeIntro
    ? `<tr>
        <td style="padding:20px 26px 8px 26px; font-family:'Noto Sans Devanagari', Arial, sans-serif; font-size:15px; line-height:1.75; color:#2E1D15;">
          <div style="background:#FFF8EA; border-left:4px solid #C85A17; border-radius:8px; padding:14px 16px;">
            ${escapeHtml(safeIntro).replace(/\n/g, "<br />")}
          </div>
        </td>
      </tr>`
    : "";

  const typeLabels = {
    article: { badge: "साहित्यिक लेख", cta: "पूरा लेख पढ़ें →" },
    video: { badge: "वीडियो व्याख्यान", cta: "वीडियो देखें →" },
    podcast: { badge: "पॉडकास्ट संवाद", cta: "पॉडकास्ट सुनें →" }
  };

  const cardsHtml = items
    .map((item) => {
      const meta = typeLabels[item.type] || typeLabels.article;
      const badge = item.category ? `${meta.badge} • ${item.category}` : meta.badge;
      const url = toAbsoluteUrl(item.url, "/");
      const imgUrl = item.image ? toAbsoluteUrl(item.image, "") : "";
      const excerpt = String(item.excerpt || "").trim();

      const imgHtml = imgUrl
        ? `<a href="${escapeHtml(url)}" target="_blank" style="display:block; text-decoration:none; margin-bottom:14px;">
             <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(item.title)}" width="548" style="display:block; width:100%; max-width:548px; height:auto; border-radius:10px; border:1px solid #E7DEC9;" />
           </a>`
        : "";

      return `<tr>
        <td style="padding:12px 26px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#FFFFFF; border:1px solid #E5D9BE; border-radius:12px;">
            <tr>
              <td style="padding:18px 20px; font-family:'Noto Sans Devanagari', Arial, sans-serif;">
                ${imgHtml}
                <div style="display:inline-block; background:#FBF1DC; color:#5E1419; border:1px solid #DFB969; border-radius:999px; padding:3px 11px; font-size:12px; font-weight:700; margin-bottom:10px;">
                  ${escapeHtml(badge)}
                </div>
                <h2 style="margin:0 0 8px 0; font-size:20px; line-height:1.42; color:#4A0E12; font-weight:700;">
                  <a href="${escapeHtml(url)}" target="_blank" style="color:#4A0E12; text-decoration:none;">${escapeHtml(item.title)}</a>
                </h2>
                ${excerpt ? `<p style="margin:0 0 16px 0; font-size:15px; line-height:1.72; color:#4E3C32;">${escapeHtml(excerpt)}</p>` : ""}
                <a href="${escapeHtml(url)}" target="_blank" style="display:inline-block; background:#7A1A20; color:#FFFFFF; text-decoration:none; font-size:14px; font-weight:700; padding:10px 18px; border-radius:8px;">
                  ${escapeHtml(meta.cta)}
                </a>
              </td>
            </tr>
          </table>
        </td>
      </tr>`;
    })
    .join("");

  const unsubHref = isTest ? `${SITE_URL}/` : "{{ unsubscribe }}";

  return `<!DOCTYPE html>
<html lang="hi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0; padding:0; background-color:#F5EFE2;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F5EFE2; padding:22px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%; max-width:600px; background-color:#FCF9F2; border:1px solid #DEC99B; border-radius:16px; overflow:hidden;">
          <tr>
            <td style="background:#5E1419; border-bottom:3px solid #C89B3C; padding:22px 24px; text-align:center; font-family:'Noto Sans Devanagari', Arial, sans-serif;">
              <a href="${SITE_URL}/" target="_blank" style="text-decoration:none;">
                <img src="${SITE_URL}/images/logo.png" alt="मानस मनुज" width="52" height="52" style="display:block; margin:0 auto 10px auto; border-radius:10px; border:2px solid #C89B3C;" />
                <div style="font-size:22px; font-weight:700; color:#FFFFFF; letter-spacing:0.4px;">मानस मनुज</div>
                <div style="font-size:12.5px; color:#F6E6BC; margin-top:4px;">सनातन दर्शन • पौराणिक साहित्य एवं वैदिक विज्ञान</div>
              </a>
            </td>
          </tr>
          ${introBlock}
          <tr><td style="height:8px; font-size:0; line-height:0;">&nbsp;</td></tr>
          ${cardsHtml}
          <tr>
            <td style="padding:18px 26px 10px 26px; text-align:center; font-family:'Noto Sans Devanagari', Arial, sans-serif;">
              <a href="${SITE_URL}/" target="_blank" style="display:inline-block; color:#5E1419; font-size:14px; font-weight:700; text-decoration:none; border:1.5px solid #C89B3C; background:#FFF8EA; padding:9px 18px; border-radius:8px;">
                वेबसाइट पर सभी रचनाएँ देखें (manasmanuj.in) →
              </a>
            </td>
          </tr>
          <tr>
            <td style="background:#430C10; border-top:2px solid #C89B3C; padding:20px 22px; text-align:center; font-family:'Noto Sans Devanagari', Arial, sans-serif; color:#EBDCC2; font-size:12.5px; line-height:1.7;">
              <div style="margin-bottom:8px;">
                <a href="https://www.youtube.com/@ManasManuj" target="_blank" style="color:#F6E6BC; text-decoration:none; margin:0 8px;">YouTube</a> •
                <a href="https://www.facebook.com/manasmanuj" target="_blank" style="color:#F6E6BC; text-decoration:none; margin:0 8px;">Facebook</a> •
                <a href="https://www.instagram.com/manasmanuj/" target="_blank" style="color:#F6E6BC; text-decoration:none; margin:0 8px;">Instagram</a> •
                <a href="https://www.threads.com/@manasmanuj" target="_blank" style="color:#F6E6BC; text-decoration:none; margin:0 8px;">Threads</a>
              </div>
              <div>आप यह ईमेल इसलिए प्राप्त कर रहे हैं क्योंकि आपने <strong>manasmanuj.in</strong> को सब्सक्राइब किया है।</div>
              <div style="margin-top:8px;">
                <a href="${unsubHref}" style="color:#D8B465; text-decoration:underline;">ईमेल सदस्यता समाप्त करें (Unsubscribe)</a>
              </div>
              <div style="margin-top:8px; color:#C9B79C;">© ${new Date().getFullYear()} मानस मनुज • सर्वाधिकार सुरक्षित</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const apiKey = String(env.BREVO_API_KEY || "").trim();
    const listId = Number(env.BREVO_LIST_ID || 3);
    const senderEmail = String(env.BREVO_SENDER_EMAIL || "admin@manasmanuj.in").trim();
    const senderName = String(env.BREVO_SENDER_NAME || "मानस मनुज").trim();

    if (!apiKey) {
      return jsonResponse({ ok: false, error: "Cloudflare में BREVO_API_KEY कॉन्फ़िगर नहीं है।" }, 500);
    }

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
      const [logRes, listInfo] = await Promise.all([
        readSentLog(repo, branch, ghToken),
        getBrevoListInfo(apiKey, listId)
      ]);
      return jsonResponse({
        ok: true,
        repo,
        branch,
        senderEmail,
        senderName,
        listId,
        listName: listInfo.name,
        subscribers: listInfo.subscribers,
        sentIds: logRes.log.sentIds,
        history: logRes.log.history
      });
    }

    if (action === "preview") {
      const items = Array.isArray(body.items) ? body.items : [];
      const subject = String(body.subject || "मानस मनुज — नवीनतम साहित्यिक रचनाएँ").trim();
      const intro = String(body.intro || "").trim();
      const html = buildNewsletterHtml({ subject, intro, items, isTest: true });
      return jsonResponse({ ok: true, html });
    }

    if (action === "test") {
      const items = Array.isArray(body.items) ? body.items : [];
      if (!items.length) {
        return jsonResponse({ ok: false, error: "टेस्ट ईमेल के लिए कम से कम 1 पोस्ट चुनें।" }, 400);
      }
      const subject = String(body.subject || "मानस मनुज — नवीनतम साहित्यिक रचनाएँ").trim();
      const intro = String(body.intro || "").trim();
      const testEmail = String(body.testEmail || senderEmail).trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(testEmail)) {
        return jsonResponse({ ok: false, error: "कृपया सही टेस्ट ईमेल पता लिखें।" }, 400);
      }

      const html = buildNewsletterHtml({ subject, intro, items, isTest: true });
      const testRes = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "api-key": apiKey
        },
        body: JSON.stringify({
          sender: { name: senderName, email: senderEmail },
          to: [{ email: testEmail }],
          subject: `[TEST] ${subject}`,
          htmlContent: html
        })
      });

      if (!testRes.ok) {
        const errText = await testRes.text();
        return jsonResponse({ ok: false, error: `टेस्ट ईमेल विफल: ${errText.slice(0, 220)}` }, 502);
      }

      return jsonResponse({ ok: true, testEmail });
    }

    if (action === "mark_sent" || action === "unmark_sent") {
      const ids = Array.isArray(body.ids) ? body.ids.map((x) => String(x || "").trim()).filter(Boolean) : [];
      if (!ids.length) {
        return jsonResponse({ ok: false, error: "कम से कम 1 पोस्ट चुनें।" }, 400);
      }

      const logRes = await readSentLog(repo, branch, ghToken);
      const set = new Set(logRes.log.sentIds);
      if (action === "mark_sent") {
        ids.forEach((id) => set.add(id));
      } else {
        ids.forEach((id) => set.delete(id));
      }

      const updatedLog = await writeSentLog(
        repo,
        branch,
        ghToken,
        { sentIds: Array.from(set), history: logRes.log.history },
        logRes.sha,
        action === "mark_sent"
          ? `Mark ${ids.length} posts as already sent in newsletter log`
          : `Unmark ${ids.length} posts in newsletter log`
      );

      return jsonResponse({ ok: true, sentIds: updatedLog.sentIds, history: updatedLog.history });
    }

    if (action === "send") {
      const rawItems = Array.isArray(body.items) ? body.items : [];
      const subject = String(body.subject || "").trim();
      const intro = String(body.intro || "").trim();

      if (!subject) {
        return jsonResponse({ ok: false, error: "कृपया ईमेल का विषय (Subject) लिखें।" }, 400);
      }
      if (!rawItems.length) {
        return jsonResponse({ ok: false, error: "भेजने के लिए कम से कम 1 नई पोस्ट चुनें।" }, 400);
      }

      const [logRes, listInfo] = await Promise.all([
        readSentLog(repo, branch, ghToken),
        getBrevoListInfo(apiKey, listId)
      ]);

      if (listInfo.ok && listInfo.subscribers <= 0) {
        return jsonResponse(
          { ok: false, error: "Brevo लिस्ट (#3) में अभी कोई सक्रिय सब्सक्राइबर नहीं है।" },
          400
        );
      }

      /* सर्वर-साइड डबल चेक: पहले भेजी जा चुकी कोई भी पोस्ट दोबारा न जाए */
      const alreadySentSet = new Set(logRes.log.sentIds);
      const freshItems = rawItems.filter((it) => it && it.id && !alreadySentSet.has(String(it.id)));

      if (!freshItems.length) {
        return jsonResponse(
          { ok: false, error: "चुनी गई सभी पोस्ट पहले ही भेजी जा चुकी हैं। कोई नई पोस्ट उपलब्ध नहीं है।" },
          400
        );
      }

      const html = buildNewsletterHtml({ subject, intro, items: freshItems, isTest: false });
      const istDate = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
      const campaignName = `Manas Manuj - ${istDate} (${freshItems.length} items)`;

      const createRes = await fetch("https://api.brevo.com/v3/emailCampaigns", {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "api-key": apiKey
        },
        body: JSON.stringify({
          name: campaignName,
          subject,
          sender: { name: senderName, email: senderEmail },
          type: "classic",
          htmlContent: html,
          recipients: { listIds: [listId] }
        })
      });

      const createText = await createRes.text();
      let createData = {};
      try {
        createData = JSON.parse(createText);
      } catch (e) {}

      if (!createRes.ok || !createData.id) {
        return jsonResponse(
          { ok: false, error: `Brevo कैंपेन बनाने में त्रुटि: ${createData.message || createText.slice(0, 220)}` },
          502
        );
      }

      const campaignId = createData.id;

      const sendRes = await fetch(`https://api.brevo.com/v3/emailCampaigns/${campaignId}/sendNow`, {
        method: "POST",
        headers: {
          accept: "application/json",
          "api-key": apiKey
        }
      });

      if (!sendRes.ok && sendRes.status !== 204) {
        const sendErr = await sendRes.text();
        return jsonResponse(
          { ok: false, error: `Brevo ईमेल भेजने में त्रुटि: ${sendErr.slice(0, 220)}` },
          502
        );
      }

      /* भेजी गई सभी पोस्ट स्थायी रूप से newsletter-log.json में दर्ज करें */
      freshItems.forEach((it) => alreadySentSet.add(String(it.id)));
      const newHistoryEntry = {
        date: new Date().toISOString(),
        subject,
        campaignId,
        subscribers: listInfo.subscribers,
        itemCount: freshItems.length,
        items: freshItems.map((it) => ({
          id: String(it.id),
          type: it.type || "article",
          title: it.title || ""
        }))
      };

      let logSaved = true;
      let logWarning = "";
      let updatedLog = {
        sentIds: Array.from(alreadySentSet),
        history: [newHistoryEntry, ...logRes.log.history]
      };

      try {
        updatedLog = await writeSentLog(
          repo,
          branch,
          ghToken,
          updatedLog,
          logRes.sha,
          `Update newsletter sent log (${freshItems.length} items sent via Brevo #${campaignId})`
        );
      } catch (logErr) {
        logSaved = false;
        logWarning = logErr.message || "Sent-log अपडेट नहीं हो सका।";
      }

      return jsonResponse({
        ok: true,
        campaignId,
        sentCount: freshItems.length,
        subscribers: listInfo.subscribers,
        logSaved,
        logWarning,
        sentIds: updatedLog.sentIds,
        history: updatedLog.history
      });
    }

    return jsonResponse({ ok: false, error: "अमान्य अनुरोध।" }, 400);
  } catch (err) {
    return jsonResponse({ ok: false, error: err && err.message ? err.message : "सर्वर त्रुटि।" }, 500);
  }
}
