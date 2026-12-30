import { auth, db } from "../../firebase.js";

import {
  createUserWithEmailAndPassword,
  deleteUser,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  ref,
  set,
  remove
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";


const form = document.getElementById("registerForm");
const button = document.getElementById("registerButton");
const message = document.getElementById("registerMessage");

function language() {
  return localStorage.getItem("rrcn-language") || "ne";
}

function showMessage(ne, en) {
  message.textContent = language() === "en" ? en : ne;
}

form?.addEventListener("submit", async (event) => {
  // dob.js ले गलत जन्ममिति भेटेर रोकेको छ भने दर्ता प्रक्रिया रोक्ने
  if (event.defaultPrevented) return;

  event.preventDefault();

  const fullName = document.getElementById("fullName").value.trim();
  const dob = document.getElementById("dob").value.trim();
  const dobCalendar = document.getElementById("dobCalendarValue").value;
  const dobYear = document.getElementById("dobYearValue").value;
  const dobMonth = document.getElementById("dobMonthValue").value;
  const dobDay = document.getElementById("dobDayValue").value;
  const phone = document.getElementById("phone").value.trim();
  const email = document.getElementById("email").value.trim().toLowerCase();
  const password = document.getElementById("password").value;
  const confirmPassword = document.getElementById("confirmPassword").value;
  const photo = document.getElementById("photo").files[0];

  if (photo && !photo.type.startsWith("image/")) {
    showMessage("कृपया मान्य Image फाइल छान्नुहोस्।", "Please select a valid image file.");
    return;
  }

  if (photo && photo.size >= 5 * 1024 * 1024) {
    showMessage("फोटो ५ MB भन्दा सानो हुनुपर्छ।", "Photo must be smaller than 5 MB.");
    return;
  }

  if (password !== confirmPassword) {
    showMessage(
      "दुवै पासवर्ड मिलेनन्। फेरि जाँच गर्नुहोस्।",
      "Passwords do not match. Please check again."
    );
    return;
  }

  if (!dobCalendar || !dobYear || !phone || !fullName || !email) {
    showMessage(
      "कृपया सबै आवश्यक विवरण भर्नुहोस्।",
      "Please complete all required details."
    );
    return;
  }

  button.disabled = true;
  showMessage("दर्ता हुँदैछ, कृपया पर्खनुहोस्...", "Registering, please wait...");

  let newUser = null;

  try {
    const credential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    newUser = credential.user;

    const application = {
      fullName,
      dob,
      dobCalendar,
      dobYear,
      dobMonth,
      dobDay,
      phone,
      email,
      province: document.getElementById("province").value.trim(),
      district: document.getElementById("district").value.trim(),
      municipality: document.getElementById("municipality").value.trim(),
      ward: document.getElementById("ward").value.trim(),
      tole: document.getElementById("tole").value.trim(),
      fullAddress: document.getElementById("fullAddress").value.trim(),
      status: "pending",
      createdAt: Date.now()
    };

    try {
      await set(
        ref(db, `membershipApplications/${newUser.uid}`),
        application
      );
    } catch (databaseError) {


      try {
        await remove(ref(db, `membershipApplications/${newUser.uid}`));
      } catch (applicationCleanupError) {
        console.error("Application cleanup error:", applicationCleanupError);
      }

      try {
        await deleteUser(newUser);
      } catch (rollbackError) {
        console.error("Account cleanup error:", rollbackError);
      }
      throw databaseError;
    }

    try {
      await signOut(auth);
    } catch (signOutError) {
      console.warn("Sign out warning:", signOutError);
    }

    showMessage(
      "दर्ता सफल भयो! तपाईंको आवेदन Admin स्वीकृतिका लागि पठाइएको छ। स्वीकृति र Member ID प्राप्त भएपछि लगइन गर्न सक्नुहुनेछ।",
      "Registration successful! Your application has been submitted for Admin approval. You can log in after approval and Member ID issuance."
    );

    form.reset();

  } catch (error) {
    console.error("Registration error:", error);

    const errors = {
      "auth/email-already-in-use": [
        "यो इमेलबाट पहिले नै खाता बनिसकेको छ।",
        "An account already exists with this email."
      ],
      "auth/invalid-email": [
        "इमेल ठेगाना सही छैन।",
        "Invalid email address."
      ],
      "auth/weak-password": [
        "पासवर्ड कमजोर छ। कम्तीमा ८ अक्षर राख्नुहोस्।",
        "Password is too weak. Use at least 8 characters."
      ],
      "auth/network-request-failed": [
        "इन्टरनेट जडान जाँच गर्नुहोस्।",
        "Please check your internet connection."
      ],
      "PERMISSION_DENIED": [
        "आवेदन सुरक्षित गर्न अनुमति मिलेन। Admin वा Firebase सुरक्षा नियम जाँच आवश्यक छ।",
        "Permission denied while saving the application. Firebase security rules need checking."
      ]
    };

    const text = errors[error.code] || [
      "दर्ता हुन सकेन। कृपया पुनः प्रयास गर्नुहोस्।",
      "Registration failed. Please try again."
    ];

    showMessage(text[0], text[1]);

  } finally {
    button.disabled = false;
  }
});
