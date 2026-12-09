import { auth, db } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  ref,
  get,
  update
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const loading = document.getElementById("loading");
const denied = document.getElementById("denied");
const deniedText = document.getElementById("deniedText");
const app = document.getElementById("app");
const message = document.getElementById("message");
const searchInput = document.getElementById("search");
const searchResults = document.getElementById("searchResults");
const appointmentPanel = document.getElementById("appointmentPanel");
const selectedMemberBox = document.getElementById("selectedMember");
const peopleList = document.getElementById("peopleList");
const saveBtn = document.getElementById("saveBtn");

let currentUser = null;
let applications = {};
let admins = {};
let officials = {};
let selectedMember = null;

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#039;"
  })[c]);
}

function showMessage(text, type) {
  message.textContent = text;
  message.className = type;
  message.style.display = "block";
  window.scrollTo({top:0,behavior:"smooth"});
}

function isMainAdmin(record) {
  return !!record &&
    record.systemRole === "main_admin" &&
    record.role === "admin" &&
    record.active === true;
}

function deny(text) {
  loading.style.display = "none";
  app.style.display = "none";
  denied.style.display = "flex";
  deniedText.textContent = text;
}

function memberMatches(member, query) {
  const values = [
    member.memberId,
    member.fullName,
    member.email,
    member.phone
  ].map(v => String(v || "").toLowerCase());
  return values.some(v => v.includes(query));
}

function renderSearchResults(matches) {
  if (!matches.length) {
    searchResults.innerHTML =
      '<p class="muted">मिल्दो Approved सदस्य भेटिएन। Member ID वा नाम जाँच्नुहोस्।</p>';
    return;
  }

  searchResults.innerHTML = matches.slice(0,30).map(member => `
    <article class="result">
      <strong>${escapeHTML(member.fullName)}</strong>
      <p class="muted">
        Member ID: ${escapeHTML(member.memberId)}<br>
        इमेल: ${escapeHTML(member.email)}<br>
        फोन: ${escapeHTML(member.phone)}
      </p>
      <button data-uid="${escapeHTML(member.applicantUid)}">यो सदस्य छान्नुहोस्</button>
    </article>
  `).join("");

  searchResults.querySelectorAll("button[data-uid]").forEach(button => {
    button.addEventListener("click", () => {
      const member = matches.find(m => m.applicantUid === button.dataset.uid);
      if (member) selectMember(member);
    });
  });
}

function selectMember(member) {
  if (!member.applicantUid || !member.memberId) {
    showMessage("सदस्यको UID वा Member ID उपलब्ध छैन।", "error");
    return;
  }

  if (member.applicantUid === currentUser.uid) {
    showMessage("Main Admin को आफ्नै नियुक्ति यो पेजबाट परिवर्तन गर्न मिल्दैन।", "error");
    return;
  }

  selectedMember = member;
  const existingAdmin = admins[member.applicantUid] || {};
  const existingOfficial = officials[member.applicantUid] || {};

  selectedMemberBox.innerHTML = `
    <strong>${escapeHTML(member.fullName)}</strong>
    <p class="muted">
      Member ID: ${escapeHTML(member.memberId)}<br>
      इमेल: ${escapeHTML(member.email)}<br>
      फोन: ${escapeHTML(member.phone)}
    </p>
  `;

  document.getElementById("systemRole").value =
    existingAdmin.systemRole === "admin" ? "admin" :
    existingAdmin.systemRole === "moderator" ? "moderator" : "none";

  const position = existingOfficial.position || "";
  const positionSelect = document.getElementById("position");
  const known = [...positionSelect.options].some(o => o.value === position);
  positionSelect.value = known ? position : (position ? "अन्य" : "");
  document.getElementById("customPosition").value =
    known ? "" : position;

  appointmentPanel.style.display = "block";
  appointmentPanel.scrollIntoView({behavior:"smooth"});
}

function searchMembers() {
  const query = searchInput.value.trim().toLowerCase();
  if (query.length < 2) {
    showMessage("कम्तीमा २ अक्षर वा Member ID लेख्नुहोस्।", "error");
    return;
  }

  const matches = Object.values(applications).filter(a =>
    a &&
    a.status === "approved" &&
    a.memberId &&
    a.applicantUid &&
    memberMatches(a, query)
  );

  renderSearchResults(matches);
}

