import { auth, db } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  ref,
  get
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const OTP_WEB_APP_URL =
  "https://script.google.com/macros/s/AKfycbwoYXWdWI0r1iA13Wr6fqHYsjqZGmefhiVAjtuDyv8Cba4ZNanOIhBcrkcFuqzDZ9aS/exec";

const form = document.getElementById("authForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const message = document.getElementById("message");
const submitBtn = document.getElementById("submitBtn");

const loginTab = document.getElementById("loginTab");
const registerTab = document.getElementById("registerTab");
const formTitle = document.getElementById("formTitle");
const forgotLink = document.getElementById("forgotLink");

const otpPanel = document.getElementById("otpPanel");
const otpTitle = document.getElementById("otpTitle");
const otpDescription = document.getElementById("otpDescription");
const otpCode = document.getElementById("otpCode");
function renderOtpBoxes(state = "") {
  const visual = document.querySelector(".otp-visual");
  if (!visual) return;

  visual.classList.remove("otp-valid", "otp-invalid");
  if (state === "valid") visual.classList.add("otp-valid");
  if (state === "invalid") visual.classList.add("otp-invalid");

  const digits = String(otpCode.value || "");
  visual.querySelectorAll(".otp-digit").forEach((box, index) => {
    box.textContent = digits[index] || "";
  });
}

const otpStatus = document.getElementById("otpStatus");
const resendOtpBtn = document.getElementById("resendOtpBtn");

const otpFrame = document.getElementById("rrnOtpFrame");

let currentMode = "login";
let otpPurpose = null;
let otpBusy = false;
let otpVerified = false;
let otpVerifiedEmail = "";
let otpVerifiedPassword = "";

function showMessage(text, success = false) {
  message.style.display = "block";
  message.style.background = success ? "#e7f7ec" : "#fff0f0";
  message.style.color = success ? "#176b35" : "#a32121";
  message.textContent = text;
}

function showOtpStatus(text, success = false) {
  otpStatus.style.color = success ? "#176B48" : "#B82D3B";
  otpStatus.textContent = text;
}

function setMode(mode) {
  currentMode = mode;
  otpPurpose = null;
  otpBusy = false;
  otpVerified = false;
  otpVerifiedEmail = "";
  otpVerifiedPassword = "";

  otpPanel.style.display = mode === "register" ? "block" : "none";
  otpCode.value = "";
  renderOtpBoxes();
  otpCode.disabled = false;
  message.style.display = "none";

  loginTab.classList.toggle("active", mode === "login");
  registerTab.classList.toggle("active", mode === "register");

  formTitle.textContent = mode === "login"
    ? "आफ्नो खातामा लगइन गर्नुहोस्"
    : "नयाँ सदस्य खाता दर्ता गर्नुहोस्";

  submitBtn.textContent = mode === "login"
    ? "लगइन गर्नुहोस्"
    : "खाता बनाउनुहोस्";

  passwordInput.autocomplete =
    mode === "login" ? "current-password" : "new-password";

  forgotLink.style.display =
    mode === "login" ? "block" : "none";
}

loginTab.addEventListener("click", () => setMode("login"));
registerTab.addEventListener("click", () => setMode("register"));

emailInput.addEventListener("input", () => {
  if (otpVerified) {
    otpVerified = false;
    otpVerifiedEmail = "";
    otpVerifiedPassword = "";
    otpPurpose = null;
    otpCode.value = "";
    renderOtpBoxes();
    otpCode.disabled = false;
    resendOtpBtn.disabled = false;
    resendOtpBtn.textContent = "Send OTP";
    showOtpStatus("इमेल परिवर्तन भयो। फेरि OTP पठाउनुहोस्।");
  }
});

passwordInput.addEventListener("input", () => {
  if (otpVerified) {
    otpVerified = false;
    otpVerifiedEmail = "";
    otpVerifiedPassword = "";
    otpPurpose = null;
    otpCode.value = "";
    renderOtpBoxes();
    otpCode.disabled = false;
    resendOtpBtn.disabled = false;
    resendOtpBtn.textContent = "Send OTP";
    showOtpStatus("पासवर्ड परिवर्तन भयो। फेरि OTP पठाउनुहोस्।");
  }
});


function translateError(error) {
  const errors = {
    "auth/email-already-in-use":
      "यो इमेलबाट पहिले नै खाता बनाइएको छ। Login गर्नुहोस्।",
    "auth/invalid-email":
      "कृपया सही इमेल ठेगाना लेख्नुहोस्।",
    "auth/weak-password":
      "पासवर्ड कम्तीमा ६ अक्षरको हुनुपर्छ।",
    "auth/invalid-credential":
      "इमेल वा पासवर्ड मिलेन।",
    "auth/user-not-found":
      "यो इमेलको खाता भेटिएन।",
    "auth/wrong-password":
      "पासवर्ड गलत छ।",
    "auth/too-many-requests":
      "धेरै प्रयास भयो। केही समयपछि फेरि प्रयास गर्नुहोस्।",
    "auth/network-request-failed":
      "इन्टरनेट जडान जाँच गर्नुहोस्।",
    "PERMISSION_DENIED":
      "Admin अधिकार जाँच गर्न Firebase Database अनुमति मिलेको छैन।"
  };

  return errors[error.code] ||
    error.message ||
    "काम पूरा भएन। फेरि प्रयास गर्नुहोस्।";
}

// OTP POST BRIDGE
const otpPendingRequests = new Map();

window.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.channel !== "RRN_OTP_BRIDGE") return;

  const pending = otpPendingRequests.get(data.requestId);
  if (!pending) return;

  clearTimeout(pending.timer);
  otpPendingRequests.delete(data.requestId);
  pending.resolve(data.result);
});

