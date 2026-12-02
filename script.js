/* ==========================================================================
   CampusPulse — Online Campus Club & Activity Portal
   Author: Shahin Shiffa • SRM TRP Engineering College
   Themes: Burgundy (Default) | Obsidian | Pearl
   Payments: CampusPay INR Simulated Gateway (UPI, Cards, Netbanking, Wallets)
   ========================================================================== */

const defaultClubs = [
  {
    id: 1,
    name: "AI & Machine Learning Guild",
    category: "Technical & AI",
    members: 95,
    fee: 199,
    lead: "Ananya R (CSE AI&ML)",
    schedule: "Wednesdays, 4:00 PM • AI Lab",
    tags: "Deep Learning, Kaggle, LLMs",
    sdgAligned: true,
    description: "Weekly paper reading, Kaggle sprints, and applied machine learning prototypes."
  },
  {
    id: 2,
    name: "Web & Open-Source Collective",
    category: "Technical & AI",
    members: 110,
    fee: 149,
    lead: "Karthik M (CSE)",
    schedule: "Thursdays, 3:45 PM • CSE Lab 2",
    tags: "HTML5, Bootstrap 5, JavaScript, GitHub",
    sdgAligned: true,
    description: "Build responsive web apps, contribute to GitHub repositories, and host UI/UX bootcamps."
  },
  {
    id: 3,
    name: "Campus Innovation & Patent Cell",
    category: "Innovation & R&D",
    members: 64,
    fee: 249,
    lead: "Divya S (AI&DS)",
    schedule: "Fridays, 3:30 PM • Innovation Hub",
    tags: "IoT, Prototyping, Patents, Hackathons",
    sdgAligned: true,
    description: "Ideation labs, IoT hardware prototyping, and mentoring for national-level hackathons."
  },
  {
    id: 4,
    name: "Cybersecurity & Cloud Forum",
    category: "Innovation & R&D",
    members: 58,
    fee: 199,
    lead: "Praveen K (IT)",
    schedule: "Tuesdays, 4:00 PM • IT Lab",
    tags: "CTF, Cloud Security, Linux, Networking",
    sdgAligned: true,
    description: "Capture-the-Flag (CTF) challenges, cloud architecture labs, and secure coding clinics."
  },
  {
    id: 5,
    name: "Lens & Media Arts Club",
    category: "Cultural",
    members: 48,
    fee: 99,
    lead: "Meera V (CSE)",
    schedule: "Saturdays, 10:00 AM • Media Studio",
    tags: "Photography, Filmmaking, Motion Design",
    sdgAligned: false,
    description: "Campus event coverage, short film production, graphic design, and photography walks."
  },
  {
    id: 6,
    name: "TRP Athletics & Fitness Union",
    category: "Sports",
    members: 45,
    fee: 0,
    lead: "Vignesh P (IT)",
    schedule: "Mon–Fri, 6:30 AM • Main Ground",
    tags: "Track, Badminton, Conditioning",
    sdgAligned: false,
    description: "Inter-department tournaments, morning conditioning sessions, and annual sports meet."
  }
];

const eventsData = [
  {
    id: 101,
    title: "SDG 9.5 Smart Campus Hackathon",
    club: "Campus Innovation & Patent Cell",
    date: "Dec 12, 2026",
    time: "9:00 AM – 5:00 PM",
    venue: "Main Auditorium",
    seats: 60,
    fee: 299,
    countdownTarget: "2026-12-12T09:00:00"
  },
  {
    id: 102,
    title: "Liquid Glass UI & Bootstrap 5 Sprint",
    club: "Web & Open-Source Collective",
    date: "Dec 16, 2026",
    time: "2:00 PM – 4:30 PM",
    venue: "CSE Lab 2",
    seats: 45,
    fee: 99
  },
  {
    id: 103,
    title: "Intro to Neural Networks Workshop",
    club: "AI & Machine Learning Guild",
    date: "Dec 19, 2026",
    time: "10:00 AM – 1:00 PM",
    venue: "Seminar Hall B",
    seats: 50,
    fee: 149
  },
  {
    id: 104,
    title: "Campus Capture-the-Flag (CTF)",
    club: "Cybersecurity & Cloud Forum",
    date: "Dec 22, 2026",
    time: "1:30 PM – 4:30 PM",
    venue: "IT Innovation Lab",
    seats: 40,
    fee: 199
  }
];

