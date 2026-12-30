document.addEventListener("DOMContentLoaded", () => {
  const menuBtn = document.getElementById("menuBtn");
  const nav = document.getElementById("navigation");
  const languageSelect = document.getElementById("language");

  // Mobile menu
  if (menuBtn && nav) {
    menuBtn.addEventListener("click", () => {
      const isOpen = nav.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", String(isOpen));
    });

    nav.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", () => {
        nav.classList.remove("open");
        menuBtn.setAttribute("aria-expanded", "false");
      });
    });
  }

  // Language settings
  function setLanguage(language) {
    const selectedLanguage = language === "en" ? "en" : "ne";

    document.documentElement.lang = selectedLanguage;

    document.querySelectorAll("[data-ne][data-en]").forEach(element => {
      element.textContent =
        selectedLanguage === "en"
          ? element.dataset.en
          : element.dataset.ne;
    });

    if (languageSelect) {
      languageSelect.value = selectedLanguage;
    }

    localStorage.setItem("rrcn-language", selectedLanguage);
  }

  const savedLanguage = localStorage.getItem("rrcn-language") || "ne";
  setLanguage(savedLanguage);

  if (languageSelect) {
    languageSelect.addEventListener("change", event => {
      setLanguage(event.target.value);
    });
  }

  const yearElement = document.getElementById("year");
  if (yearElement) {
    yearElement.textContent = new Date().getFullYear();
  }
});
