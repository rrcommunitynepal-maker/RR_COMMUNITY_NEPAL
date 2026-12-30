import { auth, db } from "../../firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  ref,
  get,
  update
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const list = document.getElementById("memberList");
const message = document.getElementById("memberMessage");
const searchInput = document.getElementById("memberSearch");
const statusFilter = document.getElementById("statusFilter");
const logoutButton = document.getElementById("logoutButton");

let allApplications = [];

function language() {
  return localStorage.getItem("rrcn-language") || "ne";
}

function say(ne, en) {
  if (message) {
    message.textContent = language() === "en" ? en : ne;
  }
}

function addDetail(container, label, value) {
  const item = document.createElement("div");
  const strong = document.createElement("strong");
  strong.textContent = label + ": ";

  const span = document.createElement("span");
  span.textContent = value || "—";

  item.append(strong, span);
  container.appendChild(item);
}

function statusText(status) {
  const names = {
    pending: ["विचाराधीन", "Pending"],
    under_review: ["जाँच हुँदै", "Under review"],
    approved: ["स्वीकृत", "Approved"],
    rejected: ["अस्वीकृत", "Rejected"]
  };

  const pair = names[status] || ["अज्ञात", "Unknown"];
  return language() === "en" ? pair[1] : pair[0];
}

function createMemberCard(uid, application) {
  const card = document.createElement("article");
  card.className = "member-card";

  const heading = document.createElement("h3");
  heading.textContent = application.fullName || "नाम उल्लेख नभएको";
  card.appendChild(heading);

  const status = document.createElement("span");
  status.className = "member-status " + (application.status || "pending");
  status.textContent = statusText(application.status || "pending");
  card.appendChild(status);

  const details = document.createElement("div");
  details.className = "member-details";

  addDetail(details, language() === "en" ? "Phone" : "फोन", application.phone);
  addDetail(details, language() === "en" ? "Email" : "इमेल", application.email);
  addDetail(details, language() === "en" ? "Date of Birth" : "जन्ममिति", application.dob);
  addDetail(details, language() === "en" ? "Member ID" : "सदस्य ID", application.memberId);

  addDetail(
    details,
    language() === "en" ? "Application Date" : "आवेदन मिति",
    application.createdAt
      ? new Date(application.createdAt).toLocaleString()
      : "—"
  );

  card.appendChild(details);

  const buttons = document.createElement("div");
  buttons.className = "member-buttons";

  if (application.status !== "approved") {
    const approve = document.createElement("button");
    approve.className = "admin-btn green";
    approve.textContent = language() === "en"
      ? "Approve & Assign ID"
      : "स्वीकृत गरी ID दिनुहोस्";

    approve.addEventListener("click", () => approveApplication(uid));
    buttons.appendChild(approve);

    const reject = document.createElement("button");
    reject.className = "admin-btn red";
    reject.textContent = language() === "en" ? "Reject" : "अस्वीकृत";

    reject.addEventListener("click", () => rejectApplication(uid));
    buttons.appendChild(reject);
  } else {
    const locked = document.createElement("span");
    locked.className = "admin-btn light";
    locked.textContent = language() === "en"
      ? "Approved — Member ID protected"
      : "स्वीकृत — Member ID सुरक्षित";

    buttons.appendChild(locked);
  }

  card.appendChild(buttons);
  return card;
}

function renderApplications() {
  if (!list) return;

  const query = (searchInput.value || "").trim().toLowerCase();
  const selectedStatus = statusFilter.value;

  const filtered = allApplications.filter(({ application }) => {
    const status = application.status || "pending";

    const searchable = [
      application.fullName,
      application.phone,
      application.email,
      application.memberId
    ].join(" ").toLowerCase();

    return (
      (selectedStatus === "all" || status === selectedStatus) &&
      searchable.includes(query)
    );
  });

  list.replaceChildren();

  if (!filtered.length) {
    const empty = document.createElement("p");
    empty.className = "admin-empty";
    empty.textContent = language() === "en"
      ? "No matching applications found."
      : "मिल्दो आवेदन भेटिएन।";

    list.appendChild(empty);
    return;
  }

  filtered.forEach(({ uid, application }) => {
    list.appendChild(createMemberCard(uid, application));
  });
}