// Safe Storage Helpers
function loadStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatFeeShort(fee) {
  const n = Number(fee) || 0;
  return n > 0 ? `₹${n.toLocaleString("en-IN")}` : "Free";
}

// App State (backward-compatible with v2 localStorage)
let customClubs = loadStorage("cp_customClubs", []);
let joinedClubs = loadStorage("cp_joinedClubs", []);
let rawRsvps = loadStorage("cp_rsvpEvents", []);
let studentProfile = loadStorage("cp_studentProfile", {
  studentName: "Shahin Shiffa",
  regNo: "814726104001",
  dept: "CSE",
  email: "shahin@trp.srmtrichy.edu.in"
});
if (studentProfile && studentProfile.studentName === "Shahin Shifa") {
  studentProfile.studentName = "Shahin Shiffa";
  saveStorage("cp_studentProfile", studentProfile);
}

// Normalize rsvpEvents to support both v2 numeric arrays and v3 objects { eventId, payId, amountPaid }
let rsvpEvents = Array.isArray(rawRsvps)
  ? rawRsvps.map((entry) => (typeof entry === "number" ? { eventId: entry, payId: null, amountPaid: 0 } : entry))
  : [];

let activeCategory = "All";
let islandTimer = null;

const getAllClubs = () => [...defaultClubs, ...customClubs];
const getRsvpRecord = (eventId) => rsvpEvents.find((r) => r.eventId === eventId);

const clubsContainer = document.getElementById("clubsContainer");
const eventsContainer = document.getElementById("eventsContainer");
const clubSearch = document.getElementById("clubSearch");

const joinModal = new bootstrap.Modal(document.getElementById("joinModal"));
const detailsModal = new bootstrap.Modal(document.getElementById("detailsModal"));
const proposeModal = new bootstrap.Modal(document.getElementById("proposeModal"));
const passModal = new bootstrap.Modal(document.getElementById("passModal"));

// Top-Center Morphing Dynamic Island
function showIsland(message) {
  const island = document.getElementById("dynamicIsland");
  document.getElementById("islandMsg").textContent = message;
  island.classList.add("show");
  clearTimeout(islandTimer);
  islandTimer = setTimeout(() => island.classList.remove("show"), 2800);
}

// Sliding Pill Thumb Utility
function positionThumb(containerEl, thumbEl, activeSelector, offsetPx) {
  const activeBtn = containerEl.querySelector(activeSelector);
  if (!activeBtn || !thumbEl) return;
  const wrapped = containerEl.scrollHeight > activeBtn.offsetHeight + 24;
  if (wrapped) {
    thumbEl.style.opacity = "0";
    return;
  }
  thumbEl.style.opacity = "1";
  thumbEl.style.width = `${activeBtn.offsetWidth}px`;
  thumbEl.style.transform = `translateX(${activeBtn.offsetLeft - offsetPx}px)`;
}

// 3-Option Theme Pill Switcher (Burgundy | Obsidian | Pearl)
function applyTheme(themeId, announce = false) {
  const valid = ["burgundy", "obsidian", "pearl"].includes(themeId) ? themeId : "burgundy";
  document.body.setAttribute("data-theme", valid);
  saveStorage("cp_theme", valid);

  document.querySelectorAll(".theme-opt").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.themeTarget === valid);
  });

  positionThumb(
    document.getElementById("themeSwitcher"),
    document.getElementById("themeThumb"),
    ".theme-opt.active",
    4
  );

  if (announce) {
    const names = { burgundy: "Deep Burgundy Pro", obsidian: "Obsidian Titanium", pearl: "Pearl White" };
    showIsland(`Theme: ${names[valid]}`);
  }
}

document.querySelectorAll(".theme-opt").forEach((btn) => {
  btn.addEventListener("click", () => applyTheme(btn.dataset.themeTarget, true));
});

// Open Club Digital Pass Helper (also callable from CampusPay Receipt)
function openClubPassModal(clubId) {
  const membership = joinedClubs.find((item) => item.clubId === Number(clubId));
  if (!membership) return;

  document.getElementById("passClubName").textContent = membership.clubName;
  document.getElementById("passStudentName").textContent = membership.studentName;
  document.getElementById("passDept").textContent = membership.dept;
  document.getElementById("passRegNo").textContent = membership.regNo || "814726104001";
  document.getElementById("passIdCode").textContent = `SRMTRP-26-${String(clubId).slice(-3).padStart(3, "0")}`;
  const statusEl = document.getElementById("passStatusBadge");
  if (statusEl) {
    statusEl.textContent = membership.payId ? "VERIFIED • PAID" : "ACTIVE";
  }
  passModal.show();
}
window.openClubPassModal = openClubPassModal;

