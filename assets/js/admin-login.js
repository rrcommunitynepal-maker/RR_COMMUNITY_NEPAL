import { auth, db } from "../../firebase.js";
import {
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  ref,
  get
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const form = document.getElementById("adminLoginForm");
const emailInput = document.getElementById("adminEmail");
const passwordInput = document.getElementById("adminPassword");
const button = document.getElementById("adminLoginButton");
const message = document.getElementById("adminLoginMessage");

function language() {
  return localStorage.getItem("rrcn-language") || "ne";
}

function showMessage(ne, en) {
  message.textContent = language() === "en" ? en : ne;
}

form?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    showMessage("इमेल र पासवर्ड भर्नुहोस्।", "Enter your email and password.");
    return;
  }

  button.disabled = true;
  showMessage("जाँच हुँदैछ, कृपया पर्खनुहोस्...", "Verifying, please wait...");

  try {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    const user = credential.user;

    const adminSnapshot = await get(ref(db, `admins/${user.uid}`));

    if (!adminSnapshot.exists() || adminSnapshot.val() !== true) {
      await signOut(auth);
      showMessage(
        "यो खातालाई Admin अनुमति दिइएको छैन।",
        "This account is not authorized as an Admin."
      );
      return;
    }

    showMessage("सफल भयो। Admin Dashboard खोलिँदैछ...", "Success. Opening Admin Dashboard...");
    window.location.replace("admin.html");

  } catch (error) {
    console.error("Admin login error:", error);

    const messages = {
      "auth/invalid-credential": ["इमेल वा पासवर्ड गलत छ।", "Incorrect email or password."],
      "auth/invalid-email": ["इमेल ठेगाना सही छैन।", "Invalid email address."],
      "auth/too-many-requests": ["धेरै प्रयास भए। केही समयपछि पुनः प्रयास गर्नुहोस्।", "Too many attempts. Try again later."],
      "auth/network-request-failed": ["इन्टरनेट जडान जाँच गर्नुहोस्।", "Check your internet connection."]
    };

    const text = messages[error.code] || [
      "लगइन हुन सकेन। कृपया पुनः प्रयास गर्नुहोस्।",
      "Login failed. Please try again."
    ];

    showMessage(text[0], text[1]);
  } finally {
    button.disabled = false;
  }
});
