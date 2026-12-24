/* =========================================================
   मानस मनुज — Razorpay सुरक्षित ऑर्डर निर्माण API
   Endpoint: POST /api/create-order
   ========================================================= */

const BOOK_CATALOG = {
  "shivshakti-tridev-gatha": {
    title: "शिवशक्ति त्रिदेव गाथा (ऑटोग्राफ हार्डकवर • निःशुल्क डिलीवरी)",
    titleEn: "ShivShakti Tridev Gatha (Autographed Hardcover • Free Delivery)",
    unitPriceInr: 800
  }
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function cleanText(val, maxLen = 200) {
  return String(val || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function normalizePhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
}

export async function onRequestOptions() {
  return new Response(null, { status: 204 });
}

export async function onRequestPost(context) {
  try {
    const { request, env } = context;
    const keyId = String(env.RAZORPAY_KEY_ID || "").trim();
    const keySecret = String(env.RAZORPAY_KEY_SECRET || "").trim();

    if (!keyId || !keySecret) {
      return jsonResponse(
        { ok: false, error: "पेमेंट गेटवे कॉन्फ़िगरेशन अधूरा है। कृपया थोड़ी देर बाद प्रयास करें।" },
        500
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return jsonResponse({ ok: false, error: "अमान्य अनुरोध डेटा।" }, 400);
    }

    const bookKey = cleanText(body.bookKey || "shivshakti-tridev-gatha", 80).toLowerCase();
    const book = BOOK_CATALOG[bookKey];
    if (!book) {
      return jsonResponse(
        { ok: false, error: "चुनी गई पुस्तक अभी ऑनलाइन भुगतान के लिए उपलब्ध नहीं है।" },
        400
      );
    }

    const quantity = parseInt(body.quantity, 10);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      return jsonResponse(
        { ok: false, error: "कृपया 1 से 20 के बीच प्रतियों की सही संख्या चुनें।" },
        400
      );
    }

    const name = cleanText(body.name, 100);
    const email = cleanText(body.email, 120).toLowerCase();
    const phone = normalizePhone(body.phone);
    const address = cleanText(body.address, 360);

    if (name.length < 2) {
      return jsonResponse({ ok: false, error: "कृपया अपना पूरा नाम लिखें।" }, 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return jsonResponse({ ok: false, error: "कृपया सही ईमेल पता लिखें (रसीद व ट्रैकिंग के लिए अनिवार्य)।" }, 400);
    }
    if (!/^[6-9]\d{9}$/.test(phone)) {
      return jsonResponse({ ok: false, error: "कृपया 10 अंकों का सही भारतीय मोबाइल नंबर लिखें।" }, 400);
    }
    if (address.length < 10) {
      return jsonResponse({ ok: false, error: "कृपया पिनकोड सहित पूरा डाक पता लिखें।" }, 400);
    }

    /* सर्वर-साइड मूल्य गणना — ब्राउज़र से कीमत बदली नहीं जा सकती */
    const totalInr = book.unitPriceInr * quantity;
    const amountPaise = totalInr * 100;
    const receiptId = `MM-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const authToken = btoa(`${keyId}:${keySecret}`);
    const rzRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${authToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt: receiptId,
        notes: {
          book_key: bookKey,
          book_title: book.title.slice(0, 240),
          quantity: String(quantity),
          unit_price_inr: String(book.unitPriceInr),
          buyer_name: name,
          buyer_email: email,
          buyer_phone: phone,
          buyer_address_1: address.slice(0, 240),
          buyer_address_2: address.slice(240, 360)
        }
      })
    });

    const rzData = await rzRes.json().catch(() => ({}));
    if (!rzRes.ok || !rzData.id) {
      const errMsg =
        (rzData && rzData.error && rzData.error.description) ||
        "Razorpay ऑर्डर बनाने में समस्या आई। कृपया पुनः प्रयास करें।";
      return jsonResponse({ ok: false, error: errMsg }, 502);
    }

    return jsonResponse({
      ok: true,
      keyId,
      orderId: rzData.id,
      receipt: receiptId,
      amount: rzData.amount,
      currency: rzData.currency || "INR",
      quantity,
      unitPriceInr: book.unitPriceInr,
      totalInr,
      bookTitle: book.title,
      bookTitleEn: book.titleEn,
      isTestMode: keyId.startsWith("rzp_test_")
    });
  } catch (err) {
    return jsonResponse(
      { ok: false, error: "सर्वर त्रुटि हुई। कृपया कुछ क्षण बाद पुनः प्रयास करें।" },
      500
    );
  }
}