// Render Clubs
function renderClubs() {
  const query = clubSearch.value.trim().toLowerCase();
  const clubs = getAllClubs();
  const filtered = clubs.filter((club) => {
    const matchesCat = activeCategory === "All" || club.category === activeCategory;
    const matchesQ =
      club.name.toLowerCase().includes(query) ||
      club.description.toLowerCase().includes(query) ||
      club.category.toLowerCase().includes(query) ||
      (club.tags && club.tags.toLowerCase().includes(query));
    return matchesCat && matchesQ;
  });

  document.getElementById("clubCountLabel").textContent = `Showing ${filtered.length} of ${clubs.length} clubs`;

  if (filtered.length === 0) {
    clubsContainer.innerHTML = `
      <div class="col-12">
        <div class="liquid-tile p-5 text-center text-muted-glass">
          <i class="bi bi-search fs-3 d-block mb-2"></i>
          No clubs found matching "${escapeHTML(clubSearch.value)}".
        </div>
      </div>`;
    return;
  }

  clubsContainer.innerHTML = filtered
    .map((club) => {
      const membership = joinedClubs.find((item) => item.clubId === club.id);
      const isJoined = Boolean(membership);
      const displayMembers = club.members + (isJoined ? 1 : 0);
      const fee = Number(club.fee) || 0;

      return `
        <div class="col-md-6 col-lg-4">
          <div class="liquid-tile rim-trace tilt-card h-100 p-4 d-flex flex-column">
            <div class="d-flex justify-content-between align-items-center mb-3 gap-2 flex-wrap">
              <span class="cat-chip">${escapeHTML(club.category)}</span>
              <div class="d-flex align-items-center gap-1">
                ${club.sdgAligned ? '<span class="sdg-chip">SDG 9.5</span>' : ""}
                <span class="fee-pill ${fee === 0 ? "fee-free" : ""}">
                  ${fee > 0 ? `${formatFeeShort(fee)}/sem` : "Free"}
                </span>
              </div>
            </div>
            <h5 class="fw-bold mb-2">${escapeHTML(club.name)}</h5>
            <p class="small text-muted-glass flex-grow-1 mb-3">${escapeHTML(club.description)}</p>
            <div class="small text-muted-glass mb-4 d-flex flex-column gap-1">
              <div><i class="bi bi-person me-2 accent-icon"></i>${escapeHTML(club.lead)}</div>
              <div><i class="bi bi-people me-2 accent-icon"></i>${displayMembers} Members</div>
            </div>
            <div class="d-flex gap-2">
              <button type="button" class="btn btn-liquid-clear btn-sm rounded-pill px-3 py-2" data-view-club="${club.id}">
                Details
              </button>
              ${
                isJoined
                  ? `<button type="button" class="btn btn-liquid-success btn-sm rounded-pill flex-grow-1 py-2" data-pass-club="${club.id}">
                       <i class="bi bi-wallet2 me-1"></i>View Pass
                     </button>`
                  : `<button type="button" class="btn btn-liquid-primary btn-sm rounded-pill flex-grow-1 py-2 ripple-btn" data-join-club="${club.id}">
                       ${fee > 0 ? `Join &bull; ${formatFeeShort(fee)}` : "Join Free"}
                     </button>`
              }
            </div>
          </div>
        </div>`;
    })
    .join("");
}

