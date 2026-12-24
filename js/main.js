/* =========================================
   मानस मनुज - मुख्य कार्यप्रणाली (main.js)
   ========================================= */

// Google Analytics (GA4) ट्रैकिंग - अन्य पेजों के लिए फ़ॉलबैक (यदि <head> में पहले से लोड न हो)
(function initGoogleAnalytics() {
  const GA_ID = "G-LQLTQRS0X0";
  if (
    window.__gaInitialized ||
    document.querySelector('script[src*="googletagmanager.com/gtag/js"]')
  ) {
    window.__gaInitialized = true;
    return;
  }
  window.__gaInitialized = true;

  const gaScript = document.createElement("script");
  gaScript.async = true;
  gaScript.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(gaScript);

  window.dataLayer = window.dataLayer || [];

  function gtag() {
    window.dataLayer.push(arguments);
  }
  window.gtag = gtag;
  gtag("js", new Date());
  gtag("config", GA_ID);
})();

// आधिकारिक कस्टम ईमेल (सीधे संपर्क व बुकिंग का एकमात्र माध्यम):
const EMAILS = {
  booking: "booking@manasmanuj.in",
  contact: "contact@manasmanuj.in",
  guidance: "guidance@manasmanuj.in"
};

// ऑनलाइन भुगतान के लिए सक्रिय पुस्तकें (अंतिम राशि की गणना सर्वर पर भी सुरक्षित होती है)
const RAZORPAY_ONLINE_BOOKS = {
  "shivshakti-tridev-gatha": {
    key: "shivshakti-tridev-gatha",
    unitPriceInr: 800,
    labelHi: "शिवशक्ति त्रिदेव गाथा (ऑटोग्राफ हार्डकवर • निःशुल्क डिलीवरी)",
    labelEn: "ShivShakti Tridev Gatha (Autographed Hardcover • Free Delivery)"
  }
};

let isBookOrderSubmitting = false;
let isContactSubmitting = false;
let razorpayScriptPromise = null;

