/* =========================================================
   Manas Manuj — Razorpay Payment Verification, D1 Auto-Save & Brevo Receipt API
   Endpoint: POST /api/verify-payment
   ========================================================= */

const AUTHOR_ORDER_EMAIL = "booking@manasmanuj.in";
const TRANSACTIONAL_SENDER_NAME = "Manas Manuj";

const BOOK_TITLES_EN = {
  "shivshakti-tridev-gatha": "ShivShakti Tridev Gatha (Autographed Hardcover Edition)"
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

function formatInr(amount) {
  try {
    return Number(amount || 0).toLocaleString("en-IN");
  } catch (e) {
    return String(amount || 0);
  }
}

function resolveEnglishBookTitle(bookKey, rawTitle) {
  const key = String(bookKey || "").trim().toLowerCase();
  if (BOOK_TITLES_EN[key]) return BOOK_TITLES_EN[key];
  const title = cleanText(rawTitle, 220);
  if (!title || /[\u0900-\u097F]/.test(title)) {
    return BOOK_TITLES_EN["shivshakti-tridev-gatha"];
  }
  return title;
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

async function sendBrevoEmail({
  apiKey,
  senderEmail,
  senderName,
  toEmail,
  toName,
  replyToEmail,
  replyToName,
  subject,
  htmlContent
}) {
  if (!apiKey || !toEmail) return false;
  const payload = {
    sender: { name: senderName, email: senderEmail },
    to: [{ email: toEmail, ...(toName ? { name: toName } : {}) }],
    subject,
    htmlContent
  };
  if (replyToEmail) {
    payload.replyTo = {
      email: replyToEmail,
      name: replyToName || "Manas Manuj Order Support"
    };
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
    return (
      new Date().toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
      }) + " IST"
    );
  } catch (e) {
    return new Date().toISOString();
  }
}