// Render Events
function renderEvents() {
  eventsContainer.innerHTML = eventsData
    .map((ev) => {
      const booking = getRsvpRecord(ev.id);
      const isRsvped = Boolean(booking);
      const seatsLeft = ev.seats - (isRsvped ? 1 : 0);
      const fee = Number(ev.fee) || 0;

      return `
        <div class="col-md-6">
          <div class="liquid-tile rim-trace tilt-card h-100 p-4 d-flex flex-column justify-content-between">
            <div>
              <div class="d-flex justify-content-between align-items-center mb-3 gap-2 flex-wrap">
                <span class="cat-chip">${escapeHTML(ev.club)}</span>
                <div class="d-flex align-items-center gap-2">
                  <span class="fee-pill ${fee === 0 ? "fee-free" : ""}">${formatFeeShort(fee)}</span>
                  <span class="small text-muted-glass">${seatsLeft} seats left</span>
                </div>
              </div>
              <h5 class="fw-bold mb-2">${escapeHTML(ev.title)}</h5>
              <div class="small text-muted-glass d-flex flex-wrap gap-3 mb-3">
                <span><i class="bi bi-calendar3 me-1 accent-icon"></i>${ev.date}</span>
                <span><i class="bi bi-clock me-1 accent-icon"></i>${ev.time}</span>
                <span><i class="bi bi-geo-alt me-1 accent-icon"></i>${ev.venue}</span>
              </div>
              ${
                ev.countdownTarget
                  ? `<div class="countdown-box mb-4">
                       <i class="bi bi-stopwatch-fill accent-icon"></i>
                       <span>Starts in: <strong id="hackathonCountdown">--d : --h : --m : --s</strong></span>
                     </div>`
                  : `<div class="mb-4"></div>`
              }
            </div>
            <div class="d-flex flex-wrap gap-2 align-items-center">
              ${
                isRsvped
                  ? `${
                      booking.payId
                        ? `<button type="button" class="btn btn-sm btn-liquid-success rounded-pill px-3 py-2" data-view-receipt="${booking.payId}">
                             <i class="bi bi-receipt me-1"></i>Seat Confirmed &bull; Receipt
                           </button>`
                        : `<span class="paid-badge py-1 px-3"><i class="bi bi-check2-circle"></i> Seat Reserved</span>`
                    }
                     <button type="button" class="btn btn-sm btn-liquid-clear rounded-pill px-3 py-2" data-rsvp-event="${ev.id}">
                       Cancel ${booking.payId ? "& Refund" : ""}
                     </button>`
                  : `<button type="button" class="btn btn-sm btn-liquid-primary rounded-pill px-4 py-2 ripple-btn" data-rsvp-event="${ev.id}">
                       <i class="bi ${fee > 0 ? "bi-shield-check" : "bi-calendar-plus"} me-1"></i>
                       ${fee > 0 ? `Register & Pay ${formatFeeShort(fee)}` : "RSVP Now (Free)"}
                     </button>`
              }
            </div>
          </div>
        </div>`;
    })
    .join("");

  updateCountdown();
}

// Live Hackathon Countdown
function updateCountdown() {
  const el = document.getElementById("hackathonCountdown");
  if (!el) return;
  const target = new Date("2026-12-12T09:00:00").getTime();
  const diff = target - Date.now();

  if (diff <= 0) {
    el.textContent = "Event Live Now!";
    return;
  }

  const d = Math.floor(diff / (1000 * 60 * 60 * 24));
  const h = String(Math.floor((diff / (1000 * 60 * 60)) % 24)).padStart(2, "0");
  const m = String(Math.floor((diff / (1000 * 60)) % 60)).padStart(2, "0");
  const s = String(Math.floor((diff / 1000) % 60)).padStart(2, "0");
  el.textContent = `${d}d : ${h}h : ${m}m : ${s}s`;
}

setInterval(updateCountdown, 1000);

