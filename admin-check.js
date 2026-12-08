
import { auth, db } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  ref,
  get
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const loading = document.getElementById("loading");
const denied = document.getElementById("denied");
const dashboard = document.getElementById("dashboard");
const deniedMessage = document.getElementById("deniedMessage");

let checked = false;

function showDenied(message) {
  loading.style.display = "none";
  dashboard.style.display = "none";
  denied.style.display = "flex";
  deniedMessage.textContent = message;
}

document.getElementById("backButton").addEventListener("click", () => {
  window.location.href = "login.html";
});

onAuthStateChanged(auth, async (user) => {
  if (checked) return;
  checked = true;

  if (!user) {
    showDenied("पहिले आफ्नो Admin खाताबाट Login गर्नुहोस्।");
    return;
  }

  try {
    const snapshot = await get(ref(db, "admins/" + user.uid));
    const admin = snapshot.val();

    if (!admin || admin.role !== "admin" || admin.active !== true) {
      await signOut(auth);
      showDenied("तपाईंको खातामा Admin अनुमति छैन।");
      return;
    }

    document.getElementById("adminEmail").textContent =
      "लगइन इमेल: " + (user.email || "Email उपलब्ध छैन");

    loading.style.display = "none";
    denied.style.display = "none";
    dashboard.style.display = "block";

  } catch (error) {
    console.error(error);
    showDenied("Admin अधिकार जाँच हुन सकेन। Firebase Database Rules र इन्टरनेट जाँच गर्नुहोस्।");
  }
});

document.getElementById("logoutBtn").addEventListener("click", async () => {
  try {
    await signOut(auth);
    window.location.href = "login.html";
  } catch (error) {
    alert("Logout हुन सकेन। फेरि प्रयास गर्नुहोस्।");
  }
});

window.comingSoon = function(name) {
  alert(name + " प्रणाली अझै निर्माण हुँदैछ। तयार भएपछि मात्र सञ्चालन गरिनेछ।");
};
