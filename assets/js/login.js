import { auth, db } from "../../firebase.js";

import {
  signInWithEmailAndPassword,
  setPersistence,
  browserLocalPersistence,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  ref,
  get
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const form = document.getElementById("loginForm");
const identifier = document.getElementById("loginIdentifier");
const password = document.getElementById("password");
const button = document.getElementById("loginButton");
const message = document.getElementById("loginMessage");

form?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = identifier.value.trim();
  const pass = password.value;

  if (!email || !pass) {
    message.textContent = "इमेल र पासवर्ड लेख्नुहोस्।";
    return;
  }

  button.disabled = true;
  message.textContent = "Login हुँदैछ...";

  try {
    await setPersistence(auth, browserLocalPersistence);
    const result = await signInWithEmailAndPassword(auth, email, pass);
    const user = result.user;

    const adminSnapshot = await get(ref(db, `admins/${user.uid}`));

    if (adminSnapshot.exists() && adminSnapshot.val() === true) {
      await signOut(auth);
      message.textContent = "यो Admin खाता हो। कृपया Admin Login प्रयोग गर्नुहोस्।";
      return;
    }

    window.location.replace("member-dashboard.html");

  } catch (error) {
    console.error(error);
    message.textContent =
      error.code === "auth/invalid-credential"
        ? "इमेल वा पासवर्ड गलत छ।"
        : "Login हुन सकेन। कृपया फेरि प्रयास गर्नुहोस्।";
  } finally {
    button.disabled = false;
  }
});