function renderPeople() {
  const ids = new Set([
    ...Object.keys(admins),
    ...Object.keys(officials)
  ]);

  const rows = [...ids].filter(uid => {
    const a = admins[uid] || {};
    const o = officials[uid] || {};
    return a.systemRole !== "main_admin" &&
      (a.fullName || o.fullName || a.memberId || o.memberId);
  });

  if (!rows.length) {
    peopleList.innerHTML =
      '<p class="muted">अहिलेसम्म अन्य Admin वा पदाधिकारी नियुक्त भएका छैनन्।</p>';
    return;
  }

  peopleList.innerHTML = rows.map(uid => {
    const a = admins[uid] || {};
    const o = officials[uid] || {};
    const role = a.systemRole === "admin" ? "Admin" :
      a.systemRole === "moderator" ? "Moderator" : "सिस्टम अधिकार छैन";
    const status = a.active === true ? "सक्रिय" :
      a.systemRole ? "निष्क्रिय" : "पदाधिकारी";
    return `
      <article class="person">
        <strong>${escapeHTML(o.fullName || a.fullName || "नाम उपलब्ध छैन")}</strong>
        <p class="muted">
          Member ID: ${escapeHTML(o.memberId || a.memberId || "उपलब्ध छैन")}<br>
          सिस्टम भूमिका: ${escapeHTML(role)}<br>
          संस्थागत पद: ${escapeHTML(o.position || "तोकिएको छैन")}<br>
          अवस्था: ${escapeHTML(status)}
        </p>
        ${a.systemRole && a.active === true
          ? `<button class="danger" data-disable="${escapeHTML(uid)}">सिस्टम अधिकार निष्क्रिय</button>`
          : ""}
      </article>
    `;
  }).join("");

  peopleList.querySelectorAll("button[data-disable]").forEach(button => {
    button.addEventListener("click", () => disableAdmin(button.dataset.disable, button));
  });
}

async function reloadData() {
  const [applicationSnap, adminSnap, officialSnap] = await Promise.all([
    get(ref(db, "membershipApplications")),
    get(ref(db, "admins")),
    get(ref(db, "organizationOfficials"))
  ]);

  applications = applicationSnap.exists() ? applicationSnap.val() : {};
  admins = adminSnap.exists() ? adminSnap.val() : {};
  officials = officialSnap.exists() ? officialSnap.val() : {};

  renderPeople();
}

async function saveAppointment() {
  if (!selectedMember) {
    showMessage("पहिले Approved सदस्य छान्नुहोस्।", "error");
    return;
  }

  const uid = selectedMember.applicantUid;
  if (uid === currentUser.uid || admins[uid]?.systemRole === "main_admin") {
    showMessage("Main Admin को अधिकार परिवर्तन गर्न मिल्दैन।", "error");
    return;
  }

  const systemRole = document.getElementById("systemRole").value;
  const selectedPosition = document.getElementById("position").value;
  const customPosition = document.getElementById("customPosition").value.trim();
  const position = selectedPosition === "अन्य" ? customPosition : selectedPosition;

  if (selectedPosition === "अन्य" && !customPosition) {
    showMessage("अन्य पद छान्नुभएको छ। पदको नाम लेख्नुहोस्।", "error");
    return;
  }

  if (systemRole === "none" && !position) {
    showMessage("कम्तीमा सिस्टम अधिकार वा संस्थागत पद छान्नुहोस्।", "error");
    return;
  }

  const now = Date.now();
  const eventId = "AUD" + now.toString(36).toUpperCase() +
    Math.random().toString(36).slice(2,7).toUpperCase();

  const previous = admins[uid] || {};
  const previousOfficial = officials[uid] || {};
  const updates = {};

  if (systemRole === "admin" || systemRole === "moderator") {
    updates["admins/" + uid] = {
      ...previous,
      role: systemRole,
      systemRole,
      active: true,
      fullName: selectedMember.fullName || "",
      email: selectedMember.email || "",
      memberId: selectedMember.memberId,
      appointedBy: currentUser.uid,
      appointedAt: previous.appointedAt || now,
      updatedAt: now
    };
  } else if (previous.systemRole && previous.systemRole !== "main_admin") {
    updates["admins/" + uid + "/active"] = false;
    updates["admins/" + uid + "/updatedAt"] = now;
  }

  if (position) {
    updates["organizationOfficials/" + uid] = {
      fullName: selectedMember.fullName || "",
      email: selectedMember.email || "",
      phone: selectedMember.phone || "",
      memberId: selectedMember.memberId,
      applicantUid: uid,
      position,
      active: true,
      appointedBy: currentUser.uid,
      appointedAt: previousOfficial.appointedAt || now,
      updatedAt: now
    };
  } else {
    updates["organizationOfficials/" + uid] = null;
  }

  updates["adminAudit/" + eventId] = {
    targetUid: uid,
    memberId: selectedMember.memberId,
    memberName: selectedMember.fullName || "",
    previousSystemRole: previous.systemRole || "none",
    newSystemRole: systemRole,
    previousPosition: previousOfficial.position || "",
    newPosition: position || "",
    action: "appointment_update",
    performedBy: currentUser.uid,
    performedByEmail: currentUser.email || "",
    timestamp: now
  };

  saveBtn.disabled = true;
  saveBtn.textContent = "सुरक्षित हुँदैछ...";

  try {
    await update(ref(db), updates);
    await reloadData();
    showMessage(
      "नियुक्ति तथा इतिहास सुरक्षित भयो।",
      "success"
    );
    appointmentPanel.style.display = "none";
    selectedMember = null;
  } catch (error) {
    console.error(error);
    showMessage(
      error.code === "PERMISSION_DENIED"
        ? "Firebase Rules ले अनुमति दिएन। नयाँ Admin Management Rules लागू भएको छ कि जाँच गर्नुहोस्।"
        : "नियुक्ति सुरक्षित हुन सकेन। इन्टरनेट र Firebase जडान जाँच गर्नुहोस्।",
      "error"
    );
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = "नियुक्ति सुरक्षित गर्नुहोस्";
  }
}

