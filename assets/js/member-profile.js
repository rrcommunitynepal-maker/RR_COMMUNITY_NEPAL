import { auth, db, storage } from "../../firebase.js";
import { loadCachedMemberPhoto, showCachedMemberPhoto } from "./photo-cache.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  ref,
  get,
  update,
  set
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-storage.js";

const $ = (id) => document.getElementById(id);

let currentUser = null;
let currentApplication = null;

function isEnglish() {
  return localStorage.getItem("rrcn-language") === "en";
}

function showMessage(ne, en) {
  $("profileFormMessage").textContent = isEnglish() ? en : ne;
}

function showPageMessage(ne, en) {
  $("profileMessage").textContent = isEnglish() ? en : ne;
}

function translateStatus(status) {
  const statuses = {
    pending: ["प्रक्रियामा रहेको", "Pending"],
    under_review: ["समीक्षामा रहेको", "Under Review"],
    approved: ["स्वीकृत", "Approved"],
    rejected: ["अस्वीकृत", "Rejected"],
    received: ["प्राप्त भएको", "Received"]
  };

  const value = statuses[status];
  return value ? (isEnglish() ? value[1] : value[0]) : (status || "-");
}

function fillProfile(application) {
  const fields = [
    "fullName",
    "phone",
    "email",
    "province",
    "district",
    "municipality",
    "ward",
    "tole",
    "fullAddress"
  ];

  fields.forEach((field) => {
    if ($(field)) {
      $(field).value = application[field] ?? "";
    }
  });

  window.RRProfileDOB?.initialize(application);

  $("profileStatus").value = translateStatus(application.status);
  $("profileMemberId").value = application.memberId || "-";

  const editable = ["pending", "under_review"].includes(application.status);

  fields.forEach((field) => {
    if ($(field)) $(field).disabled = !editable;
  });

  ["dobCalendar", "dobYear", "dobMonth", "dobDay"].forEach((field) => {
    if ($(field)) $(field).disabled = !editable;
  });

  $("saveProfileButton").disabled = !editable;
  $("profileLockNotice").hidden = editable;

  if (!editable) {
    showMessage(
      "स्वीकृत वा अस्वीकृत आवेदनका व्यक्तिगत विवरण सदस्यले परिवर्तन गर्न सक्दैन। आवश्यक सुधारका लागि Admin सँग सम्पर्क गर्नुहोस्।",
      "Personal details cannot be changed by members after approval or rejection. Contact Admin if a correction is needed."
    );
  } else {
    showMessage("", "");
  }
}

async function loadProfilePhoto(uid) {
  try {
    const snapshot = await get(ref(db, `memberProfilePhotos/${uid}`));

    if (!snapshot.exists()) return;

    const data = snapshot.val();
    if (!data.storagePath) return;

    if (data.storagePath.startsWith("users/")) {
      const token = await currentUser.getIdToken();
      await loadCachedMemberPhoto({
        uid,
        updatedAt: data.updatedAt,
        storagePath: data.storagePath,
        token,
        imageElement: $("profilePhoto")
      });
    } else {
      const photoUrl = await getDownloadURL(
        storageRef(storage, data.storagePath)
      );
      $("profilePhoto").src = photoUrl;
    }
  } catch (error) {
    console.warn("Profile photo could not be loaded:", error);
  }
}

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.replace("login.html");
    return;
  }

  currentUser = user;
  showCachedMemberPhoto(user.uid, $("profilePhoto")).catch(console.warn);

  try {
    const adminSnapshot = await get(ref(db, `admins/${user.uid}`));

    if (adminSnapshot.exists() && adminSnapshot.val() === true) {
      await signOut(auth);
      window.location.replace("admin-login.html");
      return;
    }

    const applicationSnapshot = await get(
      ref(db, `membershipApplications/${user.uid}`)
    );

    if (!applicationSnapshot.exists()) {
      currentApplication = null;
      $("profileForm").hidden = false;

      [
        "fullName", "phone", "email", "province", "district",
        "municipality", "ward", "tole", "fullAddress",
        "dobCalendar", "dobYear", "dobMonth", "dobDay"
      ].forEach((id) => {
        if ($(id)) $(id).disabled = false;
      });

      window.RRProfileDOB?.initialize({});
      $("profileStatus").value = translateStatus("pending");
      $("profileMemberId").value = "-";
      $("profileLockNotice").hidden = true;
      $("saveProfileButton").disabled = false;

      showMessage(
        "तपाईंको आवेदन बनेको छैन। कृपया विवरण भरेर सुरक्षित गर्नुहोस्।",
        "Your application has not been created. Please complete your details and save."
      );

      await loadProfilePhoto(user.uid);
      return;
    }

    currentApplication = applicationSnapshot.val();

    fillProfile(currentApplication);
    await loadProfilePhoto(user.uid);

  } catch (error) {
    console.error("Profile loading error:", error);

    showPageMessage(
      "प्रोफाइल लोड हुन सकेन। Firebase जडान र अनुमति जाँच गर्नुहोस्।",
      "Could not load your profile. Check Firebase connection and permissions."
    );
  }
});