async function callOtpBridge(action, values = {}) {
  const requestId =
    Date.now().toString(36) + Math.random().toString(36).slice(2);

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      otpPendingRequests.delete(requestId);
      resolve({
        success:false,
        message:"OTP Server बाट जवाफ आएन। इन्टरनेट जाँच गर्नुहोस्।"
      });
    }, 35000);

    otpPendingRequests.set(requestId, {resolve, timer});

    const form = document.createElement("form");
    form.method = "POST";
    form.action = OTP_WEB_APP_URL;
    form.target = "rrnOtpFrame";
    form.style.display = "none";

    const fields = {
      action,
      requestId,
      email: values.email || "",
      otp: values.otp || "",
      verificationToken: values.verificationToken || ""
    };

    Object.entries(fields).forEach(([name, value]) => {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = name;
      input.value = String(value);
      form.appendChild(input);
    });

    document.body.appendChild(form);

    try {
      form.submit();
    } catch (error) {
      clearTimeout(timer);
      otpPendingRequests.delete(requestId);
      resolve({
        success:false,
        message:"OTP अनुरोध पठाउन सकिएन: " + error.message
      });
    }

    form.remove();
  });
}

// इमेलमा OTP पठाउने
async function requestOtp(purpose) {
  const email = emailInput.value.trim().toLowerCase();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showMessage("कृपया सही इमेल ठेगाना लेख्नुहोस्।");
    emailInput.focus();
    return;
  }

  if (purpose === "register" && passwordInput.value.length < 6) {
    showMessage("पासवर्ड कम्तीमा ६ अक्षरको हुनुपर्छ।");
    passwordInput.focus();
    return;
  }

  otpPurpose = purpose;
  otpPanel.style.display = "block";
  otpCode.value = "";
  renderOtpBoxes();
  otpCode.disabled = true;
  resendOtpBtn.disabled = true;

  otpTitle.textContent = purpose === "register"
    ? "नयाँ खाता दर्ता - Email OTP"
    : "पासवर्ड परिवर्तन - Email OTP";

  otpDescription.textContent = purpose === "register"
    ? "खाता बनाउनुअघि तपाईंको इमेल प्रमाणित गर्नुपर्छ। ६ अङ्क पूरा टाइप गरेपछि स्वतः जाँच हुनेछ।"
    : "पासवर्ड परिवर्तन गर्नुअघि तपाईंको इमेल प्रमाणित गर्नुपर्छ। ६ अङ्क पूरा टाइप गरेपछि स्वतः जाँच हुनेछ।";

  showOtpStatus("तपाईंको इमेलमा OTP पठाइँदैछ...", true);

  try {
    const result = await callOtpBridge("sendOtp", { email });

    if (!result || !result.success) {
      showOtpStatus(
        result?.message || "OTP पठाउन सकिएन।",
        false
      );
      resendOtpBtn.disabled = false;
      return;
    }

    showOtpStatus(
      result.message || "OTP पठाइयो। आफ्नो इमेल जाँच गर्नुहोस्।",
      true
    );

    otpCode.disabled = false;
    otpCode.focus();

  } catch (error) {
    showOtpStatus(error.message || "OTP Server मा जडान हुन सकेन।", false);
    resendOtpBtn.disabled = false;
  }
}

// OTP पुनः पठाउने
resendOtpBtn.addEventListener("click", async () => {
  if (otpBusy) return;

  const purpose = currentMode === "register"
    ? "register"
    : otpPurpose;

  if (!purpose) return;
  await requestOtp(purpose);
});

