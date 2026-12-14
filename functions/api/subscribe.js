export async function onRequestPost(context) {
  const { request, env } = context;

  const jsonHeaders = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  };

  try {
    const apiKey = String(env.BREVO_API_KEY || "").trim();
    const listId = Number(env.BREVO_LIST_ID || 3);

    if (!apiKey) {
      return new Response(
        JSON.stringify({ ok: false, error: "BREVO_API_KEY missing in Cloudflare." }),
        { status: 500, headers: jsonHeaders }
      );
    }

    let email = "";
    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const body = await request.json();
      email = String((body && body.email) || "").trim().toLowerCase();
    } else {
      const formData = await request.formData();
      email = String(formData.get("email") || formData.get("CONTACT_EMAIL") || "")
        .trim()
        .toLowerCase();
    }

    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!email || !emailRe.test(email)) {
      return new Response(
        JSON.stringify({ ok: false, error: "Invalid email address." }),
        { status: 400, headers: jsonHeaders }
      );
    }

    const brevoRes = await fetch("https://api.brevo.com/v3/contacts", {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": apiKey
      },
      body: JSON.stringify({
        email,
        listIds: [Number.isFinite(listId) && listId > 0 ? listId : 3],
        updateEnabled: true
      })
    });

    if (brevoRes.status === 201 || brevoRes.status === 204 || brevoRes.ok) {
      return new Response(
        JSON.stringify({ ok: true, alreadySubscribed: brevoRes.status === 204 }),
        { status: 200, headers: jsonHeaders }
      );
    }

    const errText = await brevoRes.text();
    let errData = {};
    try {
      errData = JSON.parse(errText);
    } catch (e) {}

    if (errData && errData.code === "duplicate_parameter") {
      return new Response(
        JSON.stringify({ ok: true, alreadySubscribed: true }),
        { status: 200, headers: jsonHeaders }
      );
    }

    return new Response(
      JSON.stringify({
        ok: false,
        error: errData.message || "Brevo subscription failed."
      }),
      { status: 502, headers: jsonHeaders }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: "Server error while subscribing." }),
      { status: 500, headers: jsonHeaders }
    );
  }
}
