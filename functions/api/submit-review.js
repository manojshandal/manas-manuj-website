function decodeBase64Utf8(base64) {
  const clean = String(base64 || "").replace(/\s/g, "");
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder("utf-8").decode(bytes);
}

function encodeUtf8Base64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function onRequest(context) {
  const { request, env } = context;

  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS"
  };

  if (request.method === "OPTIONS") {
    return new Response("", { status: 200, headers });
  }

  if (request.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "केवल POST अनुरोध स्वीकार्य है।" }),
      { status: 405, headers }
    );
  }

  try {
    const token = env.GITHUB_TOKEN;
    const repo = env.GITHUB_REPO || "manojshandal/manas-manuj-website";
    const branch = env.GITHUB_BRANCH || "main";

    if (!token) {
      return new Response(
        JSON.stringify({
          error: "सर्वर सेटअप अधूरा है (GITHUB_TOKEN सेट नहीं है)।"
        }),
        { status: 500, headers }
      );
    }

    let payload = {};
    try {
      payload = await request.json();
    } catch (_) {
      payload = {};
    }

    // स्पैम बॉट से बचाव (Honeypot)
    if (payload.website && String(payload.website).trim() !== "") {
      return new Response(
        JSON.stringify({ ok: true, message: "समीक्षा प्राप्त हुई।" }),
        { status: 200, headers }
      );
    }

    const name = String(payload.name || "").trim().slice(0, 80);
    const city = String(payload.city || "").trim().slice(0, 60);
    const allowedBooks = [
      "शिवशक्ति त्रिदेव गाथा",
      "सनातन गौरव गाथा",
      "वेबसाइट एवं साहित्य"
    ];
    const book = allowedBooks.includes(payload.book)
      ? payload.book
      : "शिवशक्ति त्रिदेव गाथा";
    const ratingNum = Math.min(5, Math.max(1, parseInt(payload.rating, 10) || 5));
    const message = String(payload.message || "").trim().slice(0, 1500);

    if (!name || message.length < 5) {
      return new Response(
        JSON.stringify({
          error: "कृपया अपना नाम और कम से कम 5 अक्षरों की समीक्षा लिखें।"
        }),
        { status: 400, headers }
      );
    }

    const ghHeaders = {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": "manasmanuj-review-bot"
    };

    // 1. यदि पाठक ने फ़ोटो भेजी है, तो images/uploads/ में सेव करें
    let savedPhotoPath = "";
    if (payload.photoBase64 && typeof payload.photoBase64 === "string") {
      const match = payload.photoBase64.match(
        /^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/i
      );
      if (match) {
        const ext = match[1].toLowerCase() === "jpeg" ? "jpg" : match[1].toLowerCase();
        const rawBase64 = match[2];

        // अधिकतम ~1.5 MB सीमा
        if (rawBase64.length > 2100000) {
          return new Response(
            JSON.stringify({
              error: "फ़ोटो का आकार बहुत बड़ा है। कृपया छोटी फ़ोटो चुनें।"
            }),
            { status: 400, headers }
          );
        }

        const safeSlug = `review-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
        const photoRepoPath = `images/uploads/${safeSlug}`;

        const photoUploadRes = await fetch(
          `https://api.github.com/repos/${repo}/contents/${photoRepoPath}`,
          {
            method: "PUT",
            headers: ghHeaders,
            body: JSON.stringify({
              message: `Add pending reader review photo [skip ci]`,
              content: rawBase64,
              branch
            })
          }
        );

        if (photoUploadRes.ok) {
          savedPhotoPath = `/images/uploads/${safeSlug}`;
        }
      }
    }

    // 2. मौजूदा data/reviews.json फ़ाइल पढ़ें
    const reviewsApiUrl = `https://api.github.com/repos/${repo}/contents/data/reviews.json`;
    let existingItems = [];
    let currentSha = undefined;

    const getRes = await fetch(`${reviewsApiUrl}?ref=${encodeURIComponent(branch)}`, {
      headers: ghHeaders
    });

    if (getRes.ok) {
      const fileData = await getRes.json();
      currentSha = fileData.sha;
      const decoded = decodeBase64Utf8(fileData.content);
      const parsed = JSON.parse(decoded || "{}");
      if (Array.isArray(parsed.items)) {
        existingItems = parsed.items;
      }
    }

    // हिंदी दिनांक तैयार करें (IST)
    const monthsHi = [
      "जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून",
      "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"
    ];
    const now = new Date();
    const istOffset = 5.5 * 60 * 60 * 1000;
    const istDate = new Date(now.getTime() + istOffset);
    const dateStr = `${istDate.getUTCDate()} ${monthsHi[istDate.getUTCMonth()]} ${istDate.getUTCFullYear()}`;

    // नया रिव्यू सबसे ऊपर जोड़ें (approved: false ताकि बिना अनुमति लाइव न हो)
    const newReview = {
      approved: false,
      featured: false,
      name,
      city,
      book,
      rating: String(ratingNum),
      message,
      photo: savedPhotoPath,
      date: dateStr
    };

    const updatedJson =
      JSON.stringify({ items: [newReview, ...existingItems] }, null, 2) + "\n";

    // 3. अपडेटेड reviews.json को GitHub में सेव करें (ताकि नई फ़ोटो एडमिन प्रीव्यू में दिखे)
    const putBody = {
      message: `New pending reader review from ${name}`,
      content: encodeUtf8Base64(updatedJson),
      branch
    };
    if (currentSha) putBody.sha = currentSha;

    const putRes = await fetch(reviewsApiUrl, {
      method: "PUT",
      headers: ghHeaders,
      body: JSON.stringify(putBody)
    });

    if (!putRes.ok) {
      const errText = await putRes.text();
      return new Response(
        JSON.stringify({
          error: "समीक्षा सहेजने में तकनीकी समस्या आई। कृपया थोड़ी देर बाद प्रयास करें।",
          details: errText.slice(0, 200)
        }),
        { status: 500, headers }
      );
    }

    return new Response(
      JSON.stringify({
        ok: true,
        message:
          "धन्यवाद! आपकी समीक्षा सफलतापूर्वक प्राप्त हो गई है। लेखक की स्वीकृति के बाद यह वेबसाइट पर प्रकाशित हो जाएगी।"
      }),
      { status: 200, headers }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: "कुछ तकनीकी त्रुटि हुई। कृपया पुनः प्रयास करें।"
      }),
      { status: 500, headers }
    );
  }
}