function buildAuthorDispatchHtml(info) {
  const qtyText = `${info.quantity} ${info.quantity > 1 ? "Copies" : "Copy"}`;
  const amountFormatted = formatInr(info.totalInr);
  const modeBanner = info.isTestMode
    ? `<div style="background:#FEF3C7; color:#92400E; border:1px solid #F59E0B; padding:12px 16px; border-radius:8px; font-weight:600; font-size:13.5px; margin-bottom:20px;">
         TEST MODE ORDER — This is a simulated test transaction. No real money was charged; do not dispatch.
       </div>`
    : `<div style="background:#ECFDF5; color:#065F46; border:1px solid #10B981; padding:12px 16px; border-radius:8px; font-weight:600; font-size:13.5px; margin-bottom:20px;">
         PAYMENT VERIFIED (LIVE ORDER) — Cryptographically verified via Razorpay &amp; logged in Order Manager. Ready for autographing and dispatch.
       </div>`;

  return `
  <div style="margin:0; padding:24px 12px; background:#F6F1E7; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color:#2B1D16;">
    <div style="max-width:640px; margin:0 auto; background:#FFFFFF; border:1px solid #E5D4B3; border-radius:12px; overflow:hidden; box-shadow:0 4px 18px rgba(43,29,22,0.06);">
      <div style="background:#5E1419; color:#FFFDF9; padding:22px 26px; border-bottom:3px solid #C89B3C;">
        <div style="font-size:11px; letter-spacing:1.4px; text-transform:uppercase; color:#F3D999; font-weight:600;">Manas Manuj • Direct Book Sales</div>
        <h1 style="margin:6px 0 0; font-size:20px; font-weight:700; line-height:1.3;">New Verified Book Order Received</h1>
        <p style="margin:4px 0 0; font-size:13px; color:#F2E6D8;">manasmanuj.in • Paid via Razorpay</p>
      </div>

      <div style="padding:24px 26px; font-size:14.5px; line-height:1.65;">
        ${modeBanner}

        <div style="font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.8px; color:#7A5C43; margin-bottom:8px;">Order &amp; Payment Summary</div>
        <table style="width:100%; border-collapse:collapse; font-size:14px; margin-bottom:22px; border:1px solid #EFE3CE;">
          <tr>
            <td style="padding:10px 12px; border-bottom:1px solid #EFE3CE; background:#FAF6EE; font-weight:600; width:36%; color:#4A3428;">Book Title</td>
            <td style="padding:10px 12px; border-bottom:1px solid #EFE3CE;">${escapeHtml(info.bookTitle)}</td>
          </tr>
          <tr>
            <td style="padding:10px 12px; border-bottom:1px solid #EFE3CE; background:#FAF6EE; font-weight:600; color:#4A3428;">Quantity</td>
            <td style="padding:10px 12px; border-bottom:1px solid #EFE3CE;">${escapeHtml(qtyText)}</td>
          </tr>
          <tr>
            <td style="padding:10px 12px; border-bottom:1px solid #EFE3CE; background:#FAF6EE; font-weight:600; color:#4A3428;">Amount Paid</td>
            <td style="padding:10px 12px; border-bottom:1px solid #EFE3CE; font-weight:700; color:#5E1419;">&#8377;${escapeHtml(amountFormatted)} INR (Free Pan-India Delivery)</td>
          </tr>
          <tr>
            <td style="padding:10px 12px; border-bottom:1px solid #EFE3CE; background:#FAF6EE; font-weight:600; color:#4A3428;">Razorpay Order ID</td>
            <td style="padding:10px 12px; border-bottom:1px solid #EFE3CE; font-family:Consolas, Monaco, monospace; font-size:13px;">${escapeHtml(info.orderId)}</td>
          </tr>
          <tr>
            <td style="padding:10px 12px; border-bottom:1px solid #EFE3CE; background:#FAF6EE; font-weight:600; color:#4A3428;">Razorpay Payment ID</td>
            <td style="padding:10px 12px; border-bottom:1px solid #EFE3CE; font-family:Consolas, Monaco, monospace; font-size:13px;">${escapeHtml(info.paymentId)}</td>
          </tr>
          <tr>
            <td style="padding:10px 12px; background:#FAF6EE; font-weight:600; color:#4A3428;">Order Date &amp; Time</td>
            <td style="padding:10px 12px;">${escapeHtml(info.dateTime)}</td>
          </tr>
        </table>

        <div style="font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.8px; color:#7A5C43; margin-bottom:8px;">Customer &amp; Shipping Details</div>
        <table style="width:100%; border-collapse:collapse; font-size:14px; border:1px solid #EFE3CE;">
          <tr>
            <td style="padding:10px 12px; border-bottom:1px solid #EFE3CE; background:#FAF6EE; font-weight:600; width:36%; color:#4A3428;">Customer Name</td>
            <td style="padding:10px 12px; border-bottom:1px solid #EFE3CE; font-weight:600;">${escapeHtml(info.name)}</td>
          </tr>
          <tr>
            <td style="padding:10px 12px; border-bottom:1px solid #EFE3CE; background:#FAF6EE; font-weight:600; color:#4A3428;">Email Address</td>
            <td style="padding:10px 12px; border-bottom:1px solid #EFE3CE;"><a href="mailto:${escapeHtml(info.email)}" style="color:#5E1419; text-decoration:none; font-weight:600;">${escapeHtml(info.email)}</a></td>
          </tr>
          <tr>
            <td style="padding:10px 12px; border-bottom:1px solid #EFE3CE; background:#FAF6EE; font-weight:600; color:#4A3428;">Mobile Number</td>
            <td style="padding:10px 12px; border-bottom:1px solid #EFE3CE;"><a href="tel:+91${escapeHtml(info.phone)}" style="color:#5E1419; text-decoration:none; font-weight:600;">+91 ${escapeHtml(info.phone)}</a></td>
          </tr>
          <tr>
            <td style="padding:10px 12px; background:#FAF6EE; font-weight:600; color:#4A3428; vertical-align:top;">Shipping Address</td>
            <td style="padding:10px 12px; line-height:1.6;">${escapeHtml(info.address)}</td>
          </tr>
        </table>

        <div style="margin-top:20px; text-align:center;">
          <a href="https://manasmanuj.in/admin/orders.html" style="display:inline-block; background:#5E1419; color:#FFFDF9; text-decoration:none; font-weight:600; font-size:14px; padding:10px 20px; border-radius:8px;">Open Order Manager Dashboard &rarr;</a>
        </div>
      </div>

      <div style="background:#FAF6EE; border-top:1px solid #EFE3CE; padding:14px 26px; font-size:12px; color:#7A685D; text-align:center;">
        Automated Order Dispatch Notification • <a href="https://manasmanuj.in" style="color:#5E1419; text-decoration:none; font-weight:600;">manasmanuj.in</a>
      </div>
    </div>
  </div>`;
}

