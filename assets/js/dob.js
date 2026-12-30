(() => {
  const calendar = document.getElementById("dobCalendar");
  const year = document.getElementById("dobYear");
  const yearList = document.getElementById("dobYearOptions");
  const month = document.getElementById("dobMonth");
  const day = document.getElementById("dobDay");
  const message = document.getElementById("dobMessage");
  const form = document.getElementById("registerForm");

  if (!calendar || !year || !month || !day || !form) return;

  const adMonths = [
    ["जनवरी", "January"], ["फेब्रुअरी", "February"],
    ["मार्च", "March"], ["अप्रिल", "April"],
    ["मे", "May"], ["जुन", "June"],
    ["जुलाई", "July"], ["अगस्ट", "August"],
    ["सेप्टेम्बर", "September"], ["अक्टोबर", "October"],
    ["नोभेम्बर", "November"], ["डिसेम्बर", "December"]
  ];

  const bsMonths = [
    ["बैशाख", "Baisakh"], ["जेठ", "Jestha"],
    ["असार", "Ashadh"], ["साउन", "Shrawan"],
    ["भदौ", "Bhadra"], ["असोज", "Ashwin"],
    ["कात्तिक", "Kartik"], ["मंसिर", "Mangsir"],
    ["पुस", "Poush"], ["माघ", "Magh"],
    ["फागुन", "Falgun"], ["चैत", "Chaitra"]
  ];

  const lang = () =>
    document.getElementById("language")?.value ||
    localStorage.getItem("rrcn-language") || "ne";

  const isEnglish = () => lang() === "en";

  function setMessage(ne, en = ne) {
    message.textContent = isEnglish() ? en : ne;
  }

  function fillYears() {
    const type = calendar.value;
    const min = type === "BS" ? 1970 : 1870;
    const max = 2100;
    yearList.replaceChildren();

    for (let y = min; y <= max; y++) {
      const option = document.createElement("option");
      option.value = String(y);
      yearList.appendChild(option);
    }

    year.value = "";
    fillMonths();
  }

  function fillMonths() {
    const names = calendar.value === "BS" ? bsMonths : adMonths;
    month.replaceChildren();

    const unknown = document.createElement("option");
    unknown.value = "";
    unknown.textContent = isEnglish() ? "Unknown" : "थाहा छैन";
    month.appendChild(unknown);

    names.forEach((namesForMonth, index) => {
      const option = document.createElement("option");
      option.value = String(index + 1);
      option.textContent = namesForMonth[isEnglish() ? 1 : 0];
      month.appendChild(option);
    });

    month.value = "";
    fillDays();
  }

  function fillDays() {
    day.replaceChildren();

    const unknown = document.createElement("option");
    unknown.value = "";
    unknown.textContent = isEnglish() ? "Unknown" : "थाहा छैन";
    day.appendChild(unknown);

    const y = Number(year.value);
    const m = Number(month.value);
    if (!y || !m) {
      day.value = "";
      return;
    }

    let total;
    if (calendar.value === "BS") {
      const data = window.NDPData?.calendarData?.[y];
      total = data?.[m - 1];
    } else {
      total = new Date(y, m, 0).getDate();
    }

    if (!total) return;

    for (let d = 1; d <= total; d++) {
      const option = document.createElement("option");
      option.value = String(d);
      option.textContent = String(d);
      day.appendChild(option);
    }
    day.value = "";
  }

  function syncHidden() {
    const y = Number(year.value);
    const m = month.value;
    const d = day.value;
    const type = calendar.value;

    document.getElementById("dobCalendarValue").value = type;
    document.getElementById("dobYearValue").value = year.value.trim();
    document.getElementById("dobMonthValue").value = m;
    document.getElementById("dobDayValue").value = d;

    const canonical = document.getElementById("dob");
    canonical.value = "";

    if (!y || !m || !d) return true;

    let ad;
    try {
      if (type === "BS") {
        if (!window.NepaliDatePicker?.bsToAd) {
          throw new Error("BS converter unavailable");
        }
        ad = window.NepaliDatePicker.bsToAd(y, Number(m), Number(d));
      } else {
        const date = new Date(y, Number(m) - 1, Number(d));
        if (
          date.getFullYear() !== y ||
          date.getMonth() !== Number(m) - 1 ||
          date.getDate() !== Number(d)
        ) return false;

        ad = { year: y, month: Number(m), day: Number(d) };
      }

      const iso = `${ad.year}-${String(ad.month).padStart(2, "0")}-${String(ad.day).padStart(2, "0")}`;
      const today = new Date();
      const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

      if (iso > todayIso) return false;
      canonical.value = iso;
      return true;
    } catch (_) {
      return false;
    }
  }

  function validateDob() {
    const rawYear = year.value.trim();
    const y = Number(rawYear);
    const type = calendar.value;
    const min = type === "BS" ? 1970 : 1870;

    if (!/^\d{4}$/.test(rawYear) || y < min || y > 2100) {
      setMessage("कृपया मान्य जन्म वर्ष छान्नुहोस् वा लेख्नुहोस्।",
                 "Please select or type a valid birth year.");
      return false;
    }

    const m = Number(month.value);
    const d = Number(day.value);

    if (m && d) {
      if (!syncHidden()) {
        setMessage("कृपया मान्य जन्ममिति छान्नुहोस्। भविष्यको मिति राख्न मिल्दैन।",
                   "Please enter a valid date of birth. Future dates are not allowed.");
        return false;
      }
    } else {
      const now = new Date();

      if (type === "AD") {
        if (y > now.getFullYear() ||
            (y === now.getFullYear() && m > now.getMonth() + 1)) {
          setMessage("भविष्यको जन्ममिति राख्न मिल्दैन।",
                     "Future birth dates are not allowed.");
          return false;
        }
      } else if (window.NepaliDatePicker?.adToBs) {
        const todayBs = window.NepaliDatePicker.adToBs(new Date());
        if (y > todayBs.year ||
            (y === todayBs.year && m && m > todayBs.month)) {
          setMessage("भविष्यको जन्ममिति राख्न मिल्दैन।",
                     "Future birth dates are not allowed.");
          return false;
        }
      }
      document.getElementById("dob").value = "";
    }

    setMessage("जन्ममिति विवरण ठीक छ।", "Birth date details are valid.");
    return true;
  }

  calendar.addEventListener("change", fillYears);
  year.addEventListener("input", () => {
    fillDays();
    syncHidden();
    setMessage("", "");
  });
  month.addEventListener("change", () => {
    fillDays();
    syncHidden();
    setMessage("", "");
  });
  day.addEventListener("change", () => {
    syncHidden();
    setMessage("", "");
  });

  document.getElementById("language")?.addEventListener("change", () => {
    const selectedMonth = month.value;
    const selectedDay = day.value;
    fillMonths();
    month.value = selectedMonth;
    fillDays();
    day.value = selectedDay;
  });

  form.addEventListener("submit", event => {
    if (!validateDob()) {
      event.preventDefault();
      year.focus();
    }
  });

  fillYears();
})();