$("profileForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!currentUser) return;

  const creatingApplication = !currentApplication;

  if (
    !creatingApplication &&
    !["pending", "under_review"].includes(currentApplication.status)
  ) {
    showMessage(
      "तपाईंको व्यक्तिगत विवरण लक गरिएको छ।",
      "Your personal details are locked."
    );
    return;
  }

  if (!window.RRProfileDOB?.validate()) return;

  const updates = {
    fullName: $("fullName").value.trim(),
    dob: $("dob").value.trim(),
    dobCalendar: $("dobCalendar").value.trim(),
    dobYear: $("dobYear").value.trim(),
    dobMonth: $("dobMonth").value.trim(),
    dobDay: $("dobDay").value.trim(),
    phone: $("phone").value.trim(),
    email: $("email").value.trim().toLowerCase(),
    province: $("province").value.trim(),
    district: $("district").value.trim(),
    municipality: $("municipality").value.trim(),
    ward: $("ward").value.trim(),
    tole: $("tole").value.trim(),
    fullAddress: $("fullAddress").value.trim()
  };

  if (
    !updates.fullName ||
    !updates.dobCalendar ||
    !updates.dobYear ||
    !updates.phone ||
    !updates.email
  ) {
    showMessage(
      "कृपया आवश्यक विवरण पूरा भर्नुहोस्।",
      "Please complete all required details."
    );
    return;
  }

  $("saveProfileButton").disabled = true;

  showMessage(
    "विवरण सुरक्षित हुँदैछ, कृपया पर्खनुहोस्...",
    "Saving your details, please wait..."
  );

  try {
    const applicationData = {
      ...updates,
      status: creatingApplication ? "pending" : currentApplication.status,
      ...(creatingApplication ? { createdAt: Date.now() } : {})
    };

    const applicationRef = ref(
      db,
      `membershipApplications/${currentUser.uid}`
    );

    if (creatingApplication) {
      await set(applicationRef, applicationData);
    } else {
      await update(applicationRef, updates);
    }

    currentApplication = {
      ...(currentApplication || {}),
      ...applicationData
    };

    fillProfile(currentApplication);

    showMessage(
      "तपाईंको विवरण सफलतापूर्वक सुरक्षित भयो।",
      "Your profile details were saved successfully."
    );

  } catch (error) {
    console.error("Profile save error:", error);

    showMessage(
      "विवरण सुरक्षित भएन। Firebase अनुमति जाँच गर्नुहोस्।",
      "Could not save details. Please check Firebase permissions."
    );

  } finally {
    $("saveProfileButton").disabled = false;
  }
});

$("uploadPhotoButton")?.addEventListener("click", async () => {
  if (!currentUser) return;

  const photo = $("profilePhotoInput").files[0];

  if (!photo) {
    showPageMessage(
      "पहिले नयाँ फोटो छान्नुहोस्।",
      "Please choose a photo first."
    );
    return;
  }

  if (!photo.type.startsWith("image/")) {
    showPageMessage(
      "कृपया मान्य Image फाइल छान्नुहोस्।",
      "Please select a valid image file."
    );
    return;
  }

  if (photo.size >= 5 * 1024 * 1024) {
    showPageMessage(
      "फोटो ५ MB भन्दा सानो हुनुपर्छ।",
      "Photo must be smaller than 5 MB."
    );
    return;
  }

  $("uploadPhotoButton").disabled = true;

  showPageMessage(
    "फोटो अपलोड हुँदैछ, कृपया पर्खनुहोस्...",
    "Uploading photo, please wait..."
  );

  try {
    const extensionMap = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "image/gif": "gif",
      "image/heic": "heic",
      "image/heif": "heif",
      "image/avif": "avif",
      "image/bmp": "bmp",
      "image/tiff": "tiff"
    };

    const extension = extensionMap[photo.type] || "img";

    const path =
      `member-photos/${currentUser.uid}/profile-${Date.now()}.${extension}`;

    const token = await currentUser.getIdToken();

    const response = await fetch(
      "https://rr-community-photo-api.rrcommunity-nepal.workers.dev/upload",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": photo.type
        },
        body: photo
      }
    );

    const result = await response.json();

    if (!response.ok || !result.storagePath) {
      throw new Error(result.error || `Upload failed: ${response.status}`);
    }

    await set(
      ref(db, `memberProfilePhotos/${currentUser.uid}`),
      {
        storagePath: result.storagePath,
        updatedAt: Date.now()
      }
    );

    await loadProfilePhoto(currentUser.uid);
    $("profilePhotoInput").value = "";

    showPageMessage(
      "नयाँ प्रोफाइल फोटो सफलतापूर्वक सुरक्षित भयो। पुरानो फोटो मेटाइएको छैन।",
      "Your new profile photo was saved successfully. The previous photo was not deleted."
    );

  } catch (error) {
    console.error("Profile photo upload error:", error);
    const errorCode = error?.code || "unknown";
    const errorDetail = error?.message || error?.customData?.serverResponse || "No additional details";
    showPageMessage(
      `फोटो अपलोड हुन सकेन। त्रुटि: ${errorCode} — ${errorDetail}`,
      `Photo upload failed. Error: ${errorCode} — ${errorDetail}`
    );

  } finally {
    $("uploadPhotoButton").disabled = false;
  }
});

$("logoutButton")?.addEventListener("click", async () => {
  try {
    await signOut(auth);
    window.location.replace("login.html");
  } catch (error) {
    console.error("Logout error:", error);
    showPageMessage(
      "लगआउट हुन सकेन। फेरि प्रयास गर्नुहोस्।",
      "Logout failed. Please try again."
    );
  }
});


window.addEventListener("pageshow", async () => {
  if (currentUser?.uid) {
    await loadProfilePhoto(currentUser.uid);
  }
});

$("year").textContent = new Date().getFullYear();
