import { auth, db } from "../../firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  ref,
  get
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