// कवर फ़ोटो व मीडिया पाथ को रूट व सब-फ़ोल्डर दोनों के लिए सुरक्षित बनाना
function normalizeSiteMediaPath(rawPath, prefix = "") {
  const p = String(rawPath || "").trim();
  if (!p) return "";
  if (/^(https?:\/\/|data:|\/)/i.test(p)) return p;
  const clean = p.replace(/^\.\//, "");
  return prefix ? `${prefix}${clean}` : clean;
}

// मोबाइल मेनू खोलने और बंद करने का कोड
function toggleMenu() {
  const navList = document.getElementById("navList");
  if (navList) {
    navList.classList.toggle("show");
  }
}

// विषय के अनुसार सही कस्टम ईमेल चुनने का हेल्पर
function getTargetEmail(topic) {
  const text = (topic || "").toLowerCase();
  if (
    text.includes("परामर्श") ||
    text.includes("मार्गदर्शन") ||
    text.includes("consultation") ||
    text.includes("guidance")
  ) {
    return EMAILS.guidance;
  }
  if (
    text.includes("पुस्तक") ||
    text.includes("ऑर्डर") ||
    text.includes("book") ||
    text.includes("order") ||
    text.includes("booking")
  ) {
    return EMAILS.booking;
  }
  return EMAILS.contact;
}

// FormSubmit के ज़रिए बैकग्राउंड में सीधे Zoho इनबॉक्स पर ईमेल भेजने का हेल्पर
function sendViaFormSubmit(targetEmail, payload) {
  return fetch(`https://formsubmit.co/ajax/${targetEmail}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json"
    },
    keepalive: true,
    body: JSON.stringify({
      ...payload,
      _template: "table",
      _captcha: "false"
    })
  });
}

// इनलाइन स्टेटस संदेश दिखाने का हेल्पर (यदि बॉक्स न हो तो alert फ़ॉलबैक)
function showFormStatusMessage(elId, type, message) {
  const statusEl = document.getElementById(elId);
  if (statusEl) {
    statusEl.className = type ? `review-status-msg ${type}` : "review-status-msg";
    statusEl.textContent = message || "";
    if (message) {
      statusEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  } else if (message) {
    alert(message);
  }
}

// भारतीय मोबाइल नंबर (10 अंक) और ईमेल सत्यापन हेल्पर
function normalizeIndianPhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

function isValidEmailAddress(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || "").trim());
}

function getActiveSiteLang() {
  return (
    document.documentElement.getAttribute("data-site-lang") ||
    localStorage.getItem("siteLang") ||
    "hi"
  );
}

// चुनी गई पुस्तक के लिए ऑनलाइन भुगतान कॉन्फ़िगरेशन पहचानना
function getSelectedPayableBook() {
  const bookEl = document.getElementById("bookSelect");
  const val = bookEl ? String(bookEl.value || "") : "";
  if (/शिवशक्ति|shivshakti/i.test(val)) {
    return RAZORPAY_ONLINE_BOOKS["shivshakti-tridev-gatha"];
  }
  return null;
}

function getSelectedOrderQuantity() {
  const qtyEl = document.getElementById("bookQty");
  if (!qtyEl) return 1;
  const parsed = parseInt(String(qtyEl.value || "1").replace(/[^\d]/g, ""), 10);
  if (!Number.isInteger(parsed) || parsed < 1) return 1;
  return Math.min(20, parsed);
}

function formatInrAmount(num) {
  try {
    return Number(num).toLocaleString("en-IN");
  } catch (e) {
    return String(num);
  }
}

// Razorpay Checkout स्क्रिप्ट को आवश्यकता पड़ने पर ही लोड करना (ताकि पेज स्पीड तेज़ रहे)
function loadRazorpayCheckoutScript() {
  if (typeof window.Razorpay === "function") {
    return Promise.resolve(window.Razorpay);
  }
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src*="checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener("load", () => {
        if (typeof window.Razorpay === "function") resolve(window.Razorpay);
        else reject(new Error("Razorpay load failed"));
      });
      existing.addEventListener("error", () => {
        razorpayScriptPromise = null;
        reject(new Error("Razorpay script error"));
      });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => {
      if (typeof window.Razorpay === "function") {
        resolve(window.Razorpay);
      } else {
        razorpayScriptPromise = null;
        reject(new Error("Razorpay unavailable"));
      }
    };
    script.onerror = () => {
      razorpayScriptPromise = null;
      reject(new Error("Razorpay network error"));
    };
    document.head.appendChild(script);
  });

  return razorpayScriptPromise;
}

// डायरेक्ट ऑर्डर फ़ॉर्म का मूल्य बॉक्स और बटन टेक्स्ट लाइव अपडेट करना
function syncDirectOrderFormUi() {
  const summaryEl = document.getElementById("orderSummaryBox");
  const submitBtn = document.getElementById("bookOrderSubmitBtn");
  const bookEl = document.getElementById("bookSelect");
  if (!bookEl && !summaryEl && !submitBtn) return;

  const lang = getActiveSiteLang();
  const payable = getSelectedPayableBook();
  const qty = getSelectedOrderQuantity();

  if (payable) {
    const total = payable.unitPriceInr * qty;
    const totalFmt = formatInrAmount(total);
    if (summaryEl) {
      summaryEl.innerHTML =
        lang === "en"
          ? `<strong>Total Payable: ₹${totalFmt}</strong> (${qty} ${qty > 1 ? "copies" : "copy"} × ₹${payable.unitPriceInr}) • <strong>Free Pan-India Delivery</strong><br /><small style="color:var(--text-muted);">Autographed hardcover copy • Secure UPI / Card / Netbanking via Razorpay</small>`
          : `<strong>कुल देय राशि: ₹${totalFmt}</strong> (${qty} ${qty > 1 ? "प्रतियाँ" : "प्रति"} × ₹${payable.unitPriceInr}) • <strong>भारत भर में निःशुल्क डिलीवरी</strong><br /><small style="color:var(--text-muted);">लेखक के हस्ताक्षर सहित हार्डकवर प्रति • Razorpay द्वारा सुरक्षित UPI / कार्ड / नेटबैंकिंग भुगतान</small>`;
    }
    if (submitBtn && !isBookOrderSubmitting) {
      submitBtn.textContent =
        lang === "en"
          ? `Pay ₹${totalFmt} & Place Order (Razorpay)`
          : `₹${totalFmt} का सुरक्षित ऑनलाइन भुगतान करें (Razorpay)`;
    }
  } else {
    if (summaryEl) {
      summaryEl.innerHTML =
        lang === "en"
          ? `<strong>Upcoming Book — Free Pre-Release Alert</strong><br /><small style="color:var(--text-muted);">No payment is charged now. We will notify you by email as soon as this volume is published.</small>`
          : `<strong>आगामी पुस्तक — निःशुल्क प्रकाशन सूचना पंजीकरण</strong><br /><small style="color:var(--text-muted);">अभी कोई भुगतान नहीं लिया जाएगा। पुस्तक प्रकाशित होते ही आपको ईमेल द्वारा सूचित किया जाएगा।</small>`;
    }
    if (submitBtn && !isBookOrderSubmitting) {
      submitBtn.textContent =
        lang === "en"
          ? "Register for Publication Alert (Free)"
          : "प्रकाशन सूचना / अग्रिम पंजीकरण करें (निःशुल्क)";
    }
  }
}

window.syncDirectOrderFormUi = syncDirectOrderFormUi;

// डायरेक्ट पुस्तक ऑर्डर (प्रकाशित पुस्तक: सुरक्षित Razorpay भुगतान + Brevo रसीद | आगामी पुस्तक: निःशुल्क ईमेल पंजीकरण)
async function sendDirectBookOrder() {
  if (isBookOrderSubmitting) return;

  const nameEl = document.getElementById("buyerName");
  const emailEl = document.getElementById("buyerEmail");
  const phoneEl = document.getElementById("buyerPhone");
  const addressEl = document.getElementById("buyerAddress");
  const qtyEl = document.getElementById("bookQty");
  const bookEl = document.getElementById("bookSelect");
  const submitBtn = document.getElementById("bookOrderSubmitBtn");

  if (!nameEl || !phoneEl || !addressEl) return;

  const currentLang = getActiveSiteLang();
  const name = nameEl.value.trim();
  const email = emailEl ? emailEl.value.trim().toLowerCase() : "";
  const phone = normalizeIndianPhone(phoneEl.value.trim());
  const address = addressEl.value.trim();
  const qty = getSelectedOrderQuantity();
  const selectedBook =
    bookEl && bookEl.value
      ? bookEl.value
      : "शिवशक्ति त्रिदेव गाथा — ₹800 (ऑटोग्राफ हार्डकवर • निःशुल्क डिलीवरी)";
  const payable = getSelectedPayableBook();

  if (name.length < 2) {
    showFormStatusMessage(
      "bookOrderStatus",
      "error",
      currentLang === "en"
        ? "Please enter your full name."
        : "कृपया अपना पूरा नाम लिखें।"
    );
    nameEl.focus();
    return;
  }

  if (emailEl && !isValidEmailAddress(email)) {
    showFormStatusMessage(
      "bookOrderStatus",
      "error",
      currentLang === "en"
        ? "Please enter a valid email address (required for order receipt & tracking)."
        : "कृपया सही ईमेल पता लिखें (ऑर्डर रसीद और ट्रैकिंग के लिए अनिवार्य)।"
    );
    emailEl.focus();
    return;
  }

  if (!/^[6-9]\d{9}$/.test(phone)) {
    showFormStatusMessage(
      "bookOrderStatus",
      "error",
      currentLang === "en"
        ? "Please enter a valid 10-digit Indian mobile number."
        : "कृपया 10 अंकों का सही भारतीय मोबाइल नंबर लिखें।"
    );
    phoneEl.focus();
    return;
  }

  if (address.length < 10) {
    showFormStatusMessage(
      "bookOrderStatus",
      "error",
      currentLang === "en"
        ? "Please enter your complete postal address including PIN code."
        : "कृपया पिनकोड सहित पूरा डाक पता लिखें।"
    );
    addressEl.focus();
    return;
  }

  // 1) आगामी पुस्तकों (सनातन गौरव गाथा) के लिए निःशुल्क ईमेल सूचना पंजीकरण
  if (!payable) {
    const emailPayload = {
      _subject: `आगामी पुस्तक अग्रिम सूचना: ${selectedBook} (${name})`,
      "माध्यम (Mode)": "Upcoming Book Free Alert Registration",
      "पुस्तक (Book)": selectedBook,
      "नाम (Name)": name,
      "ईमेल (Email)": email || "—",
      "मोबाइल नंबर (Phone)": phone,
      "प्रतियाँ (Quantity)": `${qty} प्रति`,
      "पूरा पता (Address)": address
    };

    isBookOrderSubmitting = true;
    showFormStatusMessage("bookOrderStatus", "", "");
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent =
        currentLang === "en" ? "Registering..." : "पंजीकरण भेजा जा रहा है...";
    }

    try {
      const res = await sendViaFormSubmit(EMAILS.booking, emailPayload);
      if (!res.ok) throw new Error("Network error");
      try {
        const data = await res.json();
        if (data && (data.success === false || data.success === "false")) {
          throw new Error("Submission failed");
        }
      } catch (parseErr) {
        if (parseErr && parseErr.message === "Submission failed") throw parseErr;
      }

      nameEl.value = "";
      if (emailEl) emailEl.value = "";
      phoneEl.value = "";
      addressEl.value = "";
      if (qtyEl) qtyEl.selectedIndex = 0;

      showFormStatusMessage(
        "bookOrderStatus",
        "success",
        currentLang === "en"
          ? "✓ Thank you! Your free pre-release alert request has been saved at booking@manasmanuj.in. We will notify you as soon as this book is published."
          : "✓ धन्यवाद! आगामी पुस्तक के लिए आपका निःशुल्क सूचना पंजीकरण booking@manasmanuj.in पर दर्ज हो गया है। प्रकाशन होते ही आपको सूचित किया जाएगा।"
      );
    } catch (err) {
      showFormStatusMessage(
        "bookOrderStatus",
        "error",
        currentLang === "en"
          ? "Could not submit your request right now. Please try again or email booking@manasmanuj.in."
          : "अभी पंजीकरण भेजने में तकनीकी दिक्कत आई। कृपया दोबारा प्रयास करें या booking@manasmanuj.in पर ईमेल करें।"
      );
    } finally {
      isBookOrderSubmitting = false;
      if (submitBtn) submitBtn.disabled = false;
      syncDirectOrderFormUi();
    }
    return;
  }

  // 2) प्रकाशित पुस्तक (शिवशक्ति त्रिदेव गाथा — ₹800) के लिए सुरक्षित Razorpay चेकआउट
  isBookOrderSubmitting = true;
  showFormStatusMessage("bookOrderStatus", "", "");
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent =
      currentLang === "en"
        ? "Preparing secure checkout..."
        : "सुरक्षित पेमेंट विंडो तैयार हो रही है...";
  }

  const resetCheckoutLock = () => {
    isBookOrderSubmitting = false;
    if (submitBtn) submitBtn.disabled = false;
    syncDirectOrderFormUi();
  };

  try {
    const [orderRes, RazorpayCtor] = await Promise.all([
      fetch("/api/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookKey: payable.key,
          quantity: qty,
          name,
          email,
          phone,
          address
        })
      }),
      loadRazorpayCheckoutScript()
    ]);

    const orderData = await orderRes.json().catch(() => ({}));
    if (!orderRes.ok || !orderData.ok || !orderData.orderId || !orderData.keyId) {
      throw new Error(
        orderData.error ||
          (currentLang === "en"
            ? "Could not initiate payment order. Please try again."
            : "पेमेंट ऑर्डर शुरू करने में समस्या आई। कृपया पुनः प्रयास करें।")
      );
    }

    let paymentHandled = false;

    const rzpOptions = {
      key: orderData.keyId,
      amount: orderData.amount,
      currency: orderData.currency || "INR",
      name: "मानस मनुज (Manas Manuj)",
      description:
        currentLang === "en"
          ? `${orderData.bookTitleEn || payable.labelEn} × ${orderData.quantity}`
          : `${orderData.bookTitle || payable.labelHi} × ${orderData.quantity}`,
      image: "https://manasmanuj.in/images/logo.png",
      order_id: orderData.orderId,
      prefill: {
        name,
        email,
        contact: phone
      },
      notes: {
        book: payable.key,
        quantity: String(orderData.quantity)
      },
      theme: {
        color: "#5E1419"
      },
      modal: {
        ondismiss: function () {
          if (!paymentHandled) {
            resetCheckoutLock();
            showFormStatusMessage(
              "bookOrderStatus",
              "error",
              currentLang === "en"
                ? "Payment window was closed before completion. No amount was charged — you may try again anytime."
                : "भुगतान पूरा होने से पहले विंडो बंद कर दी गई। कोई राशि नहीं कटी है—आप पुनः प्रयास कर सकते हैं।"
            );
          }
        }
      },
      handler: async function (response) {
        paymentHandled = true;
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent =
            currentLang === "en"
              ? "Verifying payment..."
              : "भुगतान सत्यापित किया जा रहा है...";
        }

        try {
          const verifyRes = await fetch("/api/verify-payment", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              orderDetails: {
                name,
                email,
                phone,
                address,
                quantity: orderData.quantity,
                totalInr: orderData.totalInr,
                bookTitle: orderData.bookTitle || payable.labelHi
              }
            })
          });

          const verifyData = await verifyRes.json().catch(() => ({}));
          if (!verifyRes.ok || !verifyData.ok || !verifyData.verified) {
            throw new Error(
              verifyData.error ||
                (currentLang === "en"
                  ? "Payment verification failed. Please email booking@manasmanuj.in with your Payment ID."
                  : "भुगतान सत्यापन में समस्या आई। कृपया अपनी Payment ID के साथ booking@manasmanuj.in पर ईमेल करें।")
            );
          }

          nameEl.value = "";
          if (emailEl) emailEl.value = "";
          phoneEl.value = "";
          addressEl.value = "";
          if (qtyEl) qtyEl.selectedIndex = 0;

          const testTag = verifyData.isTestMode
            ? currentLang === "en"
              ? " [TEST MODE]"
              : " [TEST MODE — परीक्षण भुगतान]"
            : "";

          showFormStatusMessage(
            "bookOrderStatus",
            "success",
            currentLang === "en"
              ? `✓ Payment Verified & Order Confirmed!${testTag} Paid ₹${formatInrAmount(verifyData.totalInr)} | Order ID: ${verifyData.orderId} | Payment ID: ${verifyData.paymentId}. Confirmation receipt has been sent to ${email} and booking@manasmanuj.in.`
              : `✓ भुगतान सत्यापित व ऑर्डर कन्फ़र्म हो गया है!${testTag} प्राप्त राशि: ₹${formatInrAmount(verifyData.totalInr)} | Order ID: ${verifyData.orderId} | Payment ID: ${verifyData.paymentId}। आपकी रसीद ${email} और booking@manasmanuj.in पर भेज दी गई है।`
          );
        } catch (verifyErr) {
          showFormStatusMessage(
            "bookOrderStatus",
            "error",
            (verifyErr && verifyErr.message) ||
              (currentLang === "en"
                ? `Payment received (${response.razorpay_payment_id}), but verification timed out. Please email booking@manasmanuj.in with this Payment ID.`
                : `भुगतान प्राप्त हुआ (${response.razorpay_payment_id}), पर सत्यापन में त्रुटि आई। कृपया इस Payment ID के साथ booking@manasmanuj.in पर ईमेल करें।`)
          );
        } finally {
          resetCheckoutLock();
        }
      }
    };

    const rzp = new RazorpayCtor(rzpOptions);
    rzp.on("payment.failed", function (failResp) {
      paymentHandled = true;
      const reason =
        failResp && failResp.error && failResp.error.description
          ? failResp.error.description
          : "";
      showFormStatusMessage(
        "bookOrderStatus",
        "error",
        currentLang === "en"
          ? `Payment failed${reason ? ": " + reason : ""}. Please try again or use another payment method.`
          : `भुगतान असफल रहा${reason ? ": " + reason : ""}। कृपया पुनः प्रयास करें या कोई अन्य भुगतान माध्यम चुनें।`
      );
      resetCheckoutLock();
    });

    rzp.open();
  } catch (err) {
    showFormStatusMessage(
      "bookOrderStatus",
      "error",
      (err && err.message) ||
        (currentLang === "en"
          ? "Could not open payment gateway right now. Please check your internet and try again."
          : "अभी पेमेंट गेटवे खुलने में दिक्कत आई। कृपया इंटरनेट जाँच कर पुनः प्रयास करें।")
    );
    resetCheckoutLock();
  }
}

// सामान्य संपर्क फॉर्म (केवल Email — सीधे संबंधित कस्टम Zoho इनबॉक्स पर)
async function sendContactMessage() {
  if (isContactSubmitting) return;

  const nameEl = document.getElementById("visitorName");
  const topicEl = document.getElementById("visitorTopic");
  const messageEl = document.getElementById("visitorMessage");

  if (!nameEl || !topicEl || !messageEl) return;

  const name = nameEl.value.trim();
  const topic = topicEl.value;
  const message = messageEl.value.trim();
  const currentLang = getActiveSiteLang();

  if (!name || !message) {
    showFormStatusMessage(
      "contactStatus",
      "error",
      currentLang === "en"
        ? "Please enter your name and message."
        : "कृपया अपना नाम और संदेश अवश्य लिखें।"
    );
    return;
  }

  const targetEmail = getTargetEmail(topic);
  const emailPayload = {
    _subject: `वेबसाइट संदेश: ${topic} - ${name}`,
    "माध्यम (Mode)": "Website Contact Form (Email)",
    "नाम (Name)": name,
    "विषय (Topic)": topic,
    "संदेश (Message)": message
  };

  isContactSubmitting = true;
  showFormStatusMessage("contactStatus", "", "");

  try {
    const res = await sendViaFormSubmit(targetEmail, emailPayload);
    if (!res.ok) throw new Error("Network error");
    try {
      const data = await res.json();
      if (data && (data.success === false || data.success === "false")) {
        throw new Error("Submission failed");
      }
    } catch (parseErr) {
      if (parseErr && parseErr.message === "Submission failed") throw parseErr;
    }

    nameEl.value = "";
    messageEl.value = "";
    if (topicEl) topicEl.selectedIndex = 0;

    showFormStatusMessage(
      "contactStatus",
      "success",
      currentLang === "en"
        ? `✓ Thank you! Your message has been sent successfully to ${targetEmail}.`
        : `✓ धन्यवाद! आपका संदेश सफलतापूर्वक ${targetEmail} पर भेज दिया गया है।`
    );
  } catch (err) {
    showFormStatusMessage(
      "contactStatus",
      "error",
      currentLang === "en"
        ? `Could not send message right now. Please try again or email directly at ${targetEmail}.`
        : `अभी संदेश भेजने में दिक्कत आई। कृपया दोबारा प्रयास करें या सीधे ${targetEmail} पर ईमेल करें।`
    );
  } finally {
    isContactSubmitting = false;
  }
}

// ब्राउज़र / Google Translate सक्रिय होने की पहचान (ब्रैकेट शब्द ऑटो-हाइड करने के लिए)
function syncBrowserTranslationState() {
  const htmlEl = document.documentElement;
  const isBrowserTranslated =
    htmlEl.classList.contains("translated-ltr") ||
    htmlEl.classList.contains("translated-rtl");

  htmlEl.classList.toggle("page-auto-translated", isBrowserTranslated);
}

// भाषा बदलने का कोड (Hindi / English — स्थायी /en/articles/ स्मार्ट स्विच सहित)
function setLanguage(lang, opts) {
  const safeLang = lang === "en" ? "en" : "hi";
  const allowRedirect = !opts || opts.allowRedirect !== false;
  const htmlEl = document.documentElement;
  const isStaticEn = htmlEl.getAttribute("data-static-en") === "1";
  const altEn = (htmlEl.getAttribute("data-alt-en") || "").trim();
  const altHi = (htmlEl.getAttribute("data-alt-hi") || "").trim();

  if (allowRedirect) {
    if (safeLang === "en" && !isStaticEn && altEn) {
      localStorage.setItem("siteLang", "en");
      window.location.href = altEn;
      return;
    }
    if (safeLang === "hi" && isStaticEn && altHi) {
      localStorage.setItem("siteLang", "hi");
      window.location.href = altHi;
      return;
    }
  }

  document.querySelectorAll("[data-hi]").forEach((el) => {
    const text = el.getAttribute(`data-${safeLang}`);
    if (text !== null) {
      el.innerHTML = text;
    }
  });

  document.querySelectorAll("[data-placeholder-hi]").forEach((el) => {
    const ph = el.getAttribute(`data-placeholder-${safeLang}`);
    if (ph !== null) {
      el.setAttribute("placeholder", ph);
    }
  });

  const btnHi = document.getElementById("btn-hi");
  const btnEn = document.getElementById("btn-en");
  if (btnHi) btnHi.classList.toggle("active", safeLang === "hi");
  if (btnEn) btnEn.classList.toggle("active", safeLang === "en");

  htmlEl.setAttribute("data-site-lang", safeLang);
  if (!htmlEl.classList.contains("translated-ltr") && !htmlEl.classList.contains("translated-rtl")) {
    htmlEl.lang = safeLang;
  }

  if (!opts || opts.save !== false) {
    localStorage.setItem("siteLang", safeLang);
  }
  syncBrowserTranslationState();
  syncDirectOrderFormUi();
}

// डायनामिक कार्ड्स लोड होने के बाद सहेजी गई भाषा लागू करने का हेल्पर
function applySavedLanguage() {
  const isStaticEn = document.documentElement.getAttribute("data-static-en") === "1";
  if (isStaticEn) {
    setLanguage("en", { allowRedirect: false, save: false });
    return;
  }
  const savedLang = localStorage.getItem("siteLang") || "hi";
  setLanguage(savedLang, { allowRedirect: false, save: false });
}

// पेज लोड होने पर सहेजी गई भाषा, स्मार्ट रीडायरेक्ट, ट्रांसलेशन ऑब्ज़र्वर और मोबाइल मेनू सेट करना
window.addEventListener("DOMContentLoaded", () => {
  const htmlEl = document.documentElement;
  const isStaticEn = htmlEl.getAttribute("data-static-en") === "1";
  const altEn = (htmlEl.getAttribute("data-alt-en") || "").trim();
  const altHi = (htmlEl.getAttribute("data-alt-hi") || "").trim();
  const savedLang = localStorage.getItem("siteLang") || "hi";

  const isIndividualHindiArticle =
    !isStaticEn &&
    altEn &&
    altEn.indexOf("/en/articles/") === 0 &&
    altEn !== "/en/articles/";

  if (isStaticEn) {
    setLanguage("en", { allowRedirect: false, save: false });
  } else if (savedLang === "en" && isIndividualHindiArticle) {
    window.location.replace(altEn);
    return;
  } else if (savedLang !== "hi") {
    setLanguage(savedLang, { allowRedirect: false, save: false });
  } else {
    htmlEl.setAttribute("data-site-lang", "hi");
    syncBrowserTranslationState();
    syncDirectOrderFormUi();
  }

  const bookEl = document.getElementById("bookSelect");
  const qtyEl = document.getElementById("bookQty");
  if (bookEl) bookEl.addEventListener("change", syncDirectOrderFormUi);
  if (qtyEl) qtyEl.addEventListener("change", syncDirectOrderFormUi);

  document.addEventListener("click", (e) => {
    const link = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!link) return;
    const href = (link.getAttribute("href") || "").trim();
    if (altHi && href === altHi) {
      localStorage.setItem("siteLang", "hi");
    } else if (altEn && href === altEn) {
      localStorage.setItem("siteLang", "en");
    }
  });

  const htmlObserver = new MutationObserver(() => {
    syncBrowserTranslationState();
  });
  htmlObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"]
  });

  const navLinks = document.querySelectorAll("#navList a");
  const navList = document.getElementById("navList");
  if (navList) {
    navLinks.forEach((link) => {
      link.addEventListener("click", () => {
        navList.classList.remove("show");
      });
    });
  }
});

/* =========================================================
   दो-पंक्ति लेख शीर्षक ऑटो-स्प्लिट एवं
   ऑटो हिंदी → अंग्रेज़ी अनुवाद (जिन लेखों का स्थायी अंग्रेज़ी पेज नहीं बना है)
   ========================================================= */
(function () {
  var CATEGORY_EN_MAP = {
    "सनातन दर्शन": "Sanatan Philosophy",
    "भारतीय ज्ञान परंपरा": "Indian Knowledge Systems",
    "साहित्यिक चिंतन": "Literary Reflections",
    "समकालीन चिंतन": "Contemporary Thought",
    "विविध": "Miscellaneous"
  };

  var runId = 0;
  var dynamicWatchTimer = null;

  function isStaticEnglishPage() {
    return document.documentElement.getAttribute("data-static-en") === "1";
  }

  function hasDevanagari(str) {
    return /[\u0900-\u097F]/.test(String(str || ""));
  }

  function toSmartTitleCase(str) {
    var minor = {
      a: 1, an: 1, the: 1, and: 1, or: 1, but: 1, nor: 1,
      of: 1, in: 1, on: 1, at: 1, to: 1, for: 1, from: 1,
      by: 1, with: 1, as: 1, into: 1, through: 1, over: 1, per: 1
    };
    var words = String(str || "").trim().split(/\s+/);
    return words.map(function (word, idx) {
      if (!word) return word;
      var lower = word.toLowerCase();
      var isEdge = idx === 0 || idx === words.length - 1;
      var prevEndsPunct = idx > 0 && /[:\-–—?!.]$/.test(words[idx - 1]);
      if (!isEdge && !prevEndsPunct && minor[lower]) {
        return lower;
      }
      return word.replace(/^([^A-Za-z]*)([A-Za-z])/, function (_, pre, ch) {
        return pre + ch.toUpperCase();
      });
    }).join(" ");
  }

  function ensureFirstCapital(str) {
    return String(str || "").replace(/^([^A-Za-z]*)([A-Za-z])/, function (_, pre, ch) {
      return pre + ch.toUpperCase();
    });
  }

  function splitTitleNode(el) {
    if (!el || el.querySelector(".title-main") || el.dataset.mmTitleChecked === "1") return;
    if (el.hasAttribute("data-hi") || el.hasAttribute("data-en")) return;
    if (el.closest(".article-book-cta, .about-bio, .quick-profile, .article-body, header, footer")) return;

    var target = el;
    if (el.children.length === 1 && el.firstElementChild.tagName === "A") {
      target = el.firstElementChild;
    } else if (el.children.length > 0) {
      return;
    }

    var raw = (target.textContent || "").trim();
    if (!raw) return;
    el.dataset.mmTitleChecked = "1";

    var match = raw.match(/^([^:：]+)[:：]\s*(.+)$/);
    if (!match) return;
    var mainPart = match[1].trim();
    var subPart = match[2].trim();
    if (!mainPart || !subPart) return;

    target.textContent = "";
    var mainSpan = document.createElement("span");
    mainSpan.className = "title-main";
    mainSpan.textContent = mainPart;

    var subSpan = document.createElement("span");
    subSpan.className = "title-sub";
    subSpan.textContent = subPart;

    target.appendChild(mainSpan);
    target.appendChild(subSpan);
  }

  function formatSplitArticleTitles() {
    var directNodes = document.querySelectorAll(
      ".article-detail-title, .series-nav-title, .home-article-card h2, .home-article-card h3, .article-card h2, .article-card h3"
    );
    for (var i = 0; i < directNodes.length; i++) {
      splitTitleNode(directNodes[i]);
    }

    var isArticlesDir = window.location.pathname.indexOf("/articles") !== -1;
    var cardHeadings = document.querySelectorAll(".card h2, .card h3");
    for (var j = 0; j < cardHeadings.length; j++) {
      var h = cardHeadings[j];
      var card = h.closest(".card");
      if (!card) continue;
      if (isArticlesDir || card.querySelector('.home-article-read-link, a[href*="articles/"]')) {
        splitTitleNode(h);
      }
    }
  }

  window.formatSplitArticleTitles = formatSplitArticleTitles;

  function injectTranslateStyles() {
    if (document.getElementById("mmAutoTranslateStyles")) return;
    var st = document.createElement("style");
    st.id = "mmAutoTranslateStyles";
    st.textContent =
      '[data-site-lang="en"]:not([data-static-en="1"]) .en-bracket-term { display: none !important; }' +
      '#mmTranslateToast { position: fixed; bottom: 18px; left: 50%; transform: translateX(-50%); z-index: 99999; background: #430C10; color: #F6E6BC; border: 1.5px solid #C9A24B; padding: 8px 16px; border-radius: 999px; font-size: 0.84rem; font-weight: 600; box-shadow: 0 8px 24px rgba(0,0,0,0.28); opacity: 0; pointer-events: none; transition: opacity 0.2s ease; white-space: nowrap; }' +
      '#mmTranslateToast.show { opacity: 1; }';
    document.head.appendChild(st);
  }

  function setTranslateToast(text) {
    injectTranslateStyles();
    var el = document.getElementById("mmTranslateToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "mmTranslateToast";
      document.body.appendChild(el);
    }
    if (text) {
      el.textContent = text;
      el.classList.add("show");
    } else {
      el.classList.remove("show");
    }
  }

  function quickDictionaryTranslate(raw) {
    var t = String(raw || "").trim();
    if (CATEGORY_EN_MAP[t]) return CATEGORY_EN_MAP[t];
    var partM = t.match(/^भाग\s*(\d+)/);
    if (partM) return "Part " + partM[1];
    return null;
  }

  function splitTextChunks(text, maxLen) {
    var clean = String(text || "").replace(/\s+/g, " ").trim();
    if (!clean) return [];
    if (clean.length <= maxLen) return [clean];
    var sentences = clean.match(/[^।.!?]+[।.!?]*/g) || [clean];
    var chunks = [];
    var buf = "";
    for (var i = 0; i < sentences.length; i++) {
      var s = sentences[i].trim();
      if (!s) continue;
      if ((buf ? buf + " " + s : s).length <= maxLen) {
        buf = buf ? buf + " " + s : s;
      } else {
        if (buf) chunks.push(buf);
        if (s.length <= maxLen) {
          buf = s;
        } else {
          var words = s.split(/\s+/);
          buf = "";
          for (var w = 0; w < words.length; w++) {
            if ((buf ? buf + " " + words[w] : words[w]).length <= maxLen) {
              buf = buf ? buf + " " + words[w] : words[w];
            } else {
              if (buf) chunks.push(buf);
              buf = words[w];
            }
          }
        }
      }
    }
    if (buf) chunks.push(buf);
    return chunks;
  }

  async function translateChunkHiToEn(chunk) {
    var dictHit = quickDictionaryTranslate(chunk);
    if (dictHit) return dictHit;

    var cacheKey = "mm_en_v1_" + chunk;
    try {
      var saved = sessionStorage.getItem(cacheKey);
      if (saved) return saved;
    } catch (e) {}

    var translated = "";
    try {
      var gUrl = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=hi&tl=en&dt=t&q=" + encodeURIComponent(chunk);
      var gRes = await fetch(gUrl);
      if (gRes.ok) {
        var gData = await gRes.json();
        if (Array.isArray(gData) && Array.isArray(gData[0])) {
          translated = gData[0].map(function (seg) {
            return seg && seg[0] ? seg[0] : "";
          }).join("").trim();
        }
      }
    } catch (e1) {}

    if (!translated) {
      try {
        var mUrl = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(chunk) + "&langpair=hi|en";
        var mRes = await fetch(mUrl);
        if (mRes.ok) {
          var mData = await mRes.json();
          if (mData && mData.responseData && mData.responseData.translatedText) {
            translated = String(mData.responseData.translatedText).trim();
          }
        }
      } catch (e2) {}
    }

    if (translated) {
      try { sessionStorage.setItem(cacheKey, translated); } catch (e3) {}
      return translated;
    }
    return chunk;
  }

  async function translateLongHiToEn(text) {
    var dictHit = quickDictionaryTranslate(text);
    if (dictHit) return dictHit;
    var chunks = splitTextChunks(text, 320);
    if (!chunks.length) return text;
    var out = [];
    for (var i = 0; i < chunks.length; i++) {
      out.push(await translateChunkHiToEn(chunks[i]));
    }
    return out.join(" ");
  }

  function getCleanHindiText(el) {
    var clone = el.cloneNode(true);
    var skip = clone.querySelectorAll(".en-bracket-term, .notranslate, [translate='no']");
    for (var i = 0; i < skip.length; i++) skip[i].remove();
    return (clone.textContent || "").replace(/\s+/g, " ").trim();
  }

  function isSkippedNode(el) {
    if (!el || el.nodeType !== 1) return true;
    if (el.hasAttribute("data-en") || el.hasAttribute("data-hi")) return true;
    if (el.closest(".notranslate, [translate='no'], [data-en], [data-hi], header, footer, header nav, form, script, style, .article-verse-box, .article-poetry-body, .article-share-bar, .article-book-cta, .mm-lang-hub-tabs")) {
      return true;
    }
    return false;
  }

  function collectTranslatableTargets() {
    formatSplitArticleTitles();
    var list = [];
    var seen = new Set();
    var selector = [
      ".title-main",
      ".title-sub",
      ".article-detail-title",
      ".article-detail-card .book-badge",
      ".article-body h2",
      ".article-body h3",
      ".article-body h4",
      ".article-body p",
      ".article-body li",
      ".article-body figcaption",
      ".article-highlight-title",
      ".series-nav-title",
      "section .book-badge",
      "section h2",
      "section h3",
      "section p",
      "main .book-badge",
      "main h2",
      "main h3",
      "main p"
    ].join(", ");

    var nodes = document.querySelectorAll(selector);
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (seen.has(el) || isSkippedNode(el)) continue;
      if (el.dataset.mmTranslated === "en") continue;
      if (el.querySelector("[data-en], [data-hi], .title-main, .title-sub")) continue;
      var txt = getCleanHindiText(el);
      if (!txt || !hasDevanagari(txt)) continue;
      seen.add(el);
      list.push(el);
    }
    return list;
  }

  async function translateMetaTextNodes(myRunId) {
    var metas = document.querySelectorAll(".article-author-meta");
    for (var i = 0; i < metas.length; i++) {
      var meta = metas[i];
      var children = meta.childNodes;
      for (var c = 0; c < children.length; c++) {
        var n = children[c];
        if (n.nodeType !== 3 || !hasDevanagari(n.nodeValue)) continue;
        if (!n._mmOrigText) n._mmOrigText = n.nodeValue;
        var trimmed = n._mmOrigText.trim();
        var tr = await translateLongHiToEn(trimmed);
        if (myRunId !== runId) return;
        n.nodeValue = n._mmOrigText.replace(trimmed, tr);
      }
    }
  }

  async function translateSingleElement(el, myRunId) {
    if (myRunId !== runId) return;
    if (!el.dataset.mmOrigHtml) {
      el.dataset.mmOrigHtml = el.innerHTML;
    }

    if (el.querySelector("a")) {
      var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false);
      var textNodes = [];
      var tn;
      while ((tn = walker.nextNode())) {
        if (tn.parentElement && tn.parentElement.closest(".notranslate, [translate='no'], .en-bracket-term")) continue;
        if (hasDevanagari(tn.nodeValue)) textNodes.push(tn);
      }
      for (var t = 0; t < textNodes.length; t++) {
        var rawPart = textNodes[t].nodeValue.trim();
        if (!rawPart) continue;
        var trPart = await translateLongHiToEn(rawPart);
        if (myRunId !== runId) return;
        if (el.tagName === "H2" || el.tagName === "H3") {
          trPart = toSmartTitleCase(trPart);
        }
        textNodes[t].nodeValue = textNodes[t].nodeValue.replace(rawPart, trPart);
      }
      el.dataset.mmTranslated = "en";
      return;
    }

    if (
      el.tagName === "LI" &&
      el.firstElementChild &&
      el.firstElementChild.tagName === "STRONG" &&
      el.querySelectorAll("strong").length === 1
    ) {
      var leadTxt = getCleanHindiText(el.firstElementChild);
      var cloneLi = el.cloneNode(true);
      if (cloneLi.firstElementChild) cloneLi.firstElementChild.remove();
      var restTxt = getCleanHindiText(cloneLi);
      var trLead = leadTxt ? ensureFirstCapital(await translateLongHiToEn(leadTxt)) : "";
      var trRest = restTxt ? await translateLongHiToEn(restTxt) : "";
      if (myRunId !== runId) return;
      el.innerHTML = "";
      if (trLead) {
        var stEl = document.createElement("strong");
        stEl.textContent = trLead;
        el.appendChild(stEl);
        if (trRest) el.appendChild(document.createTextNode(" " + trRest));
      } else {
        el.textContent = trRest;
      }
      el.dataset.mmTranslated = "en";
      return;
    }

    var cleanHi = getCleanHindiText(el);
    if (!cleanHi) return;
    var enText = await translateLongHiToEn(cleanHi);
    if (myRunId !== runId) return;

    if (
      el.classList.contains("title-main") ||
      el.classList.contains("article-detail-title") ||
      el.classList.contains("series-nav-title")
    ) {
      enText = toSmartTitleCase(enText);
    } else if (
      el.classList.contains("title-sub") ||
      el.classList.contains("article-highlight-title") ||
      /^H[1-4]$/.test(el.tagName)
    ) {
      enText = ensureFirstCapital(enText);
    }

    el.textContent = enText;
    el.dataset.mmTranslated = "en";
  }

  async function translatePageToEnglish() {
    if (isStaticEnglishPage()) return;
    var myRunId = ++runId;
    document.documentElement.setAttribute("data-site-lang", "en");

    var targets = collectTranslatableTargets();
    var hasMetaHi = false;
    var metas = document.querySelectorAll(".article-author-meta");
    for (var m = 0; m < metas.length; m++) {
      if (hasDevanagari(metas[m].textContent)) hasMetaHi = true;
    }

    if (!targets.length && !hasMetaHi) return;

    setTranslateToast("Translating to English...");
    await translateMetaTextNodes(myRunId);

    var idx = 0;
    var concurrency = 4;
    async function worker() {
      while (idx < targets.length && myRunId === runId) {
        var current = targets[idx++];
        await translateSingleElement(current, myRunId);
      }
    }

    var pool = [];
    for (var p = 0; p < Math.min(concurrency, targets.length); p++) {
      pool.push(worker());
    }
    await Promise.all(pool);

    if (myRunId === runId) {
      setTranslateToast("");
    }
  }

  function restorePageToHindi() {
    if (isStaticEnglishPage()) return;
    runId++;
    setTranslateToast("");
    document.documentElement.setAttribute("data-site-lang", "hi");

    var translatedEls = document.querySelectorAll('[data-mm-translated="en"]');
    for (var i = 0; i < translatedEls.length; i++) {
      var el = translatedEls[i];
      if (el.dataset.mmOrigHtml !== undefined) {
        el.innerHTML = el.dataset.mmOrigHtml;
      }
      delete el.dataset.mmTranslated;
    }

    var metas = document.querySelectorAll(".article-author-meta");
    for (var m = 0; m < metas.length; m++) {
      var children = metas[m].childNodes;
      for (var c = 0; c < children.length; c++) {
        if (children[c].nodeType === 3 && children[c]._mmOrigText) {
          children[c].nodeValue = children[c]._mmOrigText;
        }
      }
    }
  }

  function detectActiveLang() {
    if (isStaticEnglishPage()) return "en";
    var attr = document.documentElement.getAttribute("data-site-lang");
    if (attr === "en" || attr === "hi") return attr;
    var btnEn = document.getElementById("btn-en");
    if (btnEn && btnEn.classList.contains("active")) return "en";
    try {
      var ls = localStorage.getItem("siteLang") || localStorage.getItem("lang") || localStorage.getItem("language");
      if (ls === "en") return "en";
    } catch (e) {}
    return "hi";
  }

  function syncDynamicTranslation(lang) {
    if (isStaticEnglishPage()) return;
    if (lang === "en") translatePageToEnglish();
    else restorePageToHindi();
  }

  function hookSetLanguage() {
    if (typeof window.setLanguage === "function" && !window.setLanguage._mmWrapped) {
      var origSetLanguage = window.setLanguage;
      var wrapped = function (lang) {
        var ret = origSetLanguage.apply(this, arguments);
        syncDynamicTranslation(lang);
        return ret;
      };
      wrapped._mmWrapped = true;
      window.setLanguage = wrapped;
    }
  }

  hookSetLanguage();

  window.addEventListener("DOMContentLoaded", function () {
    hookSetLanguage();
    formatSplitArticleTitles();
    setTimeout(formatSplitArticleTitles, 300);

    var btnEn = document.getElementById("btn-en");
    var btnHi = document.getElementById("btn-hi");
    if (btnEn) btnEn.addEventListener("click", function () { setTimeout(function () { syncDynamicTranslation("en"); }, 60); });
    if (btnHi) btnHi.addEventListener("click", function () { setTimeout(function () { syncDynamicTranslation("hi"); }, 60); });

    if (!isStaticEnglishPage() && detectActiveLang() === "en") {
      setTimeout(translatePageToEnglish, 150);
    }

    var mo = new MutationObserver(function () {
      formatSplitArticleTitles();
      if (isStaticEnglishPage() || detectActiveLang() !== "en") return;
      if (dynamicWatchTimer) clearTimeout(dynamicWatchTimer);
      dynamicWatchTimer = setTimeout(function () {
        if (!isStaticEnglishPage() && detectActiveLang() === "en" && collectTranslatableTargets().length > 0) {
          translatePageToEnglish();
        }
      }, 280);
    });
    if (document.body) mo.observe(document.body, { childList: true, subtree: true });
  });
})();

/* =========================================================
   पूरी वेबसाइट के लिए लाइव सर्च इंजन (हिंदी + अंग्रेज़ी + हिंग्लिश)
   ========================================================= */
(function initGlobalSiteSearch() {
  var searchIndexCache = null;
  var activeFilter = "all";

  var TYPE_LABELS = {
    article: { hi: "लेख", en: "Article" },
    book: { hi: "पुस्तक", en: "Book" },
    video: { hi: "वीडियो", en: "Video" },
    podcast: { hi: "पॉडकास्ट", en: "Podcast" },
    page: { hi: "पृष्ठ", en: "Page" }
  };

  var SUGGESTED_TAGS = [
    { hi: "शिवशक्ति", en: "Shivshakti", q: "शिवशक्ति" },
    { hi: "नवदुर्गा", en: "Navadurga", q: "नवदुर्गा" },
    { hi: "महाशून्य", en: "Mahashunya", q: "महाशून्य" },
    { hi: "त्रिदेव", en: "Tridev", q: "त्रिदेव" },
    { hi: "विज्ञान", en: "Vedic Science", q: "विज्ञान" },
    { hi: "पुस्तक", en: "Books", q: "पुस्तक" }
  ];

  function getLang() {
    return document.documentElement.getAttribute("data-site-lang") === "en" ? "en" : "hi";
  }

  function escapeHtmlSafe(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeRegExp(str) {
    return String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function highlightTokens(text, tokens) {
    var safe = escapeHtmlSafe(text);
    if (!tokens.length) return safe;
    tokens.forEach(function (tok) {
      if (tok.length < 2) return;
      try {
        var re = new RegExp("(" + escapeRegExp(tok) + ")", "gi");
        safe = safe.replace(re, "<mark>$1</mark>");
      } catch (e) {}
    });
    return safe;
  }

  function buildSnippet(item, tokens) {
    var src = item.excerpt || item.body || "";
    if (!tokens.length || !item.body) return src.slice(0, 155);

    var lowerBody = item.body.toLowerCase();
    var matchPos = -1;
    for (var i = 0; i < tokens.length; i++) {
      var idx = lowerBody.indexOf(tokens[i]);
      if (idx !== -1) {
        matchPos = idx;
        break;
      }
    }
    if (matchPos === -1) return src.slice(0, 155);

    var start = Math.max(0, matchPos - 45);
    var end = Math.min(item.body.length, matchPos + 120);
    return (start > 0 ? "…" : "") + item.body.slice(start, end).trim() + (end < item.body.length ? "…" : "");
  }

  function loadSearchIndex() {
    if (searchIndexCache) return Promise.resolve(searchIndexCache);
    return fetch("/data/search-index.json?v=" + Math.floor(Date.now() / 300000))
      .then(function (res) {
        if (!res.ok) throw new Error("Index not found");
        return res.json();
      })
      .then(function (data) {
        searchIndexCache = Array.isArray(data) ? data : (data && Array.isArray(data.items) ? data.items : []);
        return searchIndexCache;
      })
      .catch(function () {
        return fetch("/data/articles.json")
          .then(function (r) { return r.json(); })
          .then(function (d) {
            var arr = (d && Array.isArray(d.items)) ? d.items : [];
            searchIndexCache = arr.map(function (a) {
              var cleanSlug = String(a.slug || "").replace(/\.html$/i, "");
              return {
                type: "article",
                title: a.title || "",
                titleEn: a.title_en || "",
                url: "/articles/" + cleanSlug,
                category: a.category || "लेख",
                excerpt: a.excerpt || "",
                body: a.excerpt || "",
                roman: cleanSlug.replace(/-/g, " "),
                image: a.cover_image ? "/" + String(a.cover_image).replace(/^\/+/, "") : ""
              };
            });
            return searchIndexCache;
          })
          .catch(function () { return []; });
      });
  }

  function scoreItems(items, rawQuery, filterType) {
    var lang = getLang();
    var q = String(rawQuery || "").trim().toLowerCase();
    var tokens = q.split(/\s+/).filter(Boolean);

    var filtered = items.filter(function (it) {
      if (filterType === "all") return true;
      if (filterType === "media") return it.type === "video" || it.type === "podcast";
      return it.type === filterType;
    });

    if (!tokens.length) {
      var langPref = filtered.filter(function (it) {
        if (it.type !== "article") return true;
        return lang === "en" ? (it.lang === "en" || !it.enUrl) : it.lang !== "en";
      });
      return langPref.slice(0, 8);
    }

    var scored = [];
    for (var i = 0; i < filtered.length; i++) {
      var item = filtered[i];
      var titleL = (item.title || "").toLowerCase();
      var titleEnL = (item.titleEn || "").toLowerCase();
      var catL = (item.category || "").toLowerCase();
      var excL = (item.excerpt || "").toLowerCase();
      var bodyL = (item.body || "").toLowerCase();
      var romL = (item.roman || "").toLowerCase();
      var combined = titleL + " " + titleEnL + " " + catL + " " + excL + " " + bodyL + " " + romL;

      var matchedCount = 0;
      var score = 0;
      for (var t = 0; t < tokens.length; t++) {
        var tok = tokens[t];
        if (combined.indexOf(tok) === -1) continue;
        matchedCount++;
        if (titleL.indexOf(tok) !== -1 || titleEnL.indexOf(tok) !== -1) score += 12;
        if (romL.indexOf(tok) !== -1) score += 8;
        if (catL.indexOf(tok) !== -1) score += 6;
        if (excL.indexOf(tok) !== -1) score += 5;
        if (bodyL.indexOf(tok) !== -1) score += 2;
      }

      if (matchedCount > 0) {
        if (matchedCount === tokens.length) score += 20;
        if (titleL.indexOf(q) !== -1 || romL.indexOf(q) !== -1) score += 15;
        if (item.lang === lang) score += 4;
        scored.push({ item: item, score: score, allMatched: matchedCount === tokens.length });
      }
    }

    var exactAll = scored.filter(function (s) { return s.allMatched; });
    var finalPool = exactAll.length ? exactAll : scored;
    finalPool.sort(function (a, b) { return b.score - a.score; });
    return finalPool.slice(0, 20).map(function (s) { return s.item; });
  }

  function renderSearchResults(query) {
    var listEl = document.getElementById("mmSearchResults");
    var countEl = document.getElementById("mmSearchCount");
    var chipsWrap = document.getElementById("mmSearchSuggestions");
    if (!listEl) return;

    var lang = getLang();
    var trimmed = String(query || "").trim();
    var tokens = trimmed.toLowerCase().split(/\s+/).filter(Boolean);

    if (chipsWrap) chipsWrap.style.display = trimmed ? "none" : "flex";

    loadSearchIndex().then(function (items) {
      var results = scoreItems(items, trimmed, activeFilter);

      if (countEl) {
        if (!trimmed) {
          countEl.textContent = lang === "en" ? "Latest & Popular Content" : "नवीनतम एवं प्रमुख सामग्री";
        } else {
          countEl.textContent = lang === "en"
            ? (results.length + " result(s) found")
            : (results.length + " परिणाम मिले");
        }
      }

      if (!results.length) {
        listEl.innerHTML =
          '<div class="mm-search-empty">' +
            (lang === "en"
              ? 'No matching content found. Try searching in Hindi or simpler keywords like <strong>Navadurga</strong>, <strong>Tridev</strong>, or <strong>Science</strong>.'
              : 'इस शब्द से मिलता कोई लेख या पृष्ठ नहीं मिला। कृपया सरल शब्द लिखें—जैसे <strong>शिवशक्ति</strong>, <strong>नवदुर्गा</strong>, <strong>महाशून्य</strong> या <strong>पुस्तक</strong>।') +
          '</div>';
        return;
      }

      listEl.innerHTML = results.map(function (item) {
        var typeInfo = TYPE_LABELS[item.type] || TYPE_LABELS.article;
        var badgeTxt = lang === "en" ? typeInfo.en : (item.category || typeInfo.hi);
        var displayTitle = (lang === "en" && item.titleEn) ? item.titleEn : item.title;
        var snippet = buildSnippet(item, tokens);
        var thumb = item.image
          ? '<img src="' + escapeHtmlSafe(item.image) + '" alt="' + escapeHtmlSafe(displayTitle) + '" class="mm-search-thumb" loading="lazy" />'
          : '';

        return (
          '<a href="' + escapeHtmlSafe(item.url) + '" class="mm-search-result-item">' +
            thumb +
            '<div class="mm-search-result-text">' +
              '<span class="mm-search-type-pill">' + escapeHtmlSafe(badgeTxt) + '</span>' +
              '<div class="mm-search-result-title">' + highlightTokens(displayTitle, tokens) + '</div>' +
              (snippet ? '<p class="mm-search-result-snippet">' + highlightTokens(snippet, tokens) + '</p>' : '') +
            '</div>' +
          '</a>'
        );
      }).join("");
    });
  }

  function ensureSearchModal() {
    var overlay = document.getElementById("mmSearchOverlay");
    if (overlay) return overlay;

    var lang = getLang();
    overlay = document.createElement("div");
    overlay.id = "mmSearchOverlay";
    overlay.className = "mm-search-overlay notranslate";
    overlay.setAttribute("translate", "no");

    var chipsHtml = SUGGESTED_TAGS.map(function (t) {
      return '<button type="button" class="mm-search-chip" data-q="' + escapeHtmlSafe(t.q) + '">' + escapeHtmlSafe(lang === "en" ? t.en : t.hi) + '</button>';
    }).join("");

    overlay.innerHTML =
      '<div class="mm-search-modal" role="dialog" aria-modal="true" aria-label="वेबसाइट में खोजें">' +
        '<div class="mm-search-head">' +
          '<div class="mm-search-input-wrap">' +
            '<span class="mm-search-icon" aria-hidden="true">🔍</span>' +
            '<input type="search" id="mmSearchInput" class="mm-search-input" autocomplete="off" />' +
            '<button type="button" id="mmSearchClearBtn" class="mm-search-clear" aria-label="Clear">✕</button>' +
          '</div>' +
          '<button type="button" id="mmSearchCloseBtn" class="mm-search-close">बंद करें</button>' +
        '</div>' +
        '<div class="mm-search-tabs" id="mmSearchTabs">' +
          '<button type="button" class="mm-search-tab active" data-filter="all" data-hi="सभी" data-en="All">सभी</button>' +
          '<button type="button" class="mm-search-tab" data-filter="article" data-hi="लेख" data-en="Articles">लेख</button>' +
          '<button type="button" class="mm-search-tab" data-filter="book" data-hi="पुस्तकें" data-en="Books">पुस्तकें</button>' +
          '<button type="button" class="mm-search-tab" data-filter="media" data-hi="वीडियो/पॉडकास्ट" data-en="Videos/Podcast">वीडियो/पॉडकास्ट</button>' +
        '</div>' +
        '<div class="mm-search-suggestions" id="mmSearchSuggestions">' + chipsHtml + '</div>' +
        '<div class="mm-search-count" id="mmSearchCount"></div>' +
        '<div class="mm-search-results" id="mmSearchResults"></div>' +
      '</div>';

    document.body.appendChild(overlay);

    var input = document.getElementById("mmSearchInput");
    var closeBtn = document.getElementById("mmSearchCloseBtn");
    var clearBtn = document.getElementById("mmSearchClearBtn");
    var tabs = document.getElementById("mmSearchTabs");
    var suggestions = document.getElementById("mmSearchSuggestions");

    function closeModal() {
      overlay.classList.remove("open");
      document.body.style.overflow = "";
    }

    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) closeModal();
    });
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        input.value = "";
        clearBtn.style.display = "none";
        renderSearchResults("");
        input.focus();
      });
    }

    var debounceTimer = null;
    input.addEventListener("input", function () {
      clearBtn.style.display = input.value ? "inline-flex" : "none";
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(function () {
        renderSearchResults(input.value);
      }, 120);
    });

    tabs.addEventListener("click", function (e) {
      var btn = e.target.closest(".mm-search-tab");
      if (!btn) return;
      activeFilter = btn.getAttribute("data-filter") || "all";
      tabs.querySelectorAll(".mm-search-tab").forEach(function (b) {
        b.classList.toggle("active", b === btn);
      });
      renderSearchResults(input.value);
    });

    suggestions.addEventListener("click", function (e) {
      var chip = e.target.closest(".mm-search-chip");
      if (!chip) return;
      input.value = chip.getAttribute("data-q") || "";
      clearBtn.style.display = "inline-flex";
      renderSearchResults(input.value);
      input.focus();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && overlay.classList.contains("open")) {
        closeModal();
      }
    });

    return overlay;
  }

  function openSiteSearch(initialQuery) {
    var overlay = ensureSearchModal();
    var lang = getLang();
    var input = document.getElementById("mmSearchInput");
    var closeBtn = document.getElementById("mmSearchCloseBtn");
    var clearBtn = document.getElementById("mmSearchClearBtn");

    input.placeholder = lang === "en"
      ? "Search articles, books, Shlokas, or topics..."
      : "लेख, पुस्तक, श्लोक या विषय खोजें (हिंदी / English)...";
    if (closeBtn) closeBtn.textContent = lang === "en" ? "Close" : "बंद करें";

    overlay.querySelectorAll(".mm-search-tab").forEach(function (b) {
      b.textContent = lang === "en" ? b.getAttribute("data-en") : b.getAttribute("data-hi");
    });

    overlay.classList.add("open");
    document.body.style.overflow = "hidden";

    if (typeof initialQuery === "string") {
      input.value = initialQuery;
    }
    if (clearBtn) clearBtn.style.display = input.value ? "inline-flex" : "none";

    renderSearchResults(input.value);
    setTimeout(function () { input.focus(); }, 40);
  }

  window.openSiteSearch = openSiteSearch;

  function injectHeaderSearchButton() {
    var navContainer = document.querySelector("header .nav-container");
    if (!navContainer) return;

    var existing = document.getElementById("mmSiteSearchBtn");
    if (existing) {
      existing.textContent = getLang() === "en" ? "🔍 Search" : "🔍 खोजें";
      if (!existing.getAttribute("onclick") && !existing.dataset.mmBound) {
        existing.dataset.mmBound = "1";
        existing.addEventListener("click", function () { openSiteSearch(); });
      }
      return;
    }

    var btn = document.createElement("button");
    btn.type = "button";
    btn.id = "mmSiteSearchBtn";
    btn.className = "mm-search-open-btn";
    btn.setAttribute("aria-label", "वेबसाइट में खोजें");
    btn.setAttribute("data-hi", "🔍 खोजें");
    btn.setAttribute("data-en", "🔍 Search");
    btn.dataset.mmBound = "1";
    btn.textContent = getLang() === "en" ? "🔍 Search" : "🔍 खोजें";
    btn.addEventListener("click", function () { openSiteSearch(); });

    var langSwitch = navContainer.querySelector(".lang-switch");
    if (langSwitch && langSwitch.parentElement === navContainer) {
      langSwitch.insertAdjacentElement("afterend", btn);
    } else {
      navContainer.appendChild(btn);
    }
  }

  window.addEventListener("DOMContentLoaded", function () {
    injectHeaderSearchButton();

    document.addEventListener("keydown", function (e) {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      var tag = (document.activeElement && document.activeElement.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      e.preventDefault();
      openSiteSearch();
    });

    try {
      var params = new URLSearchParams(window.location.search);
      var qParam = (params.get("q") || "").trim();
      if (qParam) {
        setTimeout(function () { openSiteSearch(qParam); }, 180);
      }
    } catch (e) {}
  });
})();
