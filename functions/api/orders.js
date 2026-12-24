/* =========================================================
   Manas Manuj — Admin Order Management System API (Cloudflare D1 + Brevo)
   Endpoint: POST /api/orders
   Auth: GitHub Admin Bearer Token (same as Admin Studio / Newsletter)
   ========================================================= */

const AUTHOR_ORDER_EMAIL = "booking@manasmanuj.in";
const TRANSACTIONAL_SENDER_NAME = "Manas Manuj";
const FALLBACK_REPO = "manojshandal/manas-manuj-website";

const VALID_STATUSES = ["pending", "packed", "dispatched", "delivered", "cancelled"];
const VALID_PAYMENT_STATUSES = ["paid", "pending", "refunded"];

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

function cleanText(val, maxLen = 400) {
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

function formatIstDateTime(isoStr) {
  try {
    const dt = isoStr ? new Date(isoStr) : new Date();
    return (
      dt.toLocaleString("en-IN", {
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

async function getTrustedRepo(request, env) {
  let repo = String(env.GITHUB_REPO || "").trim();
  if (!repo) {
    try {
      const cfgUrl = new URL("/admin/config.yml", request.url);
      const cfgReq = new Request(cfgUrl.toString(), { method: "GET" });
      const res =
        env.ASSETS && typeof env.ASSETS.fetch === "function"
          ? await env.ASSETS.fetch(cfgReq)
          : await fetch(cfgReq);
      if (res && res.ok) {
        const yml = await res.text();
        const rMatch = yml.match(/^\s*repo\s*:\s*["']?([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)["']?/m);
        if (rMatch) repo = rMatch[1].trim();
      }
    } catch (e) {}
  }
  return repo || FALLBACK_REPO;
}

async function verifyGitHubAdmin(repo, token) {
  const res = await fetch(`https://api.github.com/repos/${repo}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "ManasManuj-Orders-Admin"
    }
  });
  if (!res.ok) {
    return { ok: false, status: res.status };
  }
  const data = await res.json().catch(() => ({}));
  const canPush = Boolean(data && data.permissions && (data.permissions.push || data.permissions.admin));
  return { ok: canPush, status: canPush ? 200 : 403 };
}

async function sendBrevoEmail({ apiKey, senderEmail, toEmail, toName, subject, htmlContent }) {
  if (!apiKey || !toEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(toEmail)) {
    return false;
  }
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "api-key": apiKey
    },
    body: JSON.stringify({
      sender: { name: TRANSACTIONAL_SENDER_NAME, email: senderEmail },
      to: [{ email: toEmail, ...(toName ? { name: toName } : {}) }],
      replyTo: { email: AUTHOR_ORDER_EMAIL, name: "Manas Manuj Order Support" },
      subject,
      htmlContent
    })
  });
  return res.ok;
}

function buildStatusUpdateEmail(order, noteText) {
  const isTest = Number(order.is_test) === 1;
  const prefix = isTest ? "[TEST] " : "";
  const status = String(order.status || "pending").toLowerCase();
  const orderRef = order.razorpay_order_id || `MM-${order.id}`;
  const qtyText = `${order.quantity} ${Number(order.quantity) > 1 ? "Copies" : "Copy"}`;
  const amountFormatted = formatInr(order.total_inr);
  const courier = cleanText(order.courier_name, 120);
  const trackingNo = cleanText(order.tracking_number, 120);
  const trackingUrl = cleanText(order.tracking_url, 320);
  const safeRemark = cleanText(noteText || order.remarks, 500);

  let subject = `${prefix}Order Update — ${order.book_title} (${orderRef})`;
  let headline = "Order Status Update";
  let subline = "Latest update on your book order from manasmanuj.in";
  let introHtml = `Your order for <strong>${escapeHtml(order.book_title)}</strong> has been updated.`;
  let statusBadgeBg = "#FEF3C7";
  let statusBadgeColor = "#92400E";
  let statusBadgeLabel = "Order In Process";
  let extraBlock = "";

  if (status === "packed") {
    subject = `${prefix}Your Book is Autographed & Packed — ${orderRef}`;
    headline = "Autographed & Packed for Dispatch";
    subline = "Your copy is ready to leave our desk";
    statusBadgeBg = "#EDE9FE";
    statusBadgeColor = "#5B21B6";
    statusBadgeLabel = "Autographed & Packed";
    introHtml = `Great news! Your hardcover copy of <strong>${escapeHtml(order.book_title)}</strong> has been personally autographed by the author and securely packed. It will be handed over to our courier partner shortly.`;
  } else if (status === "dispatched") {
    subject = `${prefix}Your Book Has Been Dispatched! (Tracking Details) — ${orderRef}`;
    headline = "Your Book Is On Its Way!";
    subline = "Shipment Dispatched • Tracking Information Inside";
    statusBadgeBg = "#DBEAFE";
    statusBadgeColor = "#1E40AF";
    statusBadgeLabel = "Dispatched / In Transit";
    introHtml = `Your order for <strong>${escapeHtml(order.book_title)}</strong> has been dispatched via courier. You can use the tracking details below to follow your parcel's journey.`;

    const trackBtn =
      trackingUrl && /^https?:\/\//i.test(trackingUrl)
        ? `<div style="margin-top:14px;">
             <a href="${escapeHtml(trackingUrl)}" style="display:inline-block; background:#5E1419; color:#FFFDF9; text-decoration:none; font-weight:600; font-size:14px; padding:10px 20px; border-radius:8px;">Track Your Shipment &rarr;</a>
           </div>`
        : "";

    extraBlock = `
      <div style="background:#EFF6FF; border:1px solid #BFDBFE; border-radius:10px; padding:16px 18px; margin:18px 0;">
        <div style="font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.8px; color:#1E40AF; margin-bottom:10px;">Shipment &amp; Tracking Details</div>
        <table style="width:100%; border-collapse:collapse; font-size:14px;">
          <tr>
            <td style="padding:6px 0; font-weight:600; width:38%; color:#1E3A8A;">Courier Partner</td>
            <td style="padding:6px 0;">${escapeHtml(courier || "Registered Courier / India Post")}</td>
          </tr>
          <tr>
            <td style="padding:6px 0; font-weight:600; color:#1E3A8A;">Tracking / AWB No.</td>
            <td style="padding:6px 0; font-family:Consolas, Monaco, monospace; font-weight:700;">${escapeHtml(trackingNo || "Will be updated shortly")}</td>
          </tr>
          <tr>
            <td style="padding:6px 0; font-weight:600; color:#1E3A8A;">Estimated Delivery</td>
            <td style="padding:6px 0;">5 to 10 business days across India</td>
          </tr>
        </table>
        ${trackBtn}
      </div>`;
  } else if (status === "delivered") {
    subject = `${prefix}Your Book Has Been Delivered — Thank You! (${orderRef})`;
    headline = "Your Book Has Been Delivered!";
    subline = "We hope you enjoy reading ShivShakti Tridev Gatha";
    statusBadgeBg = "#DCFCE7";
    statusBadgeColor = "#166534";
    statusBadgeLabel = "Delivered";
    introHtml = `Your copy of <strong>${escapeHtml(order.book_title)}</strong> has been marked as delivered. Thank you once again for supporting independent Sanatan literature directly from the author.`;
    extraBlock = `
      <div style="background:#FAF6EE; border:1px solid #E4CE9F; border-radius:10px; padding:16px 18px; margin:18px 0; text-align:center;">
        <div style="font-size:14.5px; font-weight:700; color:#5E1419; margin-bottom:6px;">Enjoying the Book? Share Your Reader Review</div>
        <p style="margin:0 0 12px; font-size:13.5px; color:#5C4B43;">Your thoughts and photos mean a lot to fellow readers and help keep this literary journey alive.</p>
        <a href="https://manasmanuj.in/reviews/" style="display:inline-block; background:#5E1419; color:#FFFDF9; text-decoration:none; font-weight:600; font-size:14px; padding:10px 20px; border-radius:8px;">Write a Review on manasmanuj.in &rarr;</a>
      </div>`;
  } else if (status === "cancelled") {
    subject = `${prefix}Order Cancellation & Refund Update — ${orderRef}`;
    headline = "Order Cancellation Update";
    subline = "Important update regarding your book order";
    statusBadgeBg = "#FEE2E2";
    statusBadgeColor = "#991B1B";
    statusBadgeLabel = order.payment_status === "refunded" ? "Cancelled & Refunded" : "Cancelled";
    introHtml = `This email confirms that your order (<strong>${escapeHtml(orderRef)}</strong>) has been cancelled. If a refund is applicable, it is processed back to your original payment source within 5 to 7 business days.`;
  }

  const remarkBlock = safeRemark
    ? `<div style="background:#FFFBEB; border-left:4px solid #C89B3C; padding:12px 15px; border-radius:6px; margin:16px 0; font-size:14px;">
         <strong style="color:#5E1419;">Note from Author / Desk:</strong><br />
         ${escapeHtml(safeRemark)}
       </div>`
    : "";

  const testBanner = isTest
    ? `<div style="background:#FEF3C7; color:#92400E; border:1px solid #F59E0B; padding:10px 14px; border-radius:8px; font-weight:600; font-size:13px; margin-bottom:18px;">
         TEST MODE UPDATE — This email was generated for a test order.
       </div>`
    : "";

  const htmlContent = `
  <div style="margin:0; padding:24px 12px; background:#F6F1E7; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color:#2B1D16;">
    <div style="max-width:640px; margin:0 auto; background:#FFFFFF; border:1px solid #E5D4B3; border-radius:12px; overflow:hidden; box-shadow:0 4px 18px rgba(43,29,22,0.06);">
      <div style="background:#5E1419; color:#FFFDF9; padding:24px 26px; border-bottom:3px solid #C89B3C; text-align:center;">
        <div style="font-size:11px; letter-spacing:1.6px; text-transform:uppercase; color:#F3D999; font-weight:600;">Manas Manuj • Official Literary Platform</div>
        <h1 style="margin:8px 0 4px; font-size:21px; font-weight:700; line-height:1.3;">${escapeHtml(headline)}</h1>
        <p style="margin:0; font-size:13.5px; color:#F2E6D8;">${escapeHtml(subline)}</p>
      </div>

      <div style="padding:24px 26px 22px; font-size:14.5px; line-height:1.7;">
        ${testBanner}
        <div style="margin-bottom:14px;">
          <span style="display:inline-block; background:${statusBadgeBg}; color:${statusBadgeColor}; font-size:12px; font-weight:700; padding:5px 12px; border-radius:999px; letter-spacing:0.3px;">
            Status: ${escapeHtml(statusBadgeLabel)}
          </span>
        </div>

        <p style="margin:0 0 12px;">Dear <strong>${escapeHtml(order.customer_name)}</strong>,</p>
        <p style="margin:0 0 16px;">${introHtml}</p>

        ${extraBlock}
        ${remarkBlock}

        <div style="background:#FAF6EE; border:1px solid #EFE3CE; border-radius:10px; padding:14px 16px; margin:18px 0;">
          <table style="width:100%; border-collapse:collapse; font-size:13.5px;">
            <tr>
              <td style="padding:5px 0; font-weight:600; width:38%; color:#4A3428;">Order ID</td>
              <td style="padding:5px 0; font-family:Consolas, Monaco, monospace;">${escapeHtml(orderRef)}</td>
            </tr>
            <tr>
              <td style="padding:5px 0; font-weight:600; color:#4A3428;">Book &amp; Quantity</td>
              <td style="padding:5px 0;">${escapeHtml(order.book_title)} (${escapeHtml(qtyText)})</td>
            </tr>
            <tr>
              <td style="padding:5px 0; font-weight:600; color:#4A3428;">Amount</td>
              <td style="padding:5px 0; font-weight:700; color:#5E1419;">&#8377;${escapeHtml(amountFormatted)} INR (${escapeHtml(String(order.payment_status || "paid").toUpperCase())})</td>
            </tr>
            <tr>
              <td style="padding:5px 0; font-weight:600; color:#4A3428; vertical-align:top;">Shipping Address</td>
              <td style="padding:5px 0;">${escapeHtml(order.shipping_address)}</td>
            </tr>
            <tr>
              <td style="padding:5px 0; font-weight:600; color:#4A3428;">Updated On</td>
              <td style="padding:5px 0;">${escapeHtml(formatIstDateTime())}</td>
            </tr>
          </table>
        </div>

        <p style="font-size:13.5px; color:#5C4B43; margin:0 0 18px;">
          For any assistance regarding this order, simply reply to this email or write to <a href="mailto:booking@manasmanuj.in" style="color:#5E1419; font-weight:600; text-decoration:none;">booking@manasmanuj.in</a>.
        </p>

        <p style="margin:0; font-size:14px;">
          Warm regards,<br />
          <strong>Manas Manuj (Manoj Kumar)</strong><br />
          <a href="https://manasmanuj.in" style="color:#5E1419; text-decoration:none; font-weight:600;">https://manasmanuj.in</a>
        </p>
      </div>
    </div>
  </div>`;

  return { subject, htmlContent };
}

function parseLog(raw) {
  try {
    const arr = JSON.parse(raw || "[]");
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

export async function onRequestOptions() {
  return new Response(null, { status: 204 });
}

export async function onRequestPost(context) {
  try {
    const { request, env } = context;

    if (!env.ORDERS_DB) {
      return jsonResponse(
        { ok: false, error: "Cloudflare D1 binding (ORDERS_DB) is not connected yet." },
        500
      );
    }

    const authHeader = request.headers.get("authorization") || "";
    const ghToken = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!ghToken) {
      return jsonResponse({ ok: false, error: "कृपया पहले एडमिन पैनल (manasmanuj.in/admin/) में लॉगिन करें।" }, 401);
    }

    const repo = await getTrustedRepo(request, env);
    const authCheck = await verifyGitHubAdmin(repo, ghToken);
    if (!authCheck.ok) {
      return jsonResponse(
        { ok: false, error: "एडमिन प्रमाणीकरण विफल रहा। कृपया एडमिन पैनल में पुनः लॉगिन करें।" },
        authCheck.status === 401 ? 401 : 403
      );
    }

    const body = await request.json().catch(() => ({}));
    const action = String(body.action || "list").trim();

    /* 1. LIST ORDERS */
    if (action === "list") {
      const result = await env.ORDERS_DB.prepare(
        `SELECT * FROM orders ORDER BY id DESC LIMIT 500`
      ).all();
      const rows = (result && Array.isArray(result.results) ? result.results : []).map((row) => ({
        ...row,
        activity_log: parseLog(row.activity_log)
      }));

      return jsonResponse({ ok: true, orders: rows });
    }

    /* 2. CREATE MANUAL ORDER (Offline / Direct UPI / Phone Orders) */
    if (action === "create_manual") {
      const customerName = cleanText(body.customer_name, 100);
      const customerEmail = cleanText(body.customer_email, 120).toLowerCase();
      const customerPhone = cleanText(body.customer_phone, 20).replace(/\D/g, "").slice(-10);
      const shippingAddress = cleanText(body.shipping_address, 360);
      const bookTitle = cleanText(
        body.book_title || "ShivShakti Tridev Gatha (Autographed Hardcover Edition)",
        220
      );
      const quantity = Math.max(1, Math.min(50, parseInt(body.quantity || "1", 10) || 1));
      const unitPriceInr = Math.max(0, parseInt(body.unit_price_inr || "800", 10) || 800);
      const totalInr =
        body.total_inr !== undefined && body.total_inr !== ""
          ? Math.max(0, parseInt(body.total_inr, 10) || 0)
          : unitPriceInr * quantity;
      const paymentStatus = VALID_PAYMENT_STATUSES.includes(body.payment_status)
        ? body.payment_status
        : "paid";
      const paymentMethod = cleanText(body.payment_method || "Direct UPI / Bank", 60);
      const paymentRef = cleanText(body.razorpay_payment_id || "", 80);
      const remarks = cleanText(body.remarks || "", 400);
      const notifyCustomer = Boolean(body.notifyCustomer);

      if (customerName.length < 2) {
        return jsonResponse({ ok: false, error: "Customer name is required." }, 400);
      }
      if (customerPhone.length < 10) {
        return jsonResponse({ ok: false, error: "Valid 10-digit mobile number is required." }, 400);
      }
      if (shippingAddress.length < 6) {
        return jsonResponse({ ok: false, error: "Complete shipping address is required." }, 400);
      }

      const nowIso = new Date().toISOString();
      const dateStamp = nowIso.slice(0, 10).replace(/-/g, "");
      const manualOrderId = `MAN-${dateStamp}-${Math.floor(1000 + Math.random() * 9000)}`;

      const orderObj = {
        razorpay_order_id: manualOrderId,
        razorpay_payment_id: paymentRef || "Manual Entry",
        is_test: 0,
        book_title: bookTitle,
        quantity,
        total_inr: totalInr,
        payment_status: paymentStatus,
        customer_name: customerName,
        customer_email: customerEmail,
        customer_phone: customerPhone,
        shipping_address: shippingAddress,
        status: "pending",
        remarks
      };

      let emailSent = false;
      const brevoApiKey = String(env.BREVO_API_KEY || "").trim();
      const senderEmail = String(env.BREVO_SENDER_EMAIL || "admin@manasmanuj.in").trim();
      if (notifyCustomer && customerEmail && brevoApiKey) {
        const mail = buildStatusUpdateEmail(
          orderObj,
          remarks || "Your direct book order has been recorded and confirmed."
        );
        emailSent = await sendBrevoEmail({
          apiKey: brevoApiKey,
          senderEmail,
          toEmail: customerEmail,
          toName: customerName,
          subject: mail.subject,
          htmlContent: mail.htmlContent
        }).catch(() => false);
      }

      const logArr = [
        {
          at: nowIso,
          status: "pending",
          note: `Manual order added (${paymentMethod}${paymentRef ? " • Ref: " + paymentRef : ""}).${remarks ? " " + remarks : ""}`,
          emailSent
        }
      ];

      await env.ORDERS_DB.prepare(
        `INSERT INTO orders (
          razorpay_order_id, razorpay_payment_id, source, is_test,
          book_key, book_title, quantity, unit_price_inr, total_inr,
          payment_status, payment_method, customer_name, customer_email,
          customer_phone, shipping_address, status, remarks, activity_log,
          created_at, updated_at
        ) VALUES (?, ?, 'manual', 0, 'shivshakti-tridev-gatha', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)`
      )
        .bind(
          manualOrderId,
          paymentRef || "Manual Entry",
          bookTitle,
          quantity,
          unitPriceInr,
          totalInr,
          paymentStatus,
          paymentMethod,
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress,
          remarks,
          JSON.stringify(logArr),
          nowIso,
          nowIso
        )
        .run();

      return jsonResponse({ ok: true, orderId: manualOrderId, emailSent });
    }

    /* 3. UPDATE ORDER STATUS, DISPATCH, TRACKING, REMARKS & OPTIONAL CUSTOMER EMAIL */
    if (action === "update_order") {
      const id = parseInt(body.id, 10);
      if (!Number.isInteger(id) || id <= 0) {
        return jsonResponse({ ok: false, error: "Invalid order ID." }, 400);
      }

      const existing = await env.ORDERS_DB.prepare(`SELECT * FROM orders WHERE id = ?`)
        .bind(id)
        .first();
      if (!existing) {
        return jsonResponse({ ok: false, error: "Order not found." }, 404);
      }

      const nextStatus = VALID_STATUSES.includes(body.status) ? body.status : existing.status;
      const nextPaymentStatus = VALID_PAYMENT_STATUSES.includes(body.payment_status)
        ? body.payment_status
        : existing.payment_status;
      const nextCourier =
        body.courier_name !== undefined ? cleanText(body.courier_name, 120) : existing.courier_name;
      const nextTrackingNo =
        body.tracking_number !== undefined
          ? cleanText(body.tracking_number, 120)
          : existing.tracking_number;
      const nextTrackingUrl =
        body.tracking_url !== undefined ? cleanText(body.tracking_url, 320) : existing.tracking_url;
      const nextRemarks =
        body.remarks !== undefined ? cleanText(body.remarks, 500) : existing.remarks;
      const nextAddress =
        body.shipping_address !== undefined && cleanText(body.shipping_address, 360)
          ? cleanText(body.shipping_address, 360)
          : existing.shipping_address;
      const nextPhone =
        body.customer_phone !== undefined && cleanText(body.customer_phone, 20)
          ? cleanText(body.customer_phone, 20)
          : existing.customer_phone;
      const nextEmail =
        body.customer_email !== undefined
          ? cleanText(body.customer_email, 120).toLowerCase()
          : existing.customer_email;

      const logNote = cleanText(body.logNote || nextRemarks, 400);
      const notifyCustomer = Boolean(body.notifyCustomer);
      const nowIso = new Date().toISOString();

      const dispatchedAt =
        nextStatus === "dispatched" && !existing.dispatched_at ? nowIso : existing.dispatched_at || "";
      const deliveredAt =
        nextStatus === "delivered" && !existing.delivered_at ? nowIso : existing.delivered_at || "";

      const updatedPreview = {
        ...existing,
        status: nextStatus,
        payment_status: nextPaymentStatus,
        courier_name: nextCourier,
        tracking_number: nextTrackingNo,
        tracking_url: nextTrackingUrl,
        remarks: nextRemarks,
        shipping_address: nextAddress,
        customer_phone: nextPhone,
        customer_email: nextEmail,
        dispatched_at: dispatchedAt,
        delivered_at: deliveredAt
      };

      let emailSent = false;
      const brevoApiKey = String(env.BREVO_API_KEY || "").trim();
      const senderEmail = String(env.BREVO_SENDER_EMAIL || "admin@manasmanuj.in").trim();

      if (notifyCustomer && nextEmail && brevoApiKey) {
        const mail = buildStatusUpdateEmail(updatedPreview, logNote);
        emailSent = await sendBrevoEmail({
          apiKey: brevoApiKey,
          senderEmail,
          toEmail: nextEmail,
          toName: existing.customer_name,
          subject: mail.subject,
          htmlContent: mail.htmlContent
        }).catch(() => false);
      }

      const logs = parseLog(existing.activity_log);
      logs.unshift({
        at: nowIso,
        status: nextStatus,
        paymentStatus: nextPaymentStatus,
        note: logNote || `Order marked as ${nextStatus}.`,
        courier: nextCourier,
        trackingNumber: nextTrackingNo,
        emailSent
      });

      await env.ORDERS_DB.prepare(
        `UPDATE orders SET
          status = ?,
          payment_status = ?,
          courier_name = ?,
          tracking_number = ?,
          tracking_url = ?,
          remarks = ?,
          shipping_address = ?,
          customer_phone = ?,
          customer_email = ?,
          activity_log = ?,
          updated_at = ?,
          dispatched_at = ?,
          delivered_at = ?
        WHERE id = ?`
      )
        .bind(
          nextStatus,
          nextPaymentStatus,
          nextCourier,
          nextTrackingNo,
          nextTrackingUrl,
          nextRemarks,
          nextAddress,
          nextPhone,
          nextEmail,
          JSON.stringify(logs.slice(0, 40)),
          nowIso,
          dispatchedAt,
          deliveredAt,
          id
        )
        .run();

      return jsonResponse({
        ok: true,
        id,
        emailSent,
        order: { ...updatedPreview, updated_at: nowIso, activity_log: logs.slice(0, 40) }
      });
    }

    /* 4. DELETE SINGLE ORDER OR CLEAR TEST ORDERS */
    if (action === "delete_order") {
      const id = parseInt(body.id, 10);
      if (!Number.isInteger(id) || id <= 0) {
        return jsonResponse({ ok: false, error: "Invalid order ID." }, 400);
      }
      await env.ORDERS_DB.prepare(`DELETE FROM orders WHERE id = ?`).bind(id).run();
      return jsonResponse({ ok: true, deletedId: id });
    }

    if (action === "clear_test_orders") {
      await env.ORDERS_DB.prepare(`DELETE FROM orders WHERE is_test = 1`).run();
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ ok: false, error: "Invalid action." }, 400);
  } catch (err) {
    return jsonResponse(
      { ok: false, error: `Server error: ${(err && err.message) || "Unknown error"}` },
      500
    );
  }
}
