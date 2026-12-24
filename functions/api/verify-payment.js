/* =========================================================
   मानस मनुज — Razorpay भुगतान सत्यापन एवं Brevo रसीद API
   Endpoint: POST /api/verify-payment
   ========================================================= */

const AUTHOR_ORDER_EMAIL = "booking@manasmanuj.in";

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function cleanText(val, maxLen = 360) {
  return String(val || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

async function hmacSha256Hex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuffer = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeEqualStr(a, b) {
  const s1 = String(a || "");
  const s2 = String(b || "");
  if (s1.length !== s2.length) return false;
  let diff = 0;
  for (let i = 0; i < s1.length; i++) {
    diff |= s1.charCodeAt(i) ^ s2.charCodeAt(i);
  }
  return diff === 0;
}

async function sendBrevoEmail({ apiKey, senderEmail, senderName, toEmail, toName, replyToEmail, subject, htmlContent }) {
  if (!apiKey || !toEmail) return false;
  const payload = {
    sender: { name: senderName, email: senderEmail },
    to: [{ email: toEmail, ...(toName ? { name: toName } : {}) }],
    subject,
    htmlContent
  };
  if (replyToEmail) {
    payload.replyTo = { email: replyToEmail, name: "मानस मनुज — पुस्तक ऑर्डर सहायता" };
  }

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "api-key": apiKey
    },
    body: JSON.stringify(payload)
  });
  return res.ok;
}

function formatIstDateTime() {
  try {
    return new Date().toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true
    }) + " IST";
  } catch (e) {
    return new Date().toISOString();
  }
}

function buildAuthorDispatchHtml(info) {
  const modeBanner = info.isTestMode
    ? `<div style="background:#FEF3C7; color:#92400E; border:1px solid #F59E0B; padding:10px 14px; border-radius:8px; font-weight:700; margin-bottom:16px;">⚠️ TEST MODE ORDER — यह केवल परीक्षण भुगतान है, पुस्तक डिस्पैच न करें।</div>`
    : `<div style="background:#ECFDF5; color:#065F46; border:1px solid #10B981; padding:10px 14px; border-radius:8px; font-weight:700; margin-bottom:16px;">✅ LIVE PAID ORDER — भुगतान सत्यापित हो गया है (डिस्पैच के लिए तैयार)।</div>`;

  return `
  <div style="font-family:'Noto Sans Devanagari', Arial, sans-serif; max-width:640px; margin:0 auto; background:#FFFDF9; border:1px solid #E5D4B3; border-radius:12px; overflow:hidden; color:#2E1D15;">
    <div style="background:#5E1419; color:#FFF9EE; padding:18px 22px; border-bottom:3px solid #C89B3C;">
      <h2 style="margin:0; font-size:20px;">नया सत्यापित पुस्तक ऑर्डर — मानस मनुज</h2>
      <p style="margin:4px 0 0; font-size:13px; color:#F6DF9C;">manasmanuj.in • Razorpay Direct Sale</p>
    </div>
    <div style="padding:20px 22px; line-height:1.65; font-size:14.5px;">
      ${modeBanner}
      <table style="width:100%; border-collapse:collapse; font-size:14px;">
        <tr><td style="padding:8px; border-bottom:1px solid #EFE3CE; font-weight:700; width:38%;">पुस्तक (Book)</td><td style="padding:8px; border-bottom:1px solid #EFE3CE;">${escapeHtml(info.bookTitle)}</td></tr>
        <tr><td style="padding:8px; border-bottom:1px solid #EFE3CE; font-weight:700;">प्रतियाँ (Quantity)</td><td style="padding:8px; border-bottom:1px solid #EFE3CE;">${escapeHtml(String(info.quantity))} प्रति</td></tr>
        <tr><td style="padding:8px; border-bottom:1px solid #EFE3CE; font-weight:700;">प्राप्त राशि (Amount Paid)</td><td style="padding:8px; border-bottom:1px solid #EFE3CE; font-weight:700; color:#5E1419;">₹${escapeHtml(String(info.totalInr))} (Free Delivery)</td></tr>
        <tr><td style="padding:8px; border-bottom:1px solid #EFE3CE; font-weight:700;">पाठक का नाम (Name)</td><td style="padding:8px; border-bottom:1px solid #EFE3CE;">${escapeHtml(info.name)}</td></tr>
        <tr><td style="padding:8px; border-bottom:1px solid #EFE3CE; font-weight:700;">ईमेल (Email)</td><td style="padding:8px; border-bottom:1px solid #EFE3CE;">${escapeHtml(info.email)}</td></tr>
        <tr><td style="padding:8px; border-bottom:1px solid #EFE3CE; font-weight:700;">मोबाइल (Phone)</td><td style="padding:8px; border-bottom:1px solid #EFE3CE;">${escapeHtml(info.phone)}</td></tr>
        <tr><td style="padding:8px; border-bottom:1px solid #EFE3CE; font-weight:700;">पूरा डाक पता (Address)</td><td style="padding:8px; border-bottom:1px solid #EFE3CE;">${escapeHtml(info.address)}</td></tr>
        <tr><td style="padding:8px; border-bottom:1px solid #EFE3CE; font-weight:700;">Razorpay Order ID</td><td style="padding:8px; border-bottom:1px solid #EFE3CE; font-family:monospace;">${escapeHtml(info.orderId)}</td></tr>
        <tr><td style="padding:8px; border-bottom:1px solid #EFE3CE; font-weight:700;">Razorpay Payment ID</td><td style="padding:8px; border-bottom:1px solid #EFE3CE; font-family:monospace;">${escapeHtml(info.paymentId)}</td></tr>
        <tr><td style="padding:8px; font-weight:700;">दिनांक व समय</td><td style="padding:8px;">${escapeHtml(info.dateTime)}</td></tr>
      </table>
    </div>
  </div>`;
}