async function loadApplications() {
  const snapshot = await get(ref(db, "membershipApplications"));

  allApplications = [];

  if (snapshot.exists()) {
    const data = snapshot.val();

    allApplications = Object.entries(data).map(([uid, application]) => ({
      uid,
      application
    }));
  }

  renderApplications();
}

function makeMemberId(existingIds) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  let memberId;

  do {
    const part = () =>
      Array.from({ length: 4 }, () =>
        chars[Math.floor(Math.random() * chars.length)]
      ).join("");

    memberId = `RRN-${part()}-${part()}`;
  } while (existingIds.has(memberId));

  return memberId;
}

async function approveApplication(uid) {
  const current = allApplications.find(item => item.uid === uid);

  if (!current || current.application.status === "approved") return;

  const confirmText = language() === "en"
    ? "Approve this application, assign a Member ID and create secure verification?"
    : "यो आवेदन स्वीकृत गरी Member ID र सुरक्षित QR Verification बनाउने हो?";

  if (!confirm(confirmText)) return;

  try {
    const existingIds = new Set(
      allApplications
        .map(item => item.application.memberId)
        .filter(Boolean)
    );

    const memberId = makeMemberId(existingIds);

    const randomBytes = new Uint8Array(32);
    crypto.getRandomValues(randomBytes);

    const token = Array.from(randomBytes)
      .map(byte => byte.toString(16).padStart(2, "0"))
      .join("");

    const fullName = current.application.fullName;

    const updates = {
      [`membershipApplications/${uid}/status`]: "approved",
      [`membershipApplications/${uid}/memberId`]: memberId,
      [`memberVerificationTokens/${uid}/token`]: token,
      [`publicMemberVerifications/${token}`]: {
        fullName,
        memberId,
        status: "approved"
      }
    };

    await update(ref(db), updates);

    say(
      `आवेदन स्वीकृत भयो। Member ID: ${memberId}`,
      `Application approved. Member ID: ${memberId}`
    );

    await loadApplications();

  } catch (error) {
    console.error("Approval and QR setup failed:", error);

    say(
      "स्वीकृति र QR Verification तयार हुन सकेन। Firebase नियम जाँच गर्नुहोस्।",
      "Approval and QR verification setup failed. Please check Firebase rules."
    );
  }
}

async function rejectApplication(uid) {
  const current = allApplications.find(item => item.uid === uid);

  if (!current || current.application.status === "approved") return;

  const confirmText = language() === "en"
    ? "Are you sure you want to reject this application?"
    : "यो आवेदन अस्वीकृत गर्ने निश्चित हो?";

  if (!confirm(confirmText)) return;

  try {
    await update(ref(db, `membershipApplications/${uid}`), {
      status: "rejected"
    });

    say("आवेदन अस्वीकृत गरियो।", "Application rejected.");

    await loadApplications();

  } catch (error) {
    console.error(error);

    say(
      "अस्वीकृत गर्न सकिएन। Firebase नियम जाँच गर्नुहोस्।",
      "Rejection failed. Please check Firebase rules."
    );
  }
}

searchInput?.addEventListener("input", renderApplications);
statusFilter?.addEventListener("change", renderApplications);

logoutButton?.addEventListener("click", async () => {
  await signOut(auth);
  window.location.replace("admin-login.html");
});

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

    await loadApplications();

    say(
      "सदस्य आवेदन लोड भयो।",
      "Member applications loaded."
    );

  } catch (error) {
    console.error(error);

    say(
      "आवेदन लोड हुन सकेन। Firebase नियम र इन्टरनेट जाँच गर्नुहोस्।",
      "Could not load applications. Check Firebase rules and internet."
    );
  }
});
