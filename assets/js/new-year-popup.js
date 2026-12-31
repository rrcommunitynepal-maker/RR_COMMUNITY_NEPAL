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
      <h2>HAPPY NEW YEAR</h2>
      <div class="newyear-year">2027</div>
      <h3>नयाँ वर्ष २०२७ को हार्दिक शुभकामना!</h3>
      <p>
        नयाँ वर्षले तपाईं र तपाईंको परिवारमा<br>
        सुख, शान्ति, समृद्धि र सफलता ल्याओस्।
      </p>
      <p><strong>RR COMMUNITY NEPAL</strong><br>
      एकता • सेवा • समाज</p>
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