// Render My Activity Drawer, Campus Wallet & Payment History
function renderMyActivity() {
  const myClubsList = document.getElementById("myClubsList");
  const myEventsList = document.getElementById("myEventsList");
  const myTxnsList = document.getElementById("myTransactionsList");

  document.getElementById("drawerStudentName").textContent = studentProfile.studentName || "Shahin Shiffa";

  if (window.CampusPay) {
    document.getElementById("drawerWalletBalance").textContent = CampusPay.formatINR(CampusPay.getWalletBalance());
    document.getElementById("drawerTotalSpent").textContent = CampusPay.formatINR(CampusPay.getTotalSpent());
  }

  myClubsList.innerHTML = joinedClubs.length
    ? joinedClubs
        .map(
          (item) => `
          <div class="activity-item d-flex justify-content-between align-items-center gap-2">
            <div>
              <div class="fw-semibold small">${escapeHTML(item.clubName)}</div>
              <div class="text-muted-glass d-flex align-items-center gap-2 flex-wrap" style="font-size: 0.74rem;">
                <span>${escapeHTML(item.studentName)} &bull; ${escapeHTML(item.dept)}</span>
                ${
                  item.payId
                    ? `<span class="paid-badge">Paid ${CampusPay.formatINR(item.amountPaid || 0)}</span>`
                    : `<span class="cat-chip" style="padding:0.1rem 0.45rem;font-size:0.65rem;">Free</span>`
                }
              </div>
            </div>
            <div class="d-flex gap-1 flex-shrink-0">
              <button type="button" class="btn btn-sm btn-liquid-primary rounded-pill px-2" data-pass-club="${item.clubId}" title="Digital Pass">
                Pass
              </button>
              ${
                item.payId
                  ? `<button type="button" class="btn btn-sm btn-liquid-clear rounded-pill px-2" data-view-receipt="${item.payId}" title="View Receipt">
                       <i class="bi bi-receipt"></i>
                     </button>`
                  : ""
              }
              <button type="button" class="btn btn-sm btn-liquid-clear rounded-pill px-2" data-leave-club="${item.clubId}" title="Leave Club">
                <i class="bi bi-x-lg"></i>
              </button>
            </div>
          </div>`
        )
        .join("")
    : `<p class="text-muted-glass small">You haven't joined any clubs yet.</p>`;

  myEventsList.innerHTML = rsvpEvents.length
    ? rsvpEvents
        .map((booking) => {
          const ev = eventsData.find((e) => e.id === booking.eventId);
          if (!ev) return "";
          return `
            <div class="activity-item d-flex justify-content-between align-items-center gap-2">
              <div>
                <div class="fw-semibold small">${escapeHTML(ev.title)}</div>
                <div class="text-muted-glass d-flex align-items-center gap-2 flex-wrap" style="font-size: 0.74rem;">
                  <span>${ev.date} &bull; ${ev.venue}</span>
                  ${
                    booking.payId
                      ? `<span class="paid-badge">Paid ${CampusPay.formatINR(booking.amountPaid || 0)}</span>`
                      : ""
                  }
                </div>
              </div>
              <div class="d-flex gap-1 flex-shrink-0">
                ${
                  booking.payId
                    ? `<button type="button" class="btn btn-sm btn-liquid-clear rounded-pill px-2" data-view-receipt="${booking.payId}" title="View Receipt">
                         <i class="bi bi-receipt"></i>
                       </button>`
                    : ""
                }
                <button type="button" class="btn btn-sm btn-liquid-clear rounded-pill px-2" data-rsvp-event="${ev.id}" title="Cancel RSVP">
                  Cancel
                </button>
              </div>
            </div>`;
        })
        .join("")
    : `<p class="text-muted-glass small">No event RSVPs yet.</p>`;

  // Render Payment Ledger
  const txns = window.CampusPay ? CampusPay.getTransactions() : [];
  document.getElementById("drawerTxnCount").textContent = `${txns.length} txn${txns.length === 1 ? "" : "s"}`;

  myTxnsList.innerHTML = txns.length
    ? txns
        .map((t) => {
          const badge =
            t.status === "PAID"
              ? `<span class="paid-badge">PAID</span>`
              : t.status === "REFUNDED"
              ? `<span class="refunded-badge">REFUNDED</span>`
              : `<span class="failed-badge">FAILED</span>`;

          return `
            <div class="activity-item">
              <div class="d-flex justify-content-between align-items-start gap-2 mb-1">
                <div class="fw-semibold small lh-sm">${escapeHTML(t.itemTitle)}</div>
                <div class="fw-bold small flex-shrink-0">${CampusPay.formatINR(t.amount)}</div>
              </div>
              <div class="d-flex justify-content-between align-items-center gap-2 mb-2" style="font-size: 0.72rem;">
                <span class="text-muted-glass">${escapeHTML(t.methodDisplay)}</span>
                ${badge}
              </div>
              <div class="d-flex justify-content-between align-items-center gap-2">
                <span class="fw-mono text-muted-glass" style="font-size: 0.67rem;">${escapeHTML(t.payId)}</span>
                <div class="d-flex gap-1">
                  <button type="button" class="btn btn-sm btn-liquid-clear rounded-pill px-2 py-0" style="font-size:0.7rem;" data-view-receipt="${t.payId}">
                    Receipt
                  </button>
                  ${
                    t.status === "PAID" && t.amount > 0
                      ? `<button type="button" class="btn btn-sm btn-liquid-clear rounded-pill px-2 py-0" style="font-size:0.7rem;" data-refund-txn="${t.payId}">
                           Refund
                         </button>`
                      : ""
                  }
                </div>
              </div>
            </div>`;
        })
        .join("")
    : `<p class="text-muted-glass small">No payment transactions yet. Join a club or register for an event to test CampusPay INR.</p>`;

  const clubs = getAllClubs();
  document.getElementById("activityBadge").textContent = joinedClubs.length + rsvpEvents.length;
  document.getElementById("statClubs").textContent = clubs.length;
  document.getElementById("statMembers").textContent =
    clubs.reduce((sum, c) => sum + c.members, 0) + joinedClubs.length;
}

