import { auth, db } from "./firebase.js";

import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  ref,
  get
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const form = document.getElementById("adminLoginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const button = document.getElementById("submitBtn");
const message = document.getElementById("message");

function showMessage(text, success=false) {
  message.style.display = "block";
  message.style.background = success ? "#e8f7ee" : "#fff0f0";
  message.style.color = success ? "#176B48" : "#b42318";
  message.textContent = text;
}

async function checkAdmin(user) {
  if (!user) return false;
  const snapshot = await get(ref(db, "admins/" + user.uid));
  const data = snapshot.val();
  return !!(data && data.role === "admin" && data.active === true);
}

onAuthStateChanged(auth, async user => {
  if (!user) return;
  try {
    if (await checkAdmin(user)) {
      window.location.replace("admin.html");
    } else {
      await signOut(auth);
      showMessage("यो खाता Admin होइन। Admin अनुमति भएको खाताबाट मात्र प्रवेश गर्नुहोस्।");
    }
  } catch (error) {
    console.error(error);
    showMessage("Admin अधिकार जाँच हुन सकेन। इन्टरनेट र Firebase अनुमति जाँच गर्नुहोस्।");
  }
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (button.disabled) return;

  button.disabled = true;
  button.textContent = "जाँच हुँदैछ...";
  message.style.display = "none";

  try {
    const result = await signInWithEmailAndPassword(
      auth,
      emailInput.value.trim(),
      passwordInput.value
    );

    if (!(await checkAdmin(result.user))) {
      await signOut(auth);
      showMessage("प्रवेश अस्वीकृत भयो। यो खाता Admin होइन वा Admin अनुमति निष्क्रिय छ।");
      return;
    }

    showMessage("Admin Login सफल भयो। Dashboard खोलिँदैछ...", true);
    window.location.replace("admin.html");

  } catch (error) {
    console.error(error);
    if (auth.currentUser) await signOut(auth);
    showMessage("Login सफल भएन। Email, Password र इन्टरनेट जाँच गर्नुहोस्।");
  } finally {
    button.disabled = false;
    button.textContent = "Admin Login";
  }
});