// OTP ६ अङ्क पूरा भएपछि स्वतः Verify
otpCode.addEventListener("input", async () => {
  otpCode.value = otpCode.value.replace(/[^0-9]/g, "").slice(0, 6);
  renderOtpBoxes();

  if (otpCode.value.length !== 6 || otpBusy || !otpPurpose) {
    return;
  }

  otpBusy = true;
  otpCode.disabled = true;
  resendOtpBtn.disabled = true;

  const purpose = otpPurpose;
  const email = emailInput.value.trim().toLowerCase();
  const otp = otpCode.value;

  showOtpStatus("OTP जाँच हुँदैछ...", true);

  try {
    const result = await callOtpBridge("verifyOtp", {
      email,
      otp
    });

    if (!result || !result.success || !result.verificationToken) {
      showOtpStatus(
        result?.message || "OTP मिलेन। फेरि प्रयास गर्नुहोस्।",
        false
      );

      renderOtpBoxes("invalid");
      otpCode.disabled = false;
      otpCode.focus();
      resendOtpBtn.disabled = false;
      return;
    }

    showOtpStatus("OTP सही छ। Verification Token जाँच हुँदैछ...", true);

    // एकपटक मात्र प्रयोग हुने Token स्वीकार गराउने
    const tokenResult = await callOtpBridge("redeemOtpToken", {
      email,
      verificationToken: result.verificationToken
    });

    if (!tokenResult || !tokenResult.success) {
      showOtpStatus(
        tokenResult?.message || "Verification Token स्वीकार भएन।",
        false
      );

      renderOtpBoxes("invalid");
      otpCode.disabled = false;
      resendOtpBtn.disabled = false;
      return;
    }

    if (purpose === "register") {
      otpVerified = true;
      renderOtpBoxes("valid");
      otpVerifiedEmail = email;
      otpVerifiedPassword = passwordInput.value;
      otpPurpose = null;

      showOtpStatus(
        "OTP सफलतापूर्वक प्रमाणित भयो। अब Create Account थिच्नुहोस्।",
        true
      );

      otpCode.disabled = true;
      resendOtpBtn.disabled = true;
      resendOtpBtn.textContent = "Verified";

    } else if (purpose === "reset") {
      showOtpStatus(
        "इमेल प्रमाणित भयो। Password Reset Link पठाइँदैछ...",
        true
      );

      await sendPasswordResetEmail(auth, email);

      otpPanel.style.display = "none";
      otpPurpose = null;
      otpCode.value = "";
      renderOtpBoxes();

      showMessage(
        "इमेल OTP प्रमाणित भयो। अब तपाईंको इमेलमा Firebase Password Reset Link पठाइएको छ। इमेल खोलेर नयाँ पासवर्ड राख्नुहोस्।",
        true
      );
    }

  } catch (error) {
    console.error("OTP process error:", error);

    showOtpStatus(
      translateError(error) +
      " आवश्यक भए नयाँ OTP माग्नुहोस्।",
      false
    );

    otpCode.value = "";
    renderOtpBoxes();
    otpCode.disabled = false;
    resendOtpBtn.disabled = false;

  } finally {
    otpBusy = false;
  }
});

// Login तथा Registration Form
form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = emailInput.value.trim().toLowerCase();
  const password = passwordInput.value;

  if (!email || !password) {
    showMessage("इमेल र पासवर्ड दुवै लेख्नुहोस्।");
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "कृपया पर्खनुहोस्...";

  try {
    if (currentMode === "register") {
      if (
        !otpVerified ||
        otpVerifiedEmail !== email ||
        otpVerifiedPassword !== password
      ) {
        showMessage("पहिले OTP पठाएर सही रूपमा प्रमाणित गर्नुहोस्।");
        return;
      }

      await createUserWithEmailAndPassword(auth, email, password);
      await signOut(auth);

      showMessage(
        "खाता सफलतापूर्वक बन्यो। अब इमेल र पासवर्डबाट Login गर्नुहोस्।",
        true
      );

      setMode("login");
      return;
    }

    const result = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = result.user;

    // Member Portal मा Admin खाताबाट प्रवेश निषेध
    const adminSnapshot = await get(ref(db, "admins/" + user.uid));
    const adminData = adminSnapshot.val();

    if (adminData && adminData.role === "admin" && adminData.active === true) {
      await signOut(auth);
      showMessage("यो Admin खाता हो। कृपया छुट्टै Admin Login प्रयोग गर्नुहोस्।");
      return;
    }

    showMessage("सदस्य Login सफल भयो। Profile खोलिँदैछ...", true);
    setTimeout(() => {
      window.location.href = "profile.html";
    }, 800);

  } catch (error) {
    console.error(error);

    if (auth.currentUser) {
      await signOut(auth);
    }

    showMessage(translateError(error));

  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = currentMode === "login"
      ? "लगइन गर्नुहोस्"
      : "खाता बनाउनुहोस्";
  }
});

// Forgot Password: पहिले OTP, त्यसपछि Firebase Reset Link
forgotLink.addEventListener("click", async (event) => {
  event.preventDefault();

  if (otpBusy) return;

  await requestOtp("reset");
});

// पहिले नै Login भएको खाता स्वतः सही पेजमा पठाउने
async function redirectExistingUser() {
  try {
    await auth.authStateReady();

    const user = auth.currentUser;
    if (!user) return;

    const adminSnapshot = await get(
      ref(db, "admins/" + user.uid)
    );

    const adminData = adminSnapshot.val();

    if (adminData && adminData.role === "admin" && adminData.active === true) {
      await signOut(auth);
      showMessage("Admin खाताका लागि छुट्टै Admin Login प्रयोग गर्नुहोस्।");
    } else {
      window.location.replace("profile.html");
    }

  } catch (error) {
    console.error("Existing login check:", error);
    if (auth.currentUser) await signOut(auth);
    showMessage("खाता जाँच हुन सकेन। फेरि Login गर्नुहोस्।");
  }
}

const requestedMode = new URLSearchParams(window.location.search).get("mode");
setMode(requestedMode === "register" ? "register" : "login");
redirectExistingUser();
