import { auth, db, storage } from "../../firebase.js";
import { loadCachedMemberPhoto, showCachedMemberPhoto } from "./photo-cache.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  ref,
  get
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

import {
  ref as storageRef,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-storage.js";

const $ = (id) => document.getElementById(id);

let currentMember = null;

function language() {
  return localStorage.getItem("rrcn-language") === "en" ? "en" : "ne";
}

function say(ne, en, type = "") {
  const box = $("idMessage");
  box.textContent = language() === "en" ? en : ne;
  box.className = `id-message ${type}`;
  box.hidden = false;
}

function translatePage() {
  const lang = language();
  document.documentElement.lang = lang;

  document.querySelectorAll("[data-ne][data-en]").forEach((element) => {
    const value = element.dataset[lang];
    if (value !== undefined && !element.closest("#qrCode")) {
      element.textContent = value;
    }
  });

  if (currentMember) updateCardLanguage();
}

function updateCardLanguage() {
  const member = currentMember;
  if (!member) return;

  const lang = language();
  const status = member.status || "pending";

  $("cardValidity").textContent =
    status === "approved"
      ? (lang === "en" ? "VERIFIED MEMBER" : "प्रमाणित सदस्य")
      : (lang === "en" ? "NOT VALID • PENDING" : "अमान्य • प्रक्रियामा");

  $("qrCode").textContent =
    lang === "en"
      ? "Secure verification QR is not configured yet"
      : "सुरक्षित प्रमाणीकरण QR तयार हुन बाँकी";
}

async function loadMemberPhoto(uid) {
  try {
    const snapshot = await get(ref(db, `memberProfilePhotos/${uid}`));
    if (!snapshot.exists()) {
      say("फोटोको रेकर्ड भेटिएन।", "Photo record was not found.", "error");
      return false;
    }

    const photoData = snapshot.val();
    if (!photoData.storagePath) {
      say("फोटोको Storage Path भेटिएन।", "Photo storage path was not found.", "error");
      return false;
    }

    if (photoData.storagePath.startsWith("users/")) {
      const user = auth.currentUser;
      if (!user) throw new Error("User not authenticated");

      const token = await user.getIdToken();
      await loadCachedMemberPhoto({
        uid,
        updatedAt: photoData.updatedAt,
        storagePath: photoData.storagePath,
        token,
        imageElement: $("memberPhoto")
      });
    } else {
      const url = await getDownloadURL(
        storageRef(storage, photoData.storagePath)
      );
      $("memberPhoto").src = url;
    }

    return true;
  } catch (error) {
    console.warn("Member photo could not be loaded:", error);
    say(
      `फोटो लोड भएन: ${error.message || "अज्ञात त्रुटि"}`,
      `Photo could not load: ${error.message || "Unknown error"}`,
      "error"
    );
    return false;
  }
}

async function loadCard(user) {
  const adminSnapshot = await get(ref(db, `admins/${user.uid}`));

  if (adminSnapshot.exists() && adminSnapshot.val() === true) {
    await signOut(auth);
    window.location.replace("admin-login.html");
    return;
  }

  const snapshot = await get(
    ref(db, `membershipApplications/${user.uid}`)
  );

  if (!snapshot.exists()) {
    say(
      "तपाईंको सदस्यता आवेदन भेटिएन।",
      "Your membership application was not found.",
      "error"
    );
    return;
  }

  currentMember = snapshot.val();

  $("memberName").textContent = currentMember.fullName || "—";
  $("memberId").textContent =
    currentMember.status === "approved"
      ? (currentMember.memberId || "—")
      : (language() === "en" ? "After approval" : "स्वीकृतिपछि");

  $("memberDistrict").textContent = currentMember.district || "—";

  if (currentMember.status === "approved" && currentMember.memberId) {
    $("cardValidity").classList.remove("pending");
    $("cardValidity").classList.add("verified");
  } else {
    $("cardValidity").classList.remove("verified");
    $("cardValidity").classList.add("pending");
  }

  $("cardArea").hidden = false;
  $("cardActions").hidden = false;

  const photoLoaded = await loadMemberPhoto(user.uid);
  updateCardLanguage();

  if (photoLoaded) {
    say(
      currentMember.status === "approved"
        ? "तपाईंको स्वीकृत सदस्य परिचयपत्र तयार छ।"
        : "तपाईंको आवेदन स्वीकृत भएपछि मात्र यो कार्ड मान्य हुनेछ।",
      currentMember.status === "approved"
        ? "Your approved membership card is ready."
        : "This card becomes valid only after your application is approved.",
      currentMember.status === "approved" ? "success" : ""
    );
  }
}

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.replace("login.html");
    return;
  }

  showCachedMemberPhoto(user.uid, $("memberPhoto")).catch(console.warn);

  try {
    await loadCard(user);
  } catch (error) {
    console.error("Digital ID Card error:", error);
    say(
      "कार्ड लोड हुन सकेन। Firebase अनुमति र इन्टरनेट जाँच गर्नुहोस्।",
      "Could not load the card. Check Firebase permissions and internet connection.",
      "error"
    );
  }
});


window.addEventListener("pageshow", async () => {
  const user = auth.currentUser;
  if (user?.uid) {
    await loadMemberPhoto(user.uid);
  }
});

$("language")?.addEventListener("change", (event) => {
  localStorage.setItem("rrcn-language", event.target.value);
  translatePage();
});

$("language").value = language();
translatePage();

$("printCard")?.addEventListener("click", () => {
  window.print();
});