function updateUI() {
  renderClubs();
  renderEvents();
  renderMyActivity();
}

window.onCampusPayLedgerUpdated = () => renderMyActivity();

// Helper to prep Join Modal with club fee notice
function openJoinClubModal(club) {
  document.getElementById("modalClubId").value = club.id;
  document.getElementById("modalClubName").textContent = club.name;
  document.getElementById("studentName").value = studentProfile.studentName || "Shahin Shiffa";
  document.getElementById("studentRegNo").value = studentProfile.regNo || "814726104001";
  document.getElementById("studentDept").value = studentProfile.dept || "CSE";
  document.getElementById("studentEmail").value = studentProfile.email || "shahin@trp.srmtrichy.edu.in";

  const fee = Number(club.fee) || 0;
  document.getElementById("joinFeeNotice").innerHTML =
    fee > 0
      ? `<i class="bi bi-shield-check text-success me-1"></i>Semester Fee: <strong>${CampusPay.formatINR(fee)}</strong> (via CampusPay UPI / Card / Netbanking)`
      : `<i class="bi bi-stars text-info me-1"></i>Free student club membership &bull; Instant Digital Pass`;
  document.getElementById("joinSubmitBtn").textContent =
    fee > 0 ? `Proceed to Pay ${formatFeeShort(fee)}` : "Confirm Free Membership";

  joinModal.show();
}

// Event Delegation
document.addEventListener("click", (e) => {
  // Ripple Shockwave
  const rBtn = e.target.closest(".ripple-btn");
  if (rBtn) {
    const rect = rBtn.getBoundingClientRect();
    const wave = document.createElement("span");
    wave.className = "ripple-wave";
    const size = Math.max(rect.width, rect.height);
    wave.style.width = wave.style.height = `${size}px`;
    wave.style.left = `${e.clientX - rect.left - size / 2}px`;
    wave.style.top = `${e.clientY - rect.top - size / 2}px`;
    rBtn.appendChild(wave);
    setTimeout(() => wave.remove(), 600);
  }

  // Top-up SRM Campus Wallet
  if (e.target.closest("#topupWalletBtn")) {
    CampusPay.topUpWallet(500);
    renderMyActivity();
    showIsland("Added ₹500.00 to SRM CampusPay Wallet");
    return;
  }

  // View Official Payment Receipt
  const receiptBtn = e.target.closest("[data-view-receipt]");
  if (receiptBtn) {
    CampusPay.openReceipt(receiptBtn.dataset.viewReceipt);
    return;
  }

  // Simulated Instant Refund
  const refundBtn = e.target.closest("[data-refund-txn]");
  if (refundBtn) {
    const payId = refundBtn.dataset.refundTxn;
    const refunded = CampusPay.refundTransaction(payId);
    if (refunded) {
      updateUI();
      showIsland(`Refunded ${CampusPay.formatINR(refunded.amount)} to Campus Wallet`);
    }
    return;
  }

  const passBtn = e.target.closest("[data-pass-club]");
  if (passBtn) {
    openClubPassModal(Number(passBtn.dataset.passClub));
    return;
  }

  const viewBtn = e.target.closest("[data-view-club]");
  if (viewBtn) {
    const club = getAllClubs().find((c) => c.id === Number(viewBtn.dataset.viewClub));
    if (!club) return;
    const fee = Number(club.fee) || 0;
    document.getElementById("detailCategory").textContent = club.category;
    document.getElementById("detailTitle").textContent = club.name;
    document.getElementById("detailDesc").textContent = club.description;
    document.getElementById("detailLead").textContent = club.lead;
    document.getElementById("detailSchedule").textContent = club.schedule || "Fridays, 4:00 PM • Campus Block A";
    document.getElementById("detailTags").textContent = club.tags || "Student Innovation, Collaboration";
    document.getElementById("detailFee").textContent = fee > 0 ? `${CampusPay.formatINR(fee)} / Semester` : "Free (₹0.00)";

    const detailJoinBtn = document.getElementById("detailJoinBtn");
    const isJoined = joinedClubs.some((item) => item.clubId === club.id);
    detailJoinBtn.disabled = isJoined;
    detailJoinBtn.textContent = isJoined ? "Already a Member" : fee > 0 ? `Join & Pay ${formatFeeShort(fee)}` : "Join Free";
    detailJoinBtn.onclick = () => {
      detailsModal.hide();
      setTimeout(() => openJoinClubModal(club), 220);
    };

    detailsModal.show();
    return;
  }

  const joinBtn = e.target.closest("[data-join-club]");
  if (joinBtn) {
    const club = getAllClubs().find((c) => c.id === Number(joinBtn.dataset.joinClub));
    if (!club) return;
    openJoinClubModal(club);
    return;
  }

  const leaveBtn = e.target.closest("[data-leave-club]");
  if (leaveBtn) {
    const clubId = Number(leaveBtn.dataset.leaveClub);
    joinedClubs = joinedClubs.filter((item) => item.clubId !== clubId);
    saveStorage("cp_joinedClubs", joinedClubs);
    updateUI();
    showIsland("Left club successfully");
    return;
  }

  const rsvpBtn = e.target.closest("[data-rsvp-event]");
  if (rsvpBtn) {
    const eventId = Number(rsvpBtn.dataset.rsvpEvent);
    const ev = eventsData.find((item) => item.id === eventId);
    if (!ev) return;

    const existing = getRsvpRecord(eventId);
    if (existing) {
      rsvpEvents = rsvpEvents.filter((r) => r.eventId !== eventId);
      saveStorage("cp_rsvpEvents", rsvpEvents);
      if (existing.payId) {
        const ref = CampusPay.refundTransaction(existing.payId);
        updateUI();
        showIsland(
          ref
            ? `RSVP cancelled • ${CampusPay.formatINR(ref.amount)} refunded to Wallet`
            : "Event RSVP cancelled"
        );
      } else {
        updateUI();
        showIsland("Event RSVP cancelled");
      }
      return;
    }

    const fee = Number(ev.fee) || 0;
    if (fee > 0) {
      CampusPay.openCheckout(
        {
          type: "event",
          itemId: ev.id,
          itemTitle: ev.title,
          itemSubtitle: `${ev.date} • ${ev.venue}`,
          amount: fee,
          studentName: studentProfile.studentName,
          regNo: studentProfile.regNo,
          dept: studentProfile.dept,
          email: studentProfile.email
        },
        (txn) => {
          if (!getRsvpRecord(ev.id)) {
            rsvpEvents.push({ eventId: ev.id, payId: txn.payId, amountPaid: txn.amount });
            saveStorage("cp_rsvpEvents", rsvpEvents);
          }
          updateUI();
          showIsland(`Paid ${CampusPay.formatINR(txn.amount)} • Seat Confirmed!`);
        }
      );
    } else {
      rsvpEvents.push({ eventId: ev.id, payId: null, amountPaid: 0 });
      saveStorage("cp_rsvpEvents", rsvpEvents);
      updateUI();
      showIsland("Seat reserved for event");
    }
  }
});

