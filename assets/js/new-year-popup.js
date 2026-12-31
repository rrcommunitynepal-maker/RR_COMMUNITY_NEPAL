import { db } from "../../firebase.js";
import {
  ref,
  onValue
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const announcementRef = ref(db, "siteAnnouncements/newYear2027");

onValue(announcementRef, (snapshot) => {
  const data = snapshot.val();

  const active = data &&
    data.enabled === true &&
    Date.now() >= data.startAt &&
    Date.now() < data.endAt;

  document.getElementById("newYearPopup")?.remove();

  if (!active) return;

  const overlay = document.createElement("div");
  overlay.id = "newYearPopup";
  overlay.className = "newyear-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "Happy New Year 2027");

  overlay.innerHTML = `
    <div class="newyear-box">
      <img
        class="newyear-poster"
        src="assets/images/new-year-2027-popup.jpg?v=20270101"
        alt="RR COMMUNITY NEPAL - नयाँ वर्ष २०२७ को शुभकामना"
      >
      <button class="newyear-close" type="button">
        Continue to Website
      </button>
    </div>
  `;

  overlay.querySelector(".newyear-close").addEventListener("click", () => {
    overlay.remove();
  });

  document.body.appendChild(overlay);

}, (error) => {
  console.error("New Year announcement error:", error);
});