async function disableAdmin(uid, button) {
  const record = admins[uid];
  if (!record || record.systemRole === "main_admin") return;

  if (!confirm("यो व्यक्तिको सिस्टम अधिकार निष्क्रिय गर्ने हो?")) return;

  button.disabled = true;
  const now = Date.now();
  const eventId = "AUD" + now.toString(36).toUpperCase() +
    Math.random().toString(36).slice(2,7).toUpperCase();

  try {
    await update(ref(db), {
      ["admins/" + uid + "/active"]: false,
      ["admins/" + uid + "/updatedAt"]: now,
      ["adminAudit/" + eventId]: {
        targetUid: uid,
        memberId: record.memberId || "",
        memberName: record.fullName || "",
        previousSystemRole: record.systemRole || "",
        newSystemRole: record.systemRole || "",
        action: "deactivated",
        performedBy: currentUser.uid,
        performedByEmail: currentUser.email || "",
        timestamp: now
      }
    });
    await reloadData();
    showMessage("सिस्टम अधिकार निष्क्रिय भयो।", "success");
  } catch (error) {
    console.error(error);
    showMessage("अधिकार निष्क्रिय गर्न सकिएन। Firebase Rules जाँच गर्नुहोस्।", "error");
    button.disabled = false;
  }
}

document.getElementById("searchBtn").addEventListener("click", searchMembers);
searchInput.addEventListener("keydown", event => {
  if (event.key === "Enter") searchMembers();
});
saveBtn.addEventListener("click", saveAppointment);

onAuthStateChanged(auth, async user => {
  if (!user) {
    deny("पहिले Admin खाताबाट Login गर्नुहोस्।");
    return;
  }

  try {
    await user.reload();
    currentUser = auth.currentUser;

    if (!currentUser.emailVerified) {
      deny("Verified Email भएको खाताबाट मात्र प्रवेश गर्न मिल्छ।");
      return;
    }

    const adminSnap = await get(ref(db, "admins/" + currentUser.uid));
    const admin = adminSnap.val();

    if (!isMainAdmin(admin)) {
      deny("यो पेज Main Admin का लागि मात्र उपलब्ध छ।");
      return;
    }

    await reloadData();
    loading.style.display = "none";
    app.style.display = "block";

  } catch (error) {
    console.error(error);
    deny("अधिकार जाँच वा डेटा लोड हुन सकेन। Firebase Rules र इन्टरनेट जाँच गर्नुहोस्।");
  }
});