// Print / Save PDF Pass (clean print scope)
document.getElementById("printPassBtn").addEventListener("click", () => {
  document.body.classList.remove("printing-receipt");
  document.body.classList.add("printing-pass");
  window.print();
});

// Join Club Form -> Launches CampusPay Checkout for paid clubs (or joins free clubs instantly)
document.getElementById("joinClubForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const clubId = Number(document.getElementById("modalClubId").value);
  const club = getAllClubs().find((c) => c.id === clubId);
  if (!club) return;

  const formData = {
    studentName: document.getElementById("studentName").value.trim(),
    regNo: document.getElementById("studentRegNo").value.trim(),
    dept: document.getElementById("studentDept").value,
    email: document.getElementById("studentEmail").value.trim()
  };

  studentProfile = { ...formData };
  saveStorage("cp_studentProfile", studentProfile);
  joinModal.hide();

  const fee = Number(club.fee) || 0;
  if (fee > 0) {
    setTimeout(() => {
      CampusPay.openCheckout(
        {
          type: "club",
          itemId: club.id,
          itemTitle: club.name,
          itemSubtitle: `Semester Membership • ${club.category}`,
          amount: fee,
          ...formData
        },
        (txn) => {
          if (!joinedClubs.some((item) => item.clubId === clubId)) {
            joinedClubs.push({
              clubId,
              clubName: club.name,
              ...formData,
              payId: txn.payId,
              amountPaid: txn.amount
            });
            saveStorage("cp_joinedClubs", joinedClubs);
          }
          updateUI();
          showIsland(`Paid ${CampusPay.formatINR(txn.amount)} • Welcome to ${club.name}`);
        }
      );
    }, 240);
  } else {
    if (!joinedClubs.some((item) => item.clubId === clubId)) {
      joinedClubs.push({
        clubId,
        clubName: club.name,
        ...formData,
        payId: null,
        amountPaid: 0
      });
      saveStorage("cp_joinedClubs", joinedClubs);
    }
    updateUI();
    showIsland(`Welcome to ${club.name}`);
  }
});