function buildCustomerReceiptHtml(info) {
  const modeNote = info.isTestMode
    ? `<div style="background:#FEF3C7; color:#92400E; border:1px solid #F59E0B; padding:10px 14px; border-radius:8px; font-weight:700; margin-bottom:16px;">⚠️ यह एक TEST MODE रसीद है (असली राशि नहीं कटी है)।</div>`
    : "";

  return `
  <div style="font-family:'Noto Sans Devanagari', Arial, sans-serif; max-width:640px; margin:0 auto; background:#FFFDF9; border:1px solid #E5D4B3; border-radius:12px; overflow:hidden; color:#2E1D15;">
    <div style="background:#5E1419; color:#FFF9EE; padding:20px 24px; border-bottom:3px solid #C89B3C; text-align:center;">
      <div style="font-size:12px; letter-spacing:1px; color:#F6DF9C;">✦ मानस मनुज • आधिकारिक साहित्यिक मंच ✦</div>
      <h2 style="margin:6px 0 0; font-size:21px;">आपका पुस्तक ऑर्डर कन्फ़र्म हो गया है!</h2>
      <p style="margin:4px 0 0; font-size:13px; color:#F4E9DC;">Order Confirmation &amp; Payment Receipt</p>
    </div>
    <div style="padding:22px 24px; line-height:1.72; font-size:14.5px;">
      ${modeNote}
      <p style="margin-top:0;">प्रिय <strong>${escapeHtml(info.name)}</strong> जी, सादर प्रणाम!</p>
      <p><strong>manasmanuj.in</strong> से सीधे लेखक की हस्ताक्षरित (Autographed) प्रति ऑर्डर करने के लिए हृदय से धन्यवाद। आपका भुगतान सफलतापूर्वक सत्यापित हो गया है।</p>

      <div style="background:#FAF4E8; border:1px solid #E2C894; border-radius:10px; padding:14px 16px; margin:16px 0;">
        <table style="width:100%; border-collapse:collapse; font-size:14px;">
          <tr><td style="padding:6px 0; font-weight:700; width:42%;">पुस्तक (Book)</td><td style="padding:6px 0;">${escapeHtml(info.bookTitle)}</td></tr>
          <tr><td style="padding:6px 0; font-weight:700;">प्रतियाँ (Quantity)</td><td style="padding:6px 0;">${escapeHtml(String(info.quantity))} प्रति</td></tr>
          <tr><td style="padding:6px 0; font-weight:700;">भुगतान राशि (Paid)</td><td style="padding:6px 0; font-weight:700; color:#5E1419;">₹${escapeHtml(String(info.totalInr))} (भारत भर में निःशुल्क डिलीवरी)</td></tr>
          <tr><td style="padding:6px 0; font-weight:700;">Order ID</td><td style="padding:6px 0; font-family:monospace;">${escapeHtml(info.orderId)}</td></tr>
          <tr><td style="padding:6px 0; font-weight:700;">Payment ID</td><td style="padding:6px 0; font-family:monospace;">${escapeHtml(info.paymentId)}</td></tr>
          <tr><td style="padding:6px 0; font-weight:700;">डिलीवरी पता</td><td style="padding:6px 0;">${escapeHtml(info.address)}</td></tr>
          <tr><td style="padding:6px 0; font-weight:700;">दिनांक व समय</td><td style="padding:6px 0;">${escapeHtml(info.dateTime)}</td></tr>
        </table>
      </div>

      <p><strong>आगे क्या होगा (Dispatch &amp; Delivery):</strong><br />
      आपकी ऑटोग्राफ हार्डकवर प्रति <strong>2 से 3 कार्यदिवसों</strong> में सुरक्षित पैक कर डिस्पैच की जाएगी और सामान्यतः <strong>5 से 10 कार्यदिवसों</strong> में भारत भर में आपके पते पर पहुँच जाएगी। डिस्पैच होते ही ट्रैकिंग विवरण इसी ईमेल पर भेजा जाएगा।</p>

      <p style="font-size:13.5px; color:#5C4B43;">किसी भी सहायता, पता सुधार या कैंसिलेशन के लिए कृपया अपने Order ID के साथ <a href="mailto:booking@manasmanuj.in" style="color:#5E1419; font-weight:700;">booking@manasmanuj.in</a> पर ईमेल करें।</p>

      <p style="margin-bottom:0;">सादर,<br /><strong>मानस मनुज (मनोज कुमार)</strong><br /><a href="https://manasmanuj.in" style="color:#5E1419; text-decoration:none;">https://manasmanuj.in</a></p>
    </div>
  </div>`;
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
      return jsonResponse({ ok: false, error: "पेमेंट सत्यापन कॉन्फ़िगरेशन उपलब्ध नहीं है।" }, 500);
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return jsonResponse({ ok: false, error: "अमान्य सत्यापन अनुरोध।" }, 400);
    }

    const orderId = cleanText(body.razorpay_order_id, 80);
    const paymentId = cleanText(body.razorpay_payment_id, 80);
    const signature = cleanText(body.razorpay_signature, 160);

    if (!orderId || !paymentId || !signature) {
      return jsonResponse({ ok: false, error: "भुगतान विवरण अधूरे हैं।" }, 400);
    }

    /* 1. क्रिप्टोग्राफ़िक HMAC-SHA256 हस्ताक्षर सत्यापन */
    const expectedSignature = await hmacSha256Hex(keySecret, `${orderId}|${paymentId}`);
    if (!timingSafeEqualStr(expectedSignature, signature)) {
      return jsonResponse(
        { ok: false, verified: false, error: "भुगतान हस्ताक्षर सत्यापित नहीं हो सका।" },
        400
      );
    }

    /* 2. Razorpay सर्वर से वास्तविक ऑर्डर राशि और नोट्स की पुष्टि */
    let rzOrder = null;
    try {
      const authToken = btoa(`${keyId}:${keySecret}`);
      const rzRes = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`, {
        method: "GET",
        headers: { Authorization: `Basic ${authToken}` }
      });
      if (rzRes.ok) {
        rzOrder = await rzRes.json().catch(() => null);
      }
    } catch (e) {}

    const notes = (rzOrder && rzOrder.notes) || {};
    const clientInfo = body.orderDetails || {};

    const totalInr =
      rzOrder && Number.isFinite(Number(rzOrder.amount))
        ? Math.round(Number(rzOrder.amount) / 100)
        : Number(clientInfo.totalInr || 800);
    const quantity = parseInt(notes.quantity || clientInfo.quantity || "1", 10) || 1;
    const bookTitle = cleanText(
      notes.book_title || clientInfo.bookTitle || "शिवशक्ति त्रिदेव गाथा (ऑटोग्राफ हार्डकवर • निःशुल्क डिलीवरी)",
      220
    );
    const name = cleanText(notes.buyer_name || clientInfo.name || "पाठक", 100);
    const email = cleanText(notes.buyer_email || clientInfo.email || "", 120);
    const phone = cleanText(notes.buyer_phone || clientInfo.phone || "", 20);
    const addressFromNotes = `${notes.buyer_address_1 || ""}${notes.buyer_address_2 || ""}`.trim();
    const address = cleanText(addressFromNotes || clientInfo.address || "", 360);
    const isTestMode = keyId.startsWith("rzp_test_");

    const receiptInfo = {
      orderId,
      paymentId,
      bookTitle,
      quantity,
      totalInr,
      name,
      email,
      phone,
      address,
      isTestMode,
      dateTime: formatIstDateTime()
    };

    /* 3. Brevo API के माध्यम से लेखक और पाठक—दोनों को रसीद ईमेल भेजें */
    const brevoApiKey = String(env.BREVO_API_KEY || "").trim();
    const senderEmail = String(env.BREVO_SENDER_EMAIL || "admin@manasmanuj.in").trim();
    const senderName = String(env.BREVO_SENDER_NAME || "मानस मनुज").trim();
    const testPrefix = isTestMode ? "[TEST] " : "";

    let authorNotified = false;
    let customerReceiptSent = false;

    if (brevoApiKey) {
      const [authorOk, customerOk] = await Promise.all([
        sendBrevoEmail({
          apiKey: brevoApiKey,
          senderEmail,
          senderName,
          toEmail: AUTHOR_ORDER_EMAIL,
          toName: "Manas Manuj Book Orders",
          replyToEmail: email || AUTHOR_ORDER_EMAIL,
          subject: `${testPrefix}नया पुस्तक ऑर्डर (₹${totalInr} Paid) — ${name} [${quantity} प्रति]`,
          htmlContent: buildAuthorDispatchHtml(receiptInfo)
        }).catch(() => false),
        email
          ? sendBrevoEmail({
              apiKey: brevoApiKey,
              senderEmail,
              senderName,
              toEmail: email,
              toName: name,
              replyToEmail: AUTHOR_ORDER_EMAIL,
              subject: `${testPrefix}ऑर्डर कन्फ़र्मेशन एवं रसीद — शिवशक्ति त्रिदेव गाथा (${orderId})`,
              htmlContent: buildCustomerReceiptHtml(receiptInfo)
            }).catch(() => false)
          : Promise.resolve(false)
      ]);
      authorNotified = authorOk;
      customerReceiptSent = customerOk;
    }

    return jsonResponse({
      ok: true,
      verified: true,
      orderId,
      paymentId,
      totalInr,
      quantity,
      isTestMode,
      authorNotified,
      customerReceiptSent
    });
  } catch (err) {
    return jsonResponse(
      { ok: false, error: "भुगतान सत्यापन के दौरान तकनीकी त्रुटि हुई। यदि राशि कट गई है तो booking@manasmanuj.in पर संपर्क करें।" },
      500
    );
  }
}
