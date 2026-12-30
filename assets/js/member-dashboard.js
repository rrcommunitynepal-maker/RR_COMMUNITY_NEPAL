import { auth, db } from "../../firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  ref,
  get
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const $ = (id) => document.getElementById(id);

let currentMember = null;
let currentUser = null;

function isEnglish() {
  return localStorage.getItem("rrcn-language") === "en";
}

function message(ne, en) {
  $("dashboardMessage").textContent = isEnglish() ? en : ne;
}

function translateStatus(status) {
  const labels = {
    pending: ["प्रक्रियाधीन", "Pending"],
    under_review: ["समीक्षामा", "Under Review"],
    approved: ["स्वीकृत", "Approved"],
    rejected: ["अस्वीकृत", "Rejected"]
  };

  const label = labels[status] || labels.pending;
  return isEnglish() ? label[1] : label[0];
}

function updateMemberLanguage() {
  if (!currentMember || !currentUser) return;

  const member = currentMember;
  const name = member.fullName || "सदस्य";
  const status = member.status || "pending";

  $("welcomeMessage").textContent = isEnglish()
    ? `Welcome, ${name}!`
    : `स्वागत छ, ${name}!`;

  $("applicationStatus").textContent = translateStatus(status);

  if (status === "approved") {
    $("memberId").textContent = member.memberId ||
      (isEnglish() ? "Awaiting issuance" : "जारी हुन बाँकी");
  } else {
    $("memberId").textContent = isEnglish()
      ? "Available after approval"
      : "स्वीकृत भएपछि उपलब्ध हुनेछ";
  }
}

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.replace("login.html");
    return;
  }

  currentUser = user;

  try {
    const adminCheck = await get(ref(db, `admins/${user.uid}`));

    if (adminCheck.exists() && adminCheck.val() === true) {
      await signOut(auth);
      window.location.replace("admin-login.html");
      return;
    }

    const snapshot = await get(
      ref(db, `membershipApplications/${user.uid}`)
    );

    if (!snapshot.exists()) {
      message(
        "तपाईंको सदस्यता आवेदन भेटिएन।",
        "Membership application not found."
      );
      return;
    }

    currentMember = snapshot.val();

    $("memberName").textContent = currentMember.fullName || "-";
    $("memberEmail").textContent = currentMember.email || user.email || "-";
    $("memberPhone").textContent = currentMember.phone || "-";
    $("memberDob").textContent = currentMember.dob || "-";

    updateMemberLanguage();

  } catch (error) {
    console.error(error);
    message(
      "विवरण ल्याउन समस्या भयो।",
      "Could not load member details."
    );
  }
});

$("language")?.addEventListener("change", () => {
  setTimeout(updateMemberLanguage, 0);
});

$("logoutButton")?.addEventListener("click", async () => {
  await signOut(auth);
  window.location.replace("login.html");
});