function buildCustomerReceiptHtml(info) {
  const qtyText = `${info.quantity} ${info.quantity > 1 ? "Copies" : "Copy"}`;
  const amountFormatted = formatInr(info.totalInr);
  const paymentStatusText = info.isTestMode
    ? "Test Mode (No Real Charge)"
    : "Verified & Paid (Razorpay)";

  const modeNote = info.isTestMode
    ? `<div style="background:#FEF3C7; color:#92400E; border:1px solid #F59E0B; padding:12px 16px; border-radius:8px; font-weight:600; font-size:13.5px; margin-bottom:20px;">
         TEST MODE RECEIPT — This is a test order generated for verification. No real amount has been charged.
       </div>`
    : "";

  return `
  <div style="margin:0; padding:24px 12px; background:#F6F1E7; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color:#2B1D16;">
    <div style="max-width:640px; margin:0 auto; background:#FFFFFF; border:1px solid #E5D4B3; border-radius:12px; overflow:hidden; box-shadow:0 4px 18px rgba(43,29,22,0.06);">
      <div style="background:#5E1419; color:#FFFDF9; padding:26px 26px 24px; border-bottom:3px solid #C89B3C; text-align:center;">
        <div style="font-size:11px; letter-spacing:1.6px; text-transform:uppercase; color:#F3D999; font-weight:600;">Manas Manuj • Official Literary Platform</div>
        <h1 style="margin:8px 0 4px; font-size:22px; font-weight:700; line-height:1.3;">Thank You! Your Order is Confirmed</h1>
        <p style="margin:0; font-size:13.5px; color:#F2E6D8;">Official Order Confirmation &amp; Payment Receipt</p>
      </div>

      <div style="padding:26px 26px 22px; font-size:14.5px; line-height:1.72;">
        ${modeNote}

        <p style="margin:0 0 14px;">Dear <strong>${escapeHtml(info.name)}</strong>,</p>
        <p style="margin:0 0 18px;">
          Thank you for ordering directly from <strong>manasmanuj.in</strong>. We have received and verified your payment, and your autographed hardcover copy is now confirmed for preparation and dispatch.
        </p>

        <div style="background:#FAF6EE; border:1px solid #E4CE9F; border-radius:10px; padding:16px 18px; margin:18px 0 22px;">
          <div style="font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.8px; color:#5E1419; margin-bottom:10px;">Order &amp; Payment Receipt</div>
          <table style="width:100%; border-collapse:collapse; font-size:14px;">
            <tr>
              <td style="padding:7px 0; border-bottom:1px solid #EADDC2; font-weight:600; width:40%; color:#4A3428;">Item</td>
              <td style="padding:7px 0; border-bottom:1px solid #EADDC2;">${escapeHtml(info.bookTitle)}</td>
            </tr>
            <tr>
              <td style="padding:7px 0; border-bottom:1px solid #EADDC2; font-weight:600; color:#4A3428;">Quantity</td>
              <td style="padding:7px 0; border-bottom:1px solid #EADDC2;">${escapeHtml(qtyText)}</td>
            </tr>
            <tr>
              <td style="padding:7px 0; border-bottom:1px solid #EADDC2; font-weight:600; color:#4A3428;">Shipping</td>
              <td style="padding:7px 0; border-bottom:1px solid #EADDC2;">Free Pan-India Delivery</td>
            </tr>
            <tr>
              <td style="padding:7px 0; border-bottom:1px solid #EADDC2; font-weight:600; color:#4A3428;">Total Amount Paid</td>
              <td style="padding:7px 0; border-bottom:1px solid #EADDC2; font-weight:700; color:#5E1419;">&#8377;${escapeHtml(amountFormatted)} INR</td>
            </tr>
            <tr>
              <td style="padding:7px 0; border-bottom:1px solid #EADDC2; font-weight:600; color:#4A3428;">Payment Status</td>
              <td style="padding:7px 0; border-bottom:1px solid #EADDC2; color:#065F46; font-weight:600;">${escapeHtml(paymentStatusText)}</td>
            </tr>
            <tr>
              <td style="padding:7px 0; border-bottom:1px solid #EADDC2; font-weight:600; color:#4A3428;">Order ID</td>
              <td style="padding:7px 0; border-bottom:1px solid #EADDC2; font-family:Consolas, Monaco, monospace; font-size:13px;">${escapeHtml(info.orderId)}</td>
            </tr>
            <tr>
              <td style="padding:7px 0; border-bottom:1px solid #EADDC2; font-weight:600; color:#4A3428;">Payment ID</td>
              <td style="padding:7px 0; border-bottom:1px solid #EADDC2; font-family:Consolas, Monaco, monospace; font-size:13px;">${escapeHtml(info.paymentId)}</td>
            </tr>
            <tr>
              <td style="padding:7px 0; font-weight:600; color:#4A3428;">Order Date</td>
              <td style="padding:7px 0;">${escapeHtml(info.dateTime)}</td>
            </tr>
          </table>
        </div>

        <div style="border:1px solid #EFE3CE; border-radius:10px; padding:14px 18px; margin-bottom:20px;">
          <div style="font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.8px; color:#7A5C43; margin-bottom:6px;">Delivery Address</div>
          <div style="font-size:14px; line-height:1.6;">
            <strong>${escapeHtml(info.name)}</strong><br />
            ${escapeHtml(info.address)}<br />
            Mobile: +91 ${escapeHtml(info.phone)}
          </div>
        </div>

        <div style="margin-bottom:18px;">
          <div style="font-size:14.5px; font-weight:700; color:#5E1419; margin-bottom:6px;">What Happens Next?</div>
          <ul style="margin:0; padding-left:18px; color:#3D2C23; font-size:14px; line-height:1.7;">
            <li><strong>Autograph &amp; Dispatch:</strong> Your hardcover copy will be personally autographed, securely packed, and dispatched within <strong>2 to 3 business days</strong>.</li>
            <li><strong>Estimated Delivery:</strong> Delivery across India typically takes <strong>5 to 10 business days</strong> from dispatch.</li>
            <li><strong>Shipment Tracking:</strong> Courier and tracking details will be emailed to you as soon as your parcel is shipped.</li>
          </ul>
        </div>

        <p style="font-size:13.5px; color:#5C4B43; margin:0 0 20px;">
          Need help with your order or wish to update your delivery address before dispatch? Simply reply to this email or write to <a href="mailto:booking@manasmanuj.in" style="color:#5E1419; font-weight:600; text-decoration:none;">booking@manasmanuj.in</a> with your Order ID (<strong>${escapeHtml(info.orderId)}</strong>).
        </p>

        <p style="margin:0; font-size:14.5px;">
          Warm regards,<br />
          <strong>Manas Manuj (Manoj Kumar)</strong><br />
          <span style="font-size:13px; color:#6B584E;">Author &amp; Independent Researcher</span><br />
          <a href="https://manasmanuj.in" style="color:#5E1419; font-size:13.5px; text-decoration:none; font-weight:600;">https://manasmanuj.in</a>
        </p>
      </div>

      <div style="background:#FAF6EE; border-top:1px solid #EFE3CE; padding:14px 26px; font-size:12px; color:#7A685D; text-align:center; line-height:1.6;">
        <a href="https://manasmanuj.in/legal/shipping-policy" style="color:#5E1419; text-decoration:none;">Shipping Policy</a> &nbsp;•&nbsp;
        <a href="https://manasmanuj.in/legal/refund-policy" style="color:#5E1419; text-decoration:none;">Refund &amp; Cancellation Policy</a> &nbsp;•&nbsp;
        <a href="https://manasmanuj.in/legal/terms" style="color:#5E1419; text-decoration:none;">Terms &amp; Conditions</a>
        <div style="margin-top:4px;">&copy; 2026 Manas Manuj. All rights reserved.</div>
      </div>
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
      return jsonResponse({ ok: false, error: "Payment verification configuration is unavailable." }, 500);
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return jsonResponse({ ok: false, error: "Invalid verification request." }, 400);
    }

    const orderId = cleanText(body.razorpay_order_id, 80);
    const paymentId = cleanText(body.razorpay_payment_id, 80);
    const signature = cleanText(body.razorpay_signature, 160);

    if (!orderId || !paymentId || !signature) {
      return jsonResponse({ ok: false, error: "Incomplete payment details." }, 400);
    }

    /* 1. Cryptographic HMAC-SHA256 signature verification */
    const expectedSignature = await hmacSha256Hex(keySecret, `${orderId}|${paymentId}`);
    if (!timingSafeEqualStr(expectedSignature, signature)) {
      return jsonResponse(
        { ok: false, verified: false, error: "Payment signature verification failed." },
        400
      );
    }

    /* 2. Fetch authoritative order amount & notes from Razorpay */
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
    const quantity = Math.max(1, parseInt(notes.quantity || clientInfo.quantity || "1", 10) || 1);
    const unitPriceInr =
      parseInt(notes.unit_price_inr || "", 10) || Math.round(totalInr / quantity);
    const bookKey = cleanText(notes.book_key || "shivshakti-tridev-gatha", 80).toLowerCase();
    const bookTitle = resolveEnglishBookTitle(
      bookKey,
      notes.book_title || clientInfo.bookTitle
    );
    const name = cleanText(notes.buyer_name || clientInfo.name || "Valued Reader", 100);
    const email = cleanText(notes.buyer_email || clientInfo.email || "", 120);
    const phone = cleanText(notes.buyer_phone || clientInfo.phone || "", 20);
    const addressFromNotes = `${notes.buyer_address_1 || ""}${notes.buyer_address_2 || ""}`.trim();
    const address = cleanText(addressFromNotes || clientInfo.address || "", 360);
    const isTestMode = keyId.startsWith("rzp_test_");

    const receiptInfo = {
      orderId,
      paymentId,
      bookKey,
      bookTitle,
      quantity,
      unitPriceInr,
      totalInr,
      name,
      email,
      phone,
      address,
      isTestMode,
      dateTime: formatIstDateTime()
    };

    /* 3. Dispatch professional English emails via Brevo API */
    const brevoApiKey = String(env.BREVO_API_KEY || "").trim();
    const senderEmail = String(env.BREVO_SENDER_EMAIL || "admin@manasmanuj.in").trim();
    const testPrefix = isTestMode ? "[TEST] " : "";
    const qtyLabel = `${quantity} ${quantity > 1 ? "Copies" : "Copy"}`;
    const amountFormatted = formatInr(totalInr);

    let authorNotified = false;
    let customerReceiptSent = false;

    if (brevoApiKey) {
      const [authorOk, customerOk] = await Promise.all([
        sendBrevoEmail({
          apiKey: brevoApiKey,
          senderEmail,
          senderName: TRANSACTIONAL_SENDER_NAME,
          toEmail: AUTHOR_ORDER_EMAIL,
          toName: "Manas Manuj Book Orders",
          replyToEmail: email || AUTHOR_ORDER_EMAIL,
          replyToName: name,
          subject: `${testPrefix}New Paid Book Order (₹${amountFormatted}) — ${name} [${qtyLabel}]`,
          htmlContent: buildAuthorDispatchHtml(receiptInfo)
        }).catch(() => false),
        email
          ? sendBrevoEmail({
              apiKey: brevoApiKey,
              senderEmail,
              senderName: TRANSACTIONAL_SENDER_NAME,
              toEmail: email,
              toName: name,
              replyToEmail: AUTHOR_ORDER_EMAIL,
              replyToName: "Manas Manuj Order Support",
              subject: `${testPrefix}Order Confirmed & Payment Receipt — ShivShakti Tridev Gatha (${orderId})`,
              htmlContent: buildCustomerReceiptHtml(receiptInfo)
            }).catch(() => false)
          : Promise.resolve(false)
      ]);
      authorNotified = authorOk;
      customerReceiptSent = customerOk;
    }

    /* 4. Auto-save verified order into Cloudflare D1 (ORDERS_DB) */
    let dbSaved = false;
    if (env.ORDERS_DB) {
      try {
        const nowIso = new Date().toISOString();
        const initialLog = JSON.stringify([
          {
            at: nowIso,
            status: "pending",
            note: isTestMode
              ? "Test payment verified via Razorpay & order logged automatically."
              : "Live payment verified via Razorpay & order logged automatically.",
            emailSent: customerReceiptSent
          }
        ]);

        await env.ORDERS_DB.prepare(
          `INSERT OR IGNORE INTO orders (
            razorpay_order_id, razorpay_payment_id, source, is_test,
            book_key, book_title, quantity, unit_price_inr, total_inr,
            payment_status, payment_method, customer_name, customer_email,
            customer_phone, shipping_address, status, remarks, activity_log,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
          .bind(
            orderId,
            paymentId,
            "razorpay",
            isTestMode ? 1 : 0,
            bookKey,
            bookTitle,
            quantity,
            unitPriceInr,
            totalInr,
            "paid",
            "Razorpay",
            name,
            email,
            phone,
            address,
            "pending",
            "",
            initialLog,
            nowIso,
            nowIso
          )
          .run();
        dbSaved = true;
      } catch (dbErr) {
        dbSaved = false;
      }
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
      customerReceiptSent,
      dbSaved
    });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error:
          "A technical error occurred during payment verification. If an amount was debited, please contact booking@manasmanuj.in."
      },
      500
    );
  }
}