// Propose New Club Form
document.getElementById("proposeClubForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const newClub = {
    id: Date.now(),
    name: document.getElementById("newClubName").value.trim(),
    category: document.getElementById("newClubCategory").value,
    fee: Math.max(0, Number(document.getElementById("newClubFee").value) || 0),
    lead: document.getElementById("newClubLead").value.trim(),
    description: document.getElementById("newClubDesc").value.trim(),
    sdgAligned: document.getElementById("newClubSdg").checked,
    members: 1,
    schedule: "Fridays, 4:00 PM • Campus Innovation Hub",
    tags: "New Student Initiative"
  };

  customClubs.push(newClub);
  saveStorage("cp_customClubs", customClubs);
  e.target.reset();
  document.getElementById("newClubLead").value = "Shahin Shiffa";
  document.getElementById("newClubFee").value = "149";
  proposeModal.hide();
  updateUI();
  showIsland(`Launched "${newClub.name}"`);
});

// Category Filters & Search
document.querySelectorAll("#categoryFilters .segment-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#categoryFilters .segment-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    activeCategory = btn.dataset.category;
    positionThumb(document.getElementById("categoryFilters"), document.getElementById("segmentThumb"), ".segment-btn.active", 5);
    renderClubs();
  });
});

clubSearch.addEventListener("input", renderClubs);

// iOS Sheet-Depth Scaling on Modal Open/Close
document.querySelectorAll(".modal").forEach((modalEl) => {
  modalEl.addEventListener("show.bs.modal", () => document.body.classList.add("sheet-active"));
  modalEl.addEventListener("hidden.bs.modal", () => {
    if (!document.querySelector(".modal.show")) document.body.classList.remove("sheet-active");
  });
});

// 3D Spatial Tilt + Magnetic CTA Gravity
document.addEventListener("mousemove", (e) => {
  const card = e.target.closest(".tilt-card");
  if (card) {
    const r = card.getBoundingClientRect();
    const rx = ((e.clientY - r.top) / r.height - 0.5) * -6;
    const ry = ((e.clientX - r.left) / r.width - 0.5) * 6;
    card.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-4px)`;
  }

  const mag = e.target.closest(".magnetic");
  if (mag) {
    const r = mag.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) * 0.14;
    const dy = (e.clientY - (r.top + r.height / 2)) * 0.14;
    mag.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
  }
});

document.addEventListener("mouseout", (e) => {
  const card = e.target.closest(".tilt-card");
  if (card && !card.contains(e.relatedTarget)) card.style.transform = "";
  const mag = e.target.closest(".magnetic");
  if (mag && !mag.contains(e.relatedTarget)) mag.style.transform = "";
});

// Scroll Progress Hairline & 3D Z-Depth Unfold
window.addEventListener("scroll", () => {
  const docH = document.documentElement.scrollHeight - window.innerHeight;
  const pct = docH > 0 ? (window.scrollY / docH) * 100 : 0;
  document.getElementById("scrollProgress").style.width = `${pct}%`;
}, { passive: true });

const zObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        zObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.1 }
);
document.querySelectorAll(".reveal-z").forEach((el) => zObserver.observe(el));

// Animated Counter Roll-Up on Load
function animateCounters() {
  document.querySelectorAll("[data-count]").forEach((el) => {
    const target = Number(el.textContent) || Number(el.dataset.count);
    let current = 0;
    const step = Math.max(1, Math.ceil(target / 28));
    const timer = setInterval(() => {
      current += step;
      if (current >= target) {
        el.textContent = target;
        clearInterval(timer);
      } else {
        el.textContent = current;
      }
    }, 20);
  });
}

function syncAllThumbs() {
  positionThumb(document.getElementById("themeSwitcher"), document.getElementById("themeThumb"), ".theme-opt.active", 4);
  positionThumb(document.getElementById("categoryFilters"), document.getElementById("segmentThumb"), ".segment-btn.active", 5);
}

window.addEventListener("resize", syncAllThumbs);

// Initial Boot
applyTheme(loadStorage("cp_theme", "burgundy"), false);
updateUI();
animateCounters();
requestAnimationFrame(syncAllThumbs);
