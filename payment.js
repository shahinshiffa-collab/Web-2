/* ==========================================================================
   CampusPay INR — Realistic Simulated Indian Payment Gateway Engine
   Built for CampusPulse (SRM TRP Engineering College)
   Supports: UPI QR/App/VPA, 3D Card (Luhn + 3DS 2.0 OTP), Netbanking, Wallets
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_TXNS = "cp_transactions_v3";
  const STORAGE_WALLET = "cp_wallet_balance_v3";
  const DEFAULT_WALLET_BALANCE = 2500;

  const PROMO_CODES = {
    SRM20: { type: "percent", value: 20, label: "20% SRM Student Discount" },
    SDG95: { type: "flat", value: 50, label: "₹50 SDG 9.5 Innovation Grant" },
    FREE100: { type: "percent", value: 100, label: "100% Campus Scholarship Waiver" }
  };

  const VPA_BANKS = {
    okhdfcbank: "HDFC Bank",
    oksbi: "State Bank of India",
    okaxis: "Axis Bank",
    okicici: "ICICI Bank",
    ybl: "YES Bank (PhonePe)",
    ibl: "ICICI Bank (PhonePe)",
    axl: "Axis Bank (PhonePe)",
    paytm: "Paytm Payments Bank",
    upi: "NPCI BHIM UPI",
    apl: "Axis Bank (Amazon Pay)"
  };

  const BANK_SMS_SENDERS = {
    "State Bank of India (SBI)": "AD-SBICRD",
    "HDFC Bank": "VM-HDFCBK",
    "ICICI Bank": "AX-ICICIB",
    "Axis Bank": "VK-AXISBK",
    "Kotak Mahindra Bank": "VM-KOTAKB",
    "Indian Bank": "AD-INDBNK",
    "Canara Bank": "VM-CANBNK",
    "Punjab National Bank (PNB)": "AD-PNBSMS",
    "Bank of Baroda": "VM-BOBTXN",
    "Indian Overseas Bank (IOB)": "AD-IOBBNK",
    "Federal Bank": "VM-FEDBNK",
    "IDFC FIRST Bank": "AX-IDFCFB"
  };

  const TEST_CARDS = {
    visa: { number: "4242 4242 4242 4242", expiry: "12/28", cvv: "424", holder: "SHAHIN SHIFFA" },
    rupay: { number: "6070 9311 2233 4459", expiry: "08/29", cvv: "814", holder: "SHAHIN SHIFFA" },
    mastercard: { number: "5555 5555 5555 4444", expiry: "06/28", cvv: "512", holder: "SHAHIN SHIFFA" },
    decline: { number: "4000 0000 0000 0002", expiry: "11/27", cvv: "999", holder: "TEST DECLINE CARD" }
  };

  // Safe localStorage helpers
  function readStore(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw !== null ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeStore(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors
    }
  }

  // Format Indian Rupees (e.g., ₹1,249.00)
  function formatINR(amount) {
    const num = Math.max(0, Number(amount) || 0);
    return "₹" + num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  // Generate realistic Indian IDs
  function generateOrderId() {
    const rand = Math.floor(100000 + Math.random() * 900000);
    return `ORD-SRM26-${rand}`;
  }

  function generatePayId(prefix = "pay") {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789abcdefghjkmnpqrstuvwxyz";
    let out = `${prefix}_SRM26`;
    for (let i = 0; i < 10; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }

  function generateRRN() {
    let rrn = "6336";
    for (let i = 0; i < 8; i++) rrn += Math.floor(Math.random() * 10);
    return rrn;
  }

  function formatISTDate(dateObj = new Date()) {
    return dateObj.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true
    });
  }

  // Subtle Web Audio API chime (Apple Pay / UPI confirmation feel)
  function playTone(type) {
    if (!state.soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      if (type === "success") {
        [587.33, 880, 1174.66].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + idx * 0.085);
          gain.gain.setValueAtTime(0.001, now + idx * 0.085);
          gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.085 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.085 + 0.36);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.085);
          osc.stop(now + idx * 0.085 + 0.4);
        });
      } else {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(160, now + 0.25);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.32);
      }
    } catch {
      // AudioContext blocked or unavailable
    }
  }

  // Deterministic 25x25 Authentic UPI QR SVG Generator (100% Offline)
  function generateUpiQrSVG(payloadStr) {
    const size = 25;
    const grid = Array.from({ length: size }, () => Array(size).fill(false));
    const reserved = Array.from({ length: size }, () => Array(size).fill(false));

    function drawFinder(r0, c0) {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = r0 + r;
          const cc = c0 + c;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
          reserved[rr][cc] = true;
          const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          grid[rr][cc] = inOuter && (onBorder || inCenter);
        }
      }
    }

    // 3 Finder patterns
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment pattern (bottom-right)
    for (let r = 16; r <= 20; r++) {
      for (let c = 16; c <= 20; c++) {
        reserved[r][c] = true;
        const onEdge = r === 16 || r === 20 || c === 16 || c === 20;
        const center = r === 18 && c === 18;
        grid[r][c] = onEdge || center;
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      reserved[6][i] = true;
      reserved[i][6] = true;
      grid[6][i] = i % 2 === 0;
      grid[i][6] = i % 2 === 0;
    }

    // Center quiet zone for UPI badge
    for (let r = 10; r <= 14; r++) {
      for (let c = 10; c <= 14; c++) {
        reserved[r][c] = true;
        grid[r][c] = false;
      }
    }

    // Seed PRNG from payload string (FNV-1a)
    let hash = 2166136261;
    for (let i = 0; i < payloadStr.length; i++) {
      hash ^= payloadStr.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (reserved[r][c]) continue;
        hash ^= (r * 31 + c * 17);
        hash = Math.imul(hash, 16777619);
        grid[r][c] = ((hash >>> 0) % 100) < 52;
      }
    }

    const cell = 4;
    const totalPx = size * cell;
    let rects = "";
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c]) {
          rects += `<rect x="${c * cell}" y="${r * cell}" width="${cell}" height="${cell}" rx="0.7" fill="#111827"/>`;
        }
      }
    }

    return `
      <svg viewBox="0 0 ${totalPx} ${totalPx}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Dynamic UPI QR Code">
        <rect width="${totalPx}" height="${totalPx}" fill="#ffffff"/>
        ${rects}
        <rect x="38" y="40" width="24" height="20" rx="4" fill="#ffffff" stroke="#111827" stroke-width="1.2"/>
        <text x="50" y="53" text-anchor="middle" font-family="Inter,sans-serif" font-size="8.5" font-weight="800" fill="#5e0b24">UPI</text>
      </svg>`;
  }

  // Strict Luhn validation
  function isValidLuhn(digits) {
    if (!/^\d{13,19}$/.test(digits)) return false;
    let sum = 0;
    let shouldDouble = false;
    for (let i = digits.length - 1; i >= 0; i--) {
      let d = parseInt(digits[i], 10);
      if (shouldDouble) {
        d *= 2;
        if (d > 9) d -= 9;
      }
      sum += d;
      shouldDouble = !shouldDouble;
    }
    return sum % 10 === 0;
  }

  // Detect Indian + Global Card Networks
  function detectCardNetwork(digits) {
    if (!digits) return { name: "CARD", cls: "", bank: "HDFC Bank", cvvLen: 3 };
    if (/^(60|6521|6522|81|82|508)/.test(digits)) {
      return { name: "RuPay", cls: "net-rupay", bank: "State Bank of India (SBI)", cvvLen: 3 };
    }
    if (/^4/.test(digits)) {
      return { name: "VISA", cls: "net-visa", bank: "HDFC Bank", cvvLen: 3 };
    }
    if (/^(5[1-5]|222[1-9]|22[3-9]|2[3-6]|27[01]|2720)/.test(digits)) {
      return { name: "MASTERCARD", cls: "net-mastercard", bank: "ICICI Bank", cvvLen: 3 };
    }
    if (/^3[47]/.test(digits)) {
      return { name: "AMEX", cls: "net-amex", bank: "American Express India", cvvLen: 4 };
    }
    return { name: "CARD", cls: "", bank: "Axis Bank", cvvLen: 3 };
  }

  // Gateway Internal State
  const state = {
    transactions: readStore(STORAGE_TXNS, []),
    walletBalance: readStore(STORAGE_WALLET, DEFAULT_WALLET_BALANCE),
    currentOrder: null,
    onSuccess: null,
    activeTab: "upi",
    selectedBank: "State Bank of India (SBI)",
    selectedWallet: "campus",
    appliedPromo: null,
    demoOutcome: "success",
    soundEnabled: true,
    verifiedVpa: null,
    activeOtp: null,
    otpAttempts: 3,
    pendingPaymentMeta: null,
    upiPinBuffer: "",
    sessionTimerId: null,
    qrTimerId: null,
    resendTimerId: null,
    lastReceiptTxn: null,
    lastReceiptOptions: {}
  };

  let gatewayModal = null;
  let receiptModal = null;
  let initialized = false;

  // Compute totals cleanly
  function getTotals() {
    const base = state.currentOrder ? Number(state.currentOrder.amount) || 0 : 0;
    let discount = 0;
    if (state.appliedPromo && PROMO_CODES[state.appliedPromo]) {
      const p = PROMO_CODES[state.appliedPromo];
      discount = p.type === "percent" ? (base * p.value) / 100 : Math.min(base, p.value);
    }
    const total = Math.max(0, Math.round((base - discount) * 100) / 100);
    const gstIncluded = Math.round((total - total / 1.18) * 100) / 100;
    return { base, discount: Math.round(discount * 100) / 100, total, gstIncluded };
  }

  function updateAmountsUI() {
    const { base, discount, total, gstIncluded } = getTotals();
    document.getElementById("pgBaseAmount").textContent = formatINR(base);
    document.getElementById("pgGstAmount").textContent = formatINR(gstIncluded);
    document.getElementById("pgTotalAmount").textContent = formatINR(total);
    document.getElementById("pgWalletBalanceDisplay").textContent = formatINR(state.walletBalance);

    const discRow = document.getElementById("pgDiscountRow");
    if (discount > 0 && state.appliedPromo) {
      discRow.classList.remove("d-none");
      document.getElementById("pgAppliedCode").textContent = state.appliedPromo;
      document.getElementById("pgDiscountAmount").textContent = "-" + formatINR(discount);
    } else {
      discRow.classList.add("d-none");
    }

    document.querySelectorAll(".pg-btn-amt").forEach((el) => {
      el.textContent = formatINR(total);
    });

    // Refresh Dynamic UPI QR code with exact updated INR amount
    const orderId = state.currentOrder ? state.currentOrder.orderId : "ORD-SRM26";
    const upiUri = `upi://pay?pa=campuspulse@srmtrp&pn=SRM%20TRP%20CampusPulse&am=${total.toFixed(2)}&cu=INR&tr=${orderId}`;
    document.getElementById("pgQrSvgWrap").innerHTML = generateUpiQrSVG(upiUri);

    // Handle ₹0 waiver state
    const waiverPanel = document.getElementById("pgZeroWaiverPanel");
    const methodTabs = document.querySelector(".pg-method-tabs");
    const panes = document.querySelectorAll(".pg-tab-pane");
    if (total === 0) {
      waiverPanel.classList.remove("d-none");
      methodTabs.classList.add("d-none");
      panes.forEach((p) => p.classList.add("d-none"));
    } else {
      waiverPanel.classList.add("d-none");
      methodTabs.classList.remove("d-none");
      switchMethodTab(state.activeTab);
    }
  }

  function switchStage(stageId, heading, subheading) {
    document.querySelectorAll(".pg-stage-view").forEach((el) => el.classList.remove("active"));
    const target = document.getElementById(stageId);
    if (target) target.classList.add("active");
    if (heading) document.getElementById("pgRightHeading").textContent = heading;
    if (subheading !== undefined) document.getElementById("pgRightSubheading").textContent = subheading;
  }

  function switchMethodTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll("[data-pg-tab]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.pgTab === tabName);
    });
    if (getTotals().total === 0) return;
    document.querySelectorAll(".pg-tab-pane").forEach((pane) => pane.classList.add("d-none"));
    const activePane = document.getElementById(`pgTab-${tabName}`);
    if (activePane) activePane.classList.remove("d-none");
  }

  // Countdown Timers
  function stopTimers() {
    clearInterval(state.sessionTimerId);
    clearInterval(state.qrTimerId);
    clearInterval(state.resendTimerId);
  }

  function startSessionTimers() {
    stopTimers();
    let sessionSecs = 599; // 09:59
    let qrSecs = 299; // 04:59

    const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    document.getElementById("pgSessionTimer").textContent = fmt(sessionSecs);
    document.getElementById("pgQrTimer").textContent = fmt(qrSecs);

    state.sessionTimerId = setInterval(() => {
      sessionSecs = Math.max(0, sessionSecs - 1);
      document.getElementById("pgSessionTimer").textContent = fmt(sessionSecs);
      if (sessionSecs === 0) clearInterval(state.sessionTimerId);
    }, 1000);

    state.qrTimerId = setInterval(() => {
      qrSecs = Math.max(0, qrSecs - 1);
      document.getElementById("pgQrTimer").textContent = fmt(qrSecs);
      if (qrSecs === 0) qrSecs = 299; // Auto-refresh dynamic QR cycle
    }, 1000);
  }

  // Launch 3D Secure 2.0 OTP View
  function openOtpStage(meta) {
    state.pendingPaymentMeta = meta;
    state.activeOtp = String(Math.floor(100000 + Math.random() * 900000));
    state.otpAttempts = 3;

    const { total } = getTotals();
    const bankName = meta.bank || "HDFC Bank";
    const sender = BANK_SMS_SENDERS[bankName] || "VM-HDFCBK";

    document.getElementById("pgAcsBankName").textContent = `${bankName} • 3D Secure 2.0`;
    document.getElementById("pgAcsInstrument").textContent = meta.methodDisplay;
    document.getElementById("pgSmsSender").textContent = sender;
    document.getElementById("pgSmsAmount").textContent = formatINR(total);
    document.getElementById("pgSmsOtpCode").textContent = state.activeOtp;
    document.getElementById("pgOtpError").textContent = "";

    const digits = document.querySelectorAll("#pgOtpBoxes .pg-otp-digit");
    digits.forEach((inp) => (inp.value = ""));

    switchStage("pgOtpView", "Bank 3D Secure Verification", "One-Time Password required by issuing bank");
    setTimeout(() => digits[0] && digits[0].focus(), 120);

    // Resend timer
    let resendSecs = 30;
    const resendBtn = document.getElementById("pgResendOtpBtn");
    resendBtn.disabled = true;
    resendBtn.innerHTML = `Resend OTP in <span id="pgResendTimer">${resendSecs}</span>s`;
    clearInterval(state.resendTimerId);
    state.resendTimerId = setInterval(() => {
      resendSecs--;
      const span = document.getElementById("pgResendTimer");
      if (resendSecs <= 0) {
        clearInterval(state.resendTimerId);
        resendBtn.disabled = false;
        resendBtn.textContent = "Resend OTP Now";
      } else if (span) {
        span.textContent = resendSecs;
      }
    }, 1000);
  }

  // Launch Simulated UPI PIN / Collect Screen
  function openUpiPinStage(meta) {
    state.pendingPaymentMeta = meta;
    state.upiPinBuffer = "";
    renderUpiPinDots();

    const { total } = getTotals();
    document.getElementById("pgUpiAppHeader").textContent = `${meta.upiApp || "UPI"} Collect Request`;
    document.getElementById("pgUpiPinAmt").textContent = formatINR(total);
    switchStage("pgUpiPinView", "Authorize UPI Payment", "Simulated NPCI UPI PIN screen");
  }

  function renderUpiPinDots() {
    document.querySelectorAll("#pgPinDots .pg-pin-dot").forEach((dot, idx) => {
      dot.classList.toggle("filled", idx < state.upiPinBuffer.length);
    });
  }

  // Multi-Step Settlement Processor
  function runSettlement(meta) {
    state.pendingPaymentMeta = meta;
    switchStage("pgProcessingView", "Processing Payment...", "Securely communicating with payment network");

    const s1 = document.getElementById("pgStep1");
    const s2 = document.getElementById("pgStep2");
    const s3 = document.getElementById("pgStep3");
    [s1, s2, s3].forEach((el) => {
      el.classList.remove("active", "done");
      el.querySelector("i").className = "bi bi-circle";
    });

    const mark = (el, status) => {
      el.classList.remove("active", "done");
      el.classList.add(status);
      el.querySelector("i").className = status === "done" ? "bi bi-check-circle-fill" : "bi bi-arrow-repeat";
    };

    document.getElementById("pgProcTitle").textContent = "Encrypting Payment Payload...";
    mark(s1, "active");

    setTimeout(() => {
      mark(s1, "done");
      mark(s2, "active");
      document.getElementById("pgProcTitle").textContent = `Contacting ${meta.bank || "NPCI Switch"}...`;
    }, 520);

    setTimeout(() => {
      mark(s2, "done");
      mark(s3, "active");
      document.getElementById("pgProcTitle").textContent = "Capturing INR Settlement...";
    }, 1080);

    setTimeout(() => {
      // Determine outcome (respects Demo Outcome Switcher, Decline Test Card, or Campus Wallet Balance)
      const { base, discount, total, gstIncluded } = getTotals();
      let failOutcome = null;

      if (meta.forceDecline) {
        failOutcome = "declined";
      } else if (meta.walletId === "campus" && state.walletBalance < total) {
        failOutcome = "insufficient";
      } else if (state.demoOutcome !== "success" && total > 0) {
        failOutcome = state.demoOutcome;
      }

      if (failOutcome) {
        handleFailure(failOutcome, meta);
        return;
      }

      mark(s3, "done");

      // Deduct SRM Campus Wallet if selected
      if (meta.walletId === "campus" && total > 0) {
        state.walletBalance = Math.max(0, Math.round((state.walletBalance - total) * 100) / 100);
        writeStore(STORAGE_WALLET, state.walletBalance);
      }

      const txn = {
        payId: generatePayId("pay"),
        rrn: generateRRN(),
        orderId: state.currentOrder.orderId,
        type: state.currentOrder.type,
        itemId: state.currentOrder.itemId,
        itemTitle: state.currentOrder.itemTitle,
        itemSubtitle: state.currentOrder.itemSubtitle || "",
        studentName: state.currentOrder.studentName,
        regNo: state.currentOrder.regNo,
        dept: state.currentOrder.dept,
        email: state.currentOrder.email,
        baseAmount: base,
        discountAmount: discount,
        promoCode: state.appliedPromo || "",
        amount: total,
        gstIncluded,
        methodType: meta.methodType,
        methodDisplay: meta.methodDisplay,
        walletId: meta.walletId || null,
        status: "PAID",
        timestamp: formatISTDate(new Date()),
        createdAt: Date.now()
      };

      state.transactions.unshift(txn);
      writeStore(STORAGE_TXNS, state.transactions);

      playTone("success");
      stopTimers();
      gatewayModal.hide();

      const successCb = state.onSuccess;
      const orderRef = state.currentOrder;
      if (typeof successCb === "function") {
        successCb(txn);
      }

      // Open official receipt right after modal finishes hiding
      setTimeout(() => {
        openReceipt(txn.payId, {
          fresh: true,
          clubId: orderRef && orderRef.type === "club" ? orderRef.itemId : null
        });
      }, 320);
    }, 1650);
  }

  function handleFailure(codeType, meta) {
    const errors = {
      declined: {
        title: "Payment Declined by Issuing Bank",
        reason: "Your issuing bank declined this authorization request. Please try another card or use UPI.",
        code: "ERR_BANK_DECLINED"
      },
      insufficient: {
        title: "Insufficient Account Balance",
        reason: "Available balance is lower than the payable INR amount. Top up your wallet or switch payment methods.",
        code: "ERR_INSUFFICIENT_FUNDS"
      },
      timeout: {
        title: "UPI Collect Request Timed Out",
        reason: "No approval was received from the NPCI UPI server within the allowed time window.",
        code: "ERR_UPI_TIMEOUT"
      },
      invalid_otp: {
        title: "3D Secure Authentication Failed",
        reason: "Maximum invalid OTP attempts reached. For your safety, this transaction has been aborted.",
        code: "ERR_INVALID_OTP"
      }
    };

    const err = errors[codeType] || errors.declined;
    const failRef = generatePayId("fail");
    const { base, discount, total, gstIncluded } = getTotals();

    // Log failed attempt in history for realism
    const failedTxn = {
      payId: failRef,
      rrn: "N/A",
      orderId: state.currentOrder.orderId,
      type: state.currentOrder.type,
      itemId: state.currentOrder.itemId,
      itemTitle: state.currentOrder.itemTitle,
      studentName: state.currentOrder.studentName,
      regNo: state.currentOrder.regNo,
      dept: state.currentOrder.dept,
      email: state.currentOrder.email,
      baseAmount: base,
      discountAmount: discount,
      promoCode: state.appliedPromo || "",
      amount: total,
      gstIncluded,
      methodType: meta.methodType,
      methodDisplay: meta.methodDisplay,
      status: "FAILED",
      errorCode: err.code,
      timestamp: formatISTDate(new Date()),
      createdAt: Date.now()
    };
    state.transactions.unshift(failedTxn);
    writeStore(STORAGE_TXNS, state.transactions);

    document.getElementById("pgFailTitle").textContent = err.title;
    document.getElementById("pgFailReason").textContent = err.reason;
    document.getElementById("pgFailCode").textContent = err.code;
    document.getElementById("pgFailRef").textContent = failRef;

    playTone("fail");
    switchStage("pgFailedView", "Transaction Unsuccessful", "No funds were captured");
    if (typeof window.onCampusPayLedgerUpdated === "function") {
      window.onCampusPayLedgerUpdated();
    }
  }

  // Open Official Receipt Modal
  function openReceipt(payId, options = {}) {
    const txn = state.transactions.find((t) => t.payId === payId);
    if (!txn) return;
    state.lastReceiptTxn = txn;
    state.lastReceiptOptions = options;

    document.getElementById("receiptAmountBig").textContent = formatINR(txn.amount);
    document.getElementById("receiptItemLabel").textContent = txn.itemTitle;
    document.getElementById("receiptPayId").textContent = txn.payId;
    document.getElementById("receiptRrn").textContent = txn.rrn;
    document.getElementById("receiptOrderId").textContent = txn.orderId;
    document.getElementById("receiptTimestamp").textContent = txn.timestamp;
    document.getElementById("receiptMethod").textContent = txn.methodDisplay;
    document.getElementById("receiptStudent").textContent = `${txn.studentName} (${txn.dept})`;
    document.getElementById("receiptGstNote").textContent = `Incl. 18% GST (${formatINR(txn.gstIncluded || 0)})`;

    const statusPill = document.getElementById("receiptStatusPill");
    if (txn.status === "REFUNDED") {
      statusPill.className = "refunded-badge mb-2";
      statusPill.innerHTML = `<i class="bi bi-arrow-counterclockwise"></i> REFUNDED`;
    } else if (txn.status === "FAILED") {
      statusPill.className = "failed-badge mb-2";
      statusPill.innerHTML = `<i class="bi bi-x-circle-fill"></i> FAILED (${txn.errorCode || "DECLINED"})`;
    } else {
      statusPill.className = "paid-badge mb-2";
      statusPill.innerHTML = `<i class="bi bi-check-circle-fill"></i> PAYMENT CAPTURED`;
    }

    const promoRow = document.getElementById("receiptPromoRow");
    if (txn.discountAmount > 0) {
      promoRow.classList.remove("d-none");
      document.getElementById("receiptPromoVal").textContent = `-${formatINR(txn.discountAmount)} (${txn.promoCode})`;
    } else {
      promoRow.classList.add("d-none");
    }

    // Re-trigger SVG checkmark animation cleanly
    const svg = document.querySelector("#receiptStatusHero .pg-check-svg");
    if (svg) {
      svg.style.display = txn.status === "FAILED" ? "none" : "block";
      const clone = svg.cloneNode(true);
      svg.parentNode.replaceChild(clone, svg);
    }

    // Show "View Digital Pass" button if club membership is paid
    const passBtn = document.getElementById("receiptOpenPassBtn");
    const clubId = options.clubId || (txn.type === "club" && txn.status === "PAID" ? txn.itemId : null);
    if (clubId && txn.status === "PAID") {
      passBtn.classList.remove("d-none");
      passBtn.onclick = () => {
        receiptModal.hide();
        setTimeout(() => {
          if (typeof window.openClubPassModal === "function") {
            window.openClubPassModal(clubId);
          }
        }, 280);
      };
    } else {
      passBtn.classList.add("d-none");
    }

    receiptModal.show();
  }

  // Download Standalone Official HTML Invoice
  function downloadReceiptFile() {
    const txn = state.lastReceiptTxn;
    if (!txn) return;

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>CampusPay Receipt - ${txn.payId}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Inter", sans-serif; background: #f4f4f6; color: #18181b; padding: 32px; }
  .card { max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 18px; padding: 32px; border: 1px solid #e4e4e7; box-shadow: 0 12px 30px rgba(0,0,0,0.06); }
  .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #e4e4e7; padding-bottom: 16px; margin-bottom: 20px; }
  .badge { background: #dcfce7; color: #15803d; font-weight: 700; font-size: 12px; padding: 5px 12px; border-radius: 999px; }
  .amount { font-size: 32px; font-weight: 800; margin: 6px 0 4px; }
  .row { display: flex; justify-content: space-between; padding: 9px 0; border-bottom: 1px dashed #e4e4e7; font-size: 14px; }
  .muted { color: #71717a; }
  .mono { font-family: ui-monospace, Menlo, monospace; }
  .foot { margin-top: 22px; font-size: 12px; color: #71717a; text-align: center; }
</style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div>
        <div style="font-weight:800;font-size:18px;color:#5e0b24;">CampusPay &bull; SRM TRP</div>
        <div class="muted" style="font-size:12px;">Online Campus Club &amp; Activity Portal (CampusPulse)</div>
      </div>
      <span class="badge">${txn.status}</span>
    </div>
    <div class="muted" style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;">Total Amount Paid</div>
    <div class="amount">${formatINR(txn.amount)}</div>
    <div style="font-weight:600;margin-bottom:18px;">${txn.itemTitle}</div>
    <div class="row"><span class="muted">Payment ID</span><span class="mono"><strong>${txn.payId}</strong></span></div>
    <div class="row"><span class="muted">NPCI RRN / Bank Ref</span><span class="mono">${txn.rrn}</span></div>
    <div class="row"><span class="muted">Order ID</span><span class="mono">${txn.orderId}</span></div>
    <div class="row"><span class="muted">Date &amp; Time (IST)</span><span>${txn.timestamp}</span></div>
    <div class="row"><span class="muted">Payment Method</span><span>${txn.methodDisplay}</span></div>
    <div class="row"><span class="muted">Student Name</span><span>${txn.studentName} (${txn.dept})</span></div>
    <div class="row"><span class="muted">Register No.</span><span class="mono">${txn.regNo || "-"}</span></div>
    <div class="row"><span class="muted">Base Fee</span><span>${formatINR(txn.baseAmount)}</span></div>
    ${txn.discountAmount > 0 ? `<div class="row"><span class="muted">Promo Discount (${txn.promoCode})</span><span style="color:#15803d;">-${formatINR(txn.discountAmount)}</span></div>` : ""}
    <div class="row"><span class="muted">GST (18% Included)</span><span>${formatINR(txn.gstIncluded || 0)}</span></div>
    <div class="foot">Computer-generated tax receipt &bull; SRM TRP Engineering College, Tiruchirappalli &bull; Simulated INR Gateway</div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `CampusPay_Receipt_${txn.payId}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // Bind all interactive gateway events once
  function initGateway() {
    if (initialized) return;
    initialized = true;

    const pgModalEl = document.getElementById("paymentGatewayModal");
    const recModalEl = document.getElementById("receiptModal");
    gatewayModal = new bootstrap.Modal(pgModalEl);
    receiptModal = new bootstrap.Modal(recModalEl);

    pgModalEl.addEventListener("hidden.bs.modal", () => stopTimers());

    // Close button
    document.getElementById("pgCloseBtn").addEventListener("click", () => {
      stopTimers();
      gatewayModal.hide();
    });
    document.getElementById("pgFailCloseBtn").addEventListener("click", () => {
      stopTimers();
      gatewayModal.hide();
    });

    // Method tab buttons
    document.querySelectorAll("[data-pg-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchMethodTab(btn.dataset.pgTab));
    });

    // Promo code apply & chips
    function applyPromo(rawCode) {
      const code = rawCode.trim().toUpperCase();
      const fb = document.getElementById("pgPromoFeedback");
      if (!code) {
        state.appliedPromo = null;
        fb.textContent = "";
        updateAmountsUI();
        return;
      }
      if (PROMO_CODES[code]) {
        state.appliedPromo = code;
        fb.innerHTML = `<span class="text-success fw-semibold"><i class="bi bi-check-circle-fill me-1"></i>${PROMO_CODES[code].label} applied!</span>`;
        updateAmountsUI();
      } else {
        state.appliedPromo = null;
        fb.innerHTML = `<span class="text-danger fw-semibold"><i class="bi bi-exclamation-circle me-1"></i>Invalid code. Try SRM20, SDG95, or FREE100.</span>`;
        updateAmountsUI();
      }
    }

    document.getElementById("pgApplyPromoBtn").addEventListener("click", () => {
      applyPromo(document.getElementById("pgPromoInput").value);
    });
    document.getElementById("pgPromoInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        applyPromo(e.target.value);
      }
    });
    document.querySelectorAll("[data-promo-code]").forEach((chip) => {
      chip.addEventListener("click", () => {
        const c = chip.dataset.promoCode;
        document.getElementById("pgPromoInput").value = c;
        applyPromo(c);
      });
    });

    // 100% Free Waiver Confirmation
    document.getElementById("pgConfirmZeroBtn").addEventListener("click", () => {
      runSettlement({
        methodType: "WAIVER",
        methodDisplay: `Scholarship Waiver (${state.appliedPromo || "FREE100"})`,
        bank: "SRM TRP Treasury"
      });
    });

    // Demo Outcome Switcher & Sound Toggle
    document.querySelectorAll("#pgOutcomePills .pg-outcome-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#pgOutcomePills .pg-outcome-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.demoOutcome = btn.dataset.outcome;
      });
    });

    document.getElementById("pgSoundToggle").addEventListener("click", function () {
      state.soundEnabled = !state.soundEnabled;
      this.classList.toggle("active", state.soundEnabled);
      this.innerHTML = state.soundEnabled
        ? `<i class="bi bi-volume-up-fill"></i> Sound`
        : `<i class="bi bi-volume-mute-fill"></i> Muted`;
    });

    // ---------- UPI TAB ----------
    document.getElementById("pgSimulateQrScanBtn").addEventListener("click", () => {
      openUpiPinStage({
        methodType: "UPI_QR",
        upiApp: "Dynamic UPI QR",
        methodDisplay: "UPI QR • campuspulse@srmtrp",
        bank: "NPCI UPI Switch"
      });
    });

    document.querySelectorAll("[data-upi-app]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const app = btn.dataset.upiApp;
        openUpiPinStage({
          methodType: "UPI_APP",
          upiApp: app,
          methodDisplay: `${app} • Verified Intent`,
          bank: `${app} / NPCI`
        });
      });
    });

    // VPA suffix chips
    document.querySelectorAll("[data-vpa-suffix]").forEach((chip) => {
      chip.addEventListener("click", () => {
        const input = document.getElementById("pgUpiIdInput");
        const baseName = input.value.split("@")[0].trim() || (state.currentOrder ? state.currentOrder.studentName.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12) : "shahin");
        input.value = baseName + chip.dataset.vpaSuffix;
        state.verifiedVpa = null;
        document.getElementById("pgVpaStatus").innerHTML = "";
      });
    });

    function verifyVpa(callback) {
      const vpa = document.getElementById("pgUpiIdInput").value.trim().toLowerCase();
      const statusEl = document.getElementById("pgVpaStatus");
      if (!/^[a-z0-9._-]{2,}@[a-z]{2,}$/.test(vpa)) {
        state.verifiedVpa = null;
        statusEl.innerHTML = `<div class="pg-error-text"><i class="bi bi-exclamation-circle me-1"></i>Enter a valid UPI ID (e.g. shahin@okhdfcbank)</div>`;
        return;
      }

      statusEl.innerHTML = `<div class="small text-muted-glass mt-2"><span class="spinner-border spinner-border-sm me-1"></span>Verifying VPA with NPCI...</div>`;
      setTimeout(() => {
        const handle = vpa.split("@")[1];
        const bank = VPA_BANKS[handle] || "NPCI Member Bank";
        const holder = (state.currentOrder ? state.currentOrder.studentName : "SHAHIN SHIFFA").toUpperCase();
        state.verifiedVpa = { vpa, bank, holder };
        statusEl.innerHTML = `<div class="pg-vpa-verified"><i class="bi bi-patch-check-fill"></i>Verified: ${holder} &bull; ${bank}</div>`;
        if (typeof callback === "function") callback(state.verifiedVpa);
      }, 480);
    }

    document.getElementById("pgVerifyVpaBtn").addEventListener("click", () => verifyVpa());

    document.getElementById("pgPayUpiIdBtn").addEventListener("click", () => {
      const vpaVal = document.getElementById("pgUpiIdInput").value.trim().toLowerCase();
      if (state.verifiedVpa && state.verifiedVpa.vpa === vpaVal) {
        openUpiPinStage({
          methodType: "UPI_ID",
          upiApp: "UPI Collect",
          methodDisplay: `UPI • ${state.verifiedVpa.vpa}`,
          bank: state.verifiedVpa.bank
        });
      } else {
        verifyVpa((v) => {
          openUpiPinStage({
            methodType: "UPI_ID",
            upiApp: "UPI Collect",
            methodDisplay: `UPI • ${v.vpa}`,
            bank: v.bank
          });
        });
      }
    });

    // UPI PIN Keypad
    document.getElementById("pgUpiKeypad").addEventListener("click", (e) => {
      const keyBtn = e.target.closest("[data-key]");
      if (!keyBtn) return;
      const k = keyBtn.dataset.key;
      if (k === "clear") {
        state.upiPinBuffer = "";
      } else if (k === "back") {
        state.upiPinBuffer = state.upiPinBuffer.slice(0, -1);
      } else if (state.upiPinBuffer.length < 4) {
        state.upiPinBuffer += k;
      }
      renderUpiPinDots();
      if (state.upiPinBuffer.length === 4) {
        setTimeout(() => runSettlement(state.pendingPaymentMeta), 260);
      }
    });

    document.getElementById("pgUpiQuickApproveBtn").addEventListener("click", () => {
      state.upiPinBuffer = "••••";
      renderUpiPinDots();
      setTimeout(() => runSettlement(state.pendingPaymentMeta), 220);
    });

    document.getElementById("pgUpiBackBtn").addEventListener("click", () => {
      switchStage("pgMethodView", "Choose Payment Method", "Instant confirmation • Zero convenience fee");
    });

    // ---------- CARD TAB (3D Flip + Luhn + Test Cards) ----------
    const cardNumEl = document.getElementById("pgCardNumber");
    const cardExpEl = document.getElementById("pgCardExpiry");
    const cardCvvEl = document.getElementById("pgCardCvv");
    const cardHolderEl = document.getElementById("pgCardHolder");
    const card3dEl = document.getElementById("pgCard3d");
    const cardFrontEl = document.getElementById("pgCardFront");
    const cardBackEl = document.getElementById("pgCardBack");

    function syncCardVisuals() {
      const digits = cardNumEl.value.replace(/\D/g, "").slice(0, 16);
      const formatted = digits.replace(/(.{4})/g, "$1 ").trim();
      cardNumEl.value = formatted;

      const padded = (digits + "••••••••••••••••").slice(0, 16).replace(/(.{4})/g, "$1 ").trim();
      document.getElementById("pgCardNumDisplay").textContent = padded;

      const net = detectCardNetwork(digits);
      document.getElementById("pgCardNetBadge").textContent = net.name;
      cardFrontEl.className = `pg-card-face ${net.cls}`;
      cardBackEl.className = `pg-card-face pg-card-back ${net.cls}`;

      document.getElementById("pgCardExpDisplay").textContent = cardExpEl.value || "MM/YY";
      document.getElementById("pgCardNameDisplay").textContent = (cardHolderEl.value || "CARD HOLDER").toUpperCase();
      document.getElementById("pgCardCvvDisplay").textContent = cardCvvEl.value ? "•".repeat(cardCvvEl.value.length) : "•••";
    }

    cardNumEl.addEventListener("input", syncCardVisuals);
    cardHolderEl.addEventListener("input", syncCardVisuals);
    cardExpEl.addEventListener("input", () => {
      let v = cardExpEl.value.replace(/\D/g, "").slice(0, 4);
      if (v.length >= 3) v = v.slice(0, 2) + "/" + v.slice(2);
      cardExpEl.value = v;
      syncCardVisuals();
    });
    cardCvvEl.addEventListener("focus", () => card3dEl.classList.add("flipped"));
    cardCvvEl.addEventListener("blur", () => card3dEl.classList.remove("flipped"));
    cardCvvEl.addEventListener("input", () => {
      cardCvvEl.value = cardCvvEl.value.replace(/\D/g, "").slice(0, 4);
      syncCardVisuals();
    });

    // 1-Click Test Cards
    document.querySelectorAll("[data-test-card]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tc = TEST_CARDS[btn.dataset.testCard];
        if (!tc) return;
        cardNumEl.value = tc.number;
        cardExpEl.value = tc.expiry;
        cardCvvEl.value = tc.cvv;
        cardHolderEl.value = tc.holder;
        document.getElementById("pgCardError").textContent = "";
        card3dEl.classList.remove("flipped");
        syncCardVisuals();
      });
    });

    // Card Form Submit -> Luhn & Expiry Validation -> 3DS OTP Screen
    document.getElementById("pgCardForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const errEl = document.getElementById("pgCardError");
      const digits = cardNumEl.value.replace(/\D/g, "");
      const exp = cardExpEl.value.trim();
      const cvv = cardCvvEl.value.trim();
      const holder = cardHolderEl.value.trim();

      if (!isValidLuhn(digits)) {
        errEl.textContent = "Invalid card number (failed Luhn checksum). Tap a Test Card above or enter a valid 16-digit card.";
        return;
      }

      const expMatch = /^(\d{2})\/(\d{2})$/.exec(exp);
      if (!expMatch) {
        errEl.textContent = "Enter expiry date in MM/YY format.";
        return;
      }
      const mm = parseInt(expMatch[1], 10);
      const yy = 2000 + parseInt(expMatch[2], 10);
      const now = new Date();
      if (mm < 1 || mm > 12 || yy < now.getFullYear() || (yy === now.getFullYear() && mm < now.getMonth() + 1)) {
        errEl.textContent = "Card is expired. Use a future expiry date (e.g. 12/28).";
        return;
      }

      const net = detectCardNetwork(digits);
      if (cvv.length < net.cvvLen) {
        errEl.textContent = `Enter a valid ${net.cvvLen}-digit CVV.`;
        return;
      }
      if (holder.length < 2) {
        errEl.textContent = "Enter the cardholder name.";
        return;
      }

      errEl.textContent = "";
      openOtpStage({
        methodType: "CARD",
        methodDisplay: `${net.name} •••• ${digits.slice(-4)}`,
        bank: net.bank,
        forceDecline: digits === "4000000000000002"
      });
    });

    // ---------- 3DS OTP INTERACTIONS ----------
    const otpInputs = Array.from(document.querySelectorAll("#pgOtpBoxes .pg-otp-digit"));
    otpInputs.forEach((inp, idx) => {
      inp.addEventListener("input", (e) => {
        inp.value = inp.value.replace(/\D/g, "").slice(0, 1);
        if (inp.value && idx < otpInputs.length - 1) otpInputs[idx + 1].focus();
      });
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Backspace" && !inp.value && idx > 0) otpInputs[idx - 1].focus();
        if (e.key === "Enter") document.getElementById("pgSubmitOtpBtn").click();
      });
      inp.addEventListener("paste", (e) => {
        e.preventDefault();
        const pasted = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, 6);
        pasted.split("").forEach((ch, i) => {
          if (otpInputs[i]) otpInputs[i].value = ch;
        });
        if (otpInputs[Math.min(pasted.length, 5)]) otpInputs[Math.min(pasted.length, 5)].focus();
      });
    });

    document.getElementById("pgAutofillOtpBtn").addEventListener("click", () => {
      if (!state.activeOtp) return;
      state.activeOtp.split("").forEach((ch, i) => {
        if (otpInputs[i]) otpInputs[i].value = ch;
      });
      document.getElementById("pgOtpError").textContent = "";
    });

    document.getElementById("pgResendOtpBtn").addEventListener("click", () => {
      if (state.pendingPaymentMeta) openOtpStage(state.pendingPaymentMeta);
    });

    document.getElementById("pgOtpBackBtn").addEventListener("click", () => {
      clearInterval(state.resendTimerId);
      switchStage("pgMethodView", "Choose Payment Method", "Instant confirmation • Zero convenience fee");
    });

    document.getElementById("pgSubmitOtpBtn").addEventListener("click", () => {
      const entered = otpInputs.map((i) => i.value).join("");
      const errEl = document.getElementById("pgOtpError");
      if (entered.length < 6) {
        errEl.textContent = "Please enter all 6 digits of the OTP.";
        return;
      }
      if (entered !== state.activeOtp) {
        state.otpAttempts--;
        if (state.otpAttempts <= 0) {
          clearInterval(state.resendTimerId);
          handleFailure("invalid_otp", state.pendingPaymentMeta);
        } else {
          errEl.textContent = `Incorrect OTP. ${state.otpAttempts} attempt${state.otpAttempts > 1 ? "s" : ""} remaining.`;
        }
        return;
      }
      clearInterval(state.resendTimerId);
      runSettlement(state.pendingPaymentMeta);
    });

    // ---------- NETBANKING TAB ----------
    document.querySelectorAll("#pgBankGrid .pg-bank-tile").forEach((tile) => {
      tile.addEventListener("click", () => {
        document.querySelectorAll("#pgBankGrid .pg-bank-tile").forEach((t) => t.classList.remove("selected"));
        tile.classList.add("selected");
        document.getElementById("pgOtherBankSelect").value = "";
        state.selectedBank = tile.dataset.bank;
        document.getElementById("pgSelectedBankLabel").textContent = state.selectedBank;
      });
    });

    document.getElementById("pgOtherBankSelect").addEventListener("change", (e) => {
      if (e.target.value) {
        document.querySelectorAll("#pgBankGrid .pg-bank-tile").forEach((t) => t.classList.remove("selected"));
        state.selectedBank = e.target.value;
        document.getElementById("pgSelectedBankLabel").textContent = state.selectedBank;
      }
    });

    document.getElementById("pgPayNetbankBtn").addEventListener("click", () => {
      const { total } = getTotals();
      document.getElementById("pgNbBankTitle").textContent = `${state.selectedBank} • Retail NetBanking`;
      document.getElementById("pgNbAmount").textContent = formatINR(total);
      switchStage("pgNetbankView", "Bank NetBanking Portal", "Simulated Indian Retail Banking Auth");
    });

    document.getElementById("pgNbBackBtn").addEventListener("click", () => {
      switchStage("pgMethodView", "Choose Payment Method", "Instant confirmation • Zero convenience fee");
    });

    document.getElementById("pgNbAuthorizeBtn").addEventListener("click", () => {
      openOtpStage({
        methodType: "NETBANKING",
        methodDisplay: `NetBanking • ${state.selectedBank}`,
        bank: state.selectedBank
      });
    });

    // ---------- WALLETS TAB ----------
    document.querySelectorAll("[data-wallet-id]").forEach((opt) => {
      opt.addEventListener("click", () => {
        document.querySelectorAll("[data-wallet-id]").forEach((o) => o.classList.remove("selected"));
        opt.classList.add("selected");
        state.selectedWallet = opt.dataset.walletId;
        document.getElementById("pgWalletError").textContent = "";
      });
    });

    document.getElementById("pgPayWalletBtn").addEventListener("click", () => {
      const walletNames = {
        campus: "SRM CampusPay Smart Wallet",
        amazonpay: "Amazon Pay Balance",
        paytm: "Paytm Wallet",
        phonepe: "PhonePe Wallet"
      };
      const wId = state.selectedWallet;
      const { total } = getTotals();

      if (wId === "campus") {
        if (state.walletBalance < total && state.demoOutcome === "success") {
          document.getElementById("pgWalletError").textContent = `Insufficient wallet balance (${formatINR(state.walletBalance)}). Add funds in My Activity or choose UPI/Card.`;
          return;
        }
        runSettlement({
          methodType: "WALLET",
          methodDisplay: walletNames.campus,
          bank: "SRM CampusPay Wallet",
          walletId: "campus"
        });
      } else {
        openOtpStage({
          methodType: "WALLET",
          methodDisplay: walletNames[wId] || "Digital Wallet",
          bank: walletNames[wId] || "Wallet Issuer",
          walletId: wId
        });
      }
    });

    // ---------- FAILURE RETRY ----------
    document.getElementById("pgRetrySwitchBtn").addEventListener("click", () => {
      // Automatically reset demo outcome to success if they got declined via demo switch, so retry feels smooth (unless they manually switch again)
      switchStage("pgMethodView", "Choose Payment Method", "Try a different payment option");
    });

    // ---------- RECEIPT ACTIONS ----------
    document.getElementById("printReceiptBtn").addEventListener("click", () => {
      document.body.classList.remove("printing-pass");
      document.body.classList.add("printing-receipt");
      window.print();
    });

    document.getElementById("downloadReceiptBtn").addEventListener("click", downloadReceiptFile);

    window.addEventListener("afterprint", () => {
      document.body.classList.remove("printing-pass", "printing-receipt");
    });
  }

  // Public API
  window.CampusPay = {
    formatINR,

    getWalletBalance() {
      return state.walletBalance;
    },

    topUpWallet(amount = 500) {
      state.walletBalance = Math.round((state.walletBalance + Number(amount)) * 100) / 100;
      writeStore(STORAGE_WALLET, state.walletBalance);
      return state.walletBalance;
    },

    getTransactions() {
      return state.transactions;
    },

    getTotalSpent() {
      return state.transactions
        .filter((t) => t.status === "PAID")
        .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
    },

    refundTransaction(payId) {
      const txn = state.transactions.find((t) => t.payId === payId);
      if (!txn || txn.status !== "PAID") return null;
      txn.status = "REFUNDED";
      txn.refundedAt = formatISTDate(new Date());
      writeStore(STORAGE_TXNS, state.transactions);

      // Credit refund instantly to SRM CampusPay Smart Wallet so the student sees their INR returned!
      if (txn.amount > 0) {
        state.walletBalance = Math.round((state.walletBalance + Number(txn.amount)) * 100) / 100;
        writeStore(STORAGE_WALLET, state.walletBalance);
      }
      return txn;
    },

    openCheckout(orderConfig, onSuccessCallback) {
      initGateway();
      state.currentOrder = {
        orderId: generateOrderId(),
        type: orderConfig.type || "club",
        itemId: orderConfig.itemId,
        itemTitle: orderConfig.itemTitle,
        itemSubtitle: orderConfig.itemSubtitle || "SRM TRP Campus Activity",
        amount: Number(orderConfig.amount) || 0,
        studentName: orderConfig.studentName || "Shahin Shiffa",
        regNo: orderConfig.regNo || "814726104001",
        dept: orderConfig.dept || "CSE",
        email: orderConfig.email || "shahin@trp.srmtrichy.edu.in"
      };
      state.onSuccess = onSuccessCallback;
      state.appliedPromo = null;
      state.verifiedVpa = null;
      state.activeTab = "upi";

      // Reset form inputs cleanly
      document.getElementById("pgOrderBadge").textContent =
        state.currentOrder.type === "club" ? "Club Membership" : "Event Registration";
      document.getElementById("pgOrderId").textContent = state.currentOrder.orderId;
      document.getElementById("pgItemTitle").textContent = state.currentOrder.itemTitle;
      document.getElementById("pgItemSubtitle").textContent = state.currentOrder.itemSubtitle;
      document.getElementById("pgPayerSummary").textContent = state.currentOrder.studentName;
      document.getElementById("pgPayerReg").textContent = state.currentOrder.regNo;

      document.getElementById("pgPromoInput").value = "";
      document.getElementById("pgPromoFeedback").textContent = "";
      document.getElementById("pgUpiIdInput").value = "";
      document.getElementById("pgVpaStatus").innerHTML = "";
      document.getElementById("pgCardError").textContent = "";
      document.getElementById("pgWalletError").textContent = "";
      document.getElementById("pgCardHolder").value = state.currentOrder.studentName.toUpperCase();
      document.getElementById("pgCardNameDisplay").textContent = state.currentOrder.studentName.toUpperCase();

      switchStage("pgMethodView", "Choose Payment Method", "Instant confirmation • Zero convenience fee");
      switchMethodTab("upi");
      updateAmountsUI();
      startSessionTimers();
      gatewayModal.show();
    },

    openReceipt(payId, options = {}) {
      initGateway();
      openReceipt(payId, options);
    }
  };

  document.addEventListener("DOMContentLoaded", initGateway);
})();
