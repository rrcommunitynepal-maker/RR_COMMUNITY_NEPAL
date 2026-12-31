import { auth, db } from "../../firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  ref,
  get,
  set,
  onValue
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const message = document.getElementById("dashboardMessage");
const logoutButton = document.getElementById("logoutButton");

function showMessage(ne, en) {
  const language = localStorage.getItem("rrcn-language") || "ne";
  if (message) {
    message.textContent = language === "en" ? en : ne;
  }
}

async function loadDashboard() {
  const snapshot = await get(ref(db, "membershipApplications"));
  const applications = snapshot.exists()
    ? Object.values(snapshot.val())
    : [];

  let pending = 0;
  let approved = 0;
  let rejected = 0;

  applications.forEach((item) => {
    if (item.status === "pending" || item.status === "under_review") {
      pending++;
    }
    if (item.status === "approved") approved++;
    if (item.status === "rejected") rejected++;
  });

  document.getElementById("totalCount").textContent = applications.length;
  document.getElementById("pendingCount").textContent = pending;
  document.getElementById("approvedCount").textContent = approved;
  document.getElementById("rejectedCount").textContent = rejected;

  // Membership overview: real Firebase counts
  const overviewApproved = document.getElementById("overviewApproved");
  const overviewPending = document.getElementById("overviewPending");
  const overviewRejected = document.getElementById("overviewRejected");

  if (overviewApproved) overviewApproved.textContent = approved;
  if (overviewPending) overviewPending.textContent = pending;
  if (overviewRejected) overviewRejected.textContent = rejected;

  const ring = document.querySelector(".overview-ring");
  if (ring) {
    const total = approved + pending + rejected;
    const a = total ? approved / total * 100 : 0;
    const b = total ? pending / total * 100 : 0;
    const c = total ? rejected / total * 100 : 0;
    ring.style.background = `conic-gradient(
      #239765 0% ${a}%,
      #e49a32 ${a}% ${a + b}%,
      #c94c59 ${a + b}% ${a + b + c}%,
      #e7edf5 ${a + b + c}% 100%
    )`;
  }

  // Latest five member applications
  const recentContainer = document.getElementById("recentMembers");
  if (recentContainer) {
    recentContainer.replaceChildren();

    const latest = snapshot.exists()
      ? Object.entries(snapshot.val())
          .map(([uid, application]) => ({ uid, application }))
          .sort((a, b) =>
            Number(b.application.createdAt || 0) -
            Number(a.application.createdAt || 0)
          )
          .slice(0, 5)
      : [];

    if (!latest.length) {
      const empty = document.createElement("p");
      empty.className = "admin-empty";
      empty.textContent = "अहिलेसम्म सदस्य आवेदन आएको छैन।";
      recentContainer.appendChild(empty);
    } else {
      latest.forEach(({ application }) => {
        const row = document.createElement("div");
        row.className = "recent-member";

        const details = document.createElement("div");
        const name = document.createElement("strong");
        name.textContent = application.fullName || "नाम उल्लेख नभएको";

        const date = document.createElement("small");
        date.textContent = application.createdAt
          ? new Date(application.createdAt).toLocaleDateString()
          : "मिति उपलब्ध छैन";

        details.append(name, date);

        const badge = document.createElement("span");
        const statusValue = application.status || "pending";
        badge.className = "member-status " + statusValue;

        const labels = {
          pending: "विचाराधीन",
          under_review: "जाँच हुँदै",
          approved: "स्वीकृत",
          rejected: "अस्वीकृत"
        };
        badge.textContent = labels[statusValue] || "अज्ञात";

        row.append(details, badge);
        recentContainer.appendChild(row);
      });
    }
  }
}


async function setupNewYearControl() {
  const button = document.getElementById("newYearToggleButton");
  const status = document.getElementById("newYearAdminStatus");
  if (!button || !status) return;

  const announcementRef = ref(db, "siteAnnouncements/newYear2027");

  // Nepal time: Jan 1 00:00 through Jan 3 00:00, 2027.
  const defaultData = {
    enabled: true,
    startAt: Date.UTC(2026, 11, 31, 18, 15),
    endAt: Date.UTC(2027, 0, 2, 18, 15),
    updatedAt: Date.now()
  };

  try {
    const snapshot = await get(announcementRef);
    if (!snapshot.exists()) {
      await set(announcementRef, defaultData);
    }
  } catch (error) {
    console.error("New Year initialization error:", error);
    status.textContent = "Firebase Rules Deploy आवश्यक छ।";
    button.disabled = true;
    return;
  }

  onValue(announcementRef, (snapshot) => {
    const data = snapshot.val();
    if (!data) return;

    const active = data.enabled === true &&
      Date.now() >= data.startAt &&
      Date.now() < data.endAt;

    button.textContent = data.enabled ? "Hide Popup" : "Show Popup";
    button.className = data.enabled ? "admin-btn red" : "admin-btn green";
    status.textContent = active
      ? "Popup सक्रिय छ — आगन्तुकले देख्न सक्छन्।"
      : data.enabled
        ? "समयसीमा बाहिर — Popup अहिले देखिँदैन।"
        : "Popup Admin द्वारा बन्द गरिएको छ।";
  });

  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      const snapshot = await get(announcementRef);
      const current = snapshot.val() || defaultData;

      await set(announcementRef, {
        enabled: current.enabled !== true,
        startAt: current.startAt || defaultData.startAt,
        endAt: current.endAt || defaultData.endAt,
        updatedAt: Date.now()
      });
    } catch (error) {
      console.error("New Year toggle error:", error);
      status.textContent = "परिवर्तन भएन। Firebase Rules जाँच गर्नुहोस्।";
    } finally {
      button.disabled = false;
    }
  });
}

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.replace("admin-login.html");
    return;
  }

  try {
    const adminSnapshot = await get(ref(db, `admins/${user.uid}`));

    if (!adminSnapshot.exists() || adminSnapshot.val() !== true) {
      await signOut(auth);
      window.location.replace("admin-login.html");
      return;
    }

    await setupNewYearControl();
    await loadDashboard();

    showMessage(
      "Admin अनुमति पुष्टि भयो। Dashboard तयार छ।",
      "Admin access verified. Dashboard is ready."
    );

  } catch (error) {
    console.error(error);

    showMessage(
      "डाटा लोड हुन सकेन। Firebase नियम र इन्टरनेट जाँच गर्नुहोस्।",
      "Could not load data. Check Firebase rules and internet."
    );
  }
});

logoutButton?.addEventListener("click", async () => {
  await signOut(auth);
  window.location.replace("admin-login.html");
});

// Professional dashboard mobile sidebar
const dashboardMenuButton = document.getElementById("menuBtn");
const dashboardSidebar = document.getElementById("navigation");

dashboardMenuButton?.addEventListener("click", () => {
  const isOpen = dashboardSidebar?.classList.toggle("open");
  dashboardMenuButton.setAttribute("aria-expanded", String(Boolean(isOpen)));
});
