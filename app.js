
"use strict";

// RR COMMUNITY - मुख्य ऐप स्क्रिप्ट

function showMessage(message) {
  const box = document.getElementById("message");

  if (!box) return;

  box.textContent = message;
  box.style.display = "block";

  clearTimeout(window.messageTimer);

  window.messageTimer = setTimeout(() => {
    box.style.display = "none";
  }, 2500);
}

// तल्लो नेभिगेसन सक्रिय बनाउने
document.querySelectorAll(".bottom-nav button").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".bottom-nav button")
      .forEach(item => item.classList.remove("active"));

    button.classList.add("active");
  });
});

// प्रोफाइल बटन
document.querySelector(".profile-btn")?.addEventListener("click", () => {
  showMessage("प्रोफाइल सुविधा छिट्टै उपलब्ध हुनेछ।");
});

// एप सुरु भएको सूचना
document.addEventListener("DOMContentLoaded", () => {
  console.log("RR COMMUNITY प्रणाली सुरु भयो।");
});
