(() => {
  const calendar = document.getElementById("dobCalendar");
  const year = document.getElementById("dobYear");
  const yearList = document.getElementById("dobYearOptions");
  const month = document.getElementById("dobMonth");
  const day = document.getElementById("dobDay");
  const canonical = document.getElementById("dob");
  const message = document.getElementById("dobMessage");

  if (!calendar || !year || !yearList || !month || !day || !canonical) return;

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

  const english = () =>
    (document.getElementById("language")?.value ||
     localStorage.getItem("rrcn-language") || "ne") === "en";

  function show(ne, en = ne) {
    if (message) message.textContent = english() ? en : ne;
  }

  function fillYears() {
    const min = calendar.value === "BS" ? 1970 : 1870;
    yearList.replaceChildren();

    for (let y = min; y <= 2100; y++) {
      const option = document.createElement("option");
      option.value = String(y);
      yearList.appendChild(option);
    }
  }

  function fillMonths(selected = "") {
    const names = calendar.value === "BS" ? bsMonths : adMonths;
    month.replaceChildren();

    const unknown = document.createElement("option");
    unknown.value = "";
    unknown.textContent = english() ? "Select month" : "महिना छान्नुहोस्";
    month.appendChild(unknown);

    names.forEach((item, index) => {
      const option = document.createElement("option");
      option.value = String(index + 1);
      option.textContent = item[english() ? 1 : 0];
      month.appendChild(option);
    });

    month.value = selected;
    fillDays();
  }

  function fillDays(selected = "") {
    day.replaceChildren();

    const unknown = document.createElement("option");
    unknown.value = "";
    unknown.textContent = english() ? "Select day" : "गते छान्नुहोस्";
    day.appendChild(unknown);

    const y = Number(year.value);
    const m = Number(month.value);

    if (!y || !m) return;

    let total;

    if (calendar.value === "BS") {
      total = window.NDPData?.calendarData?.[y]?.[m - 1];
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

    day.value = selected;
  }

  function convertToAD() {
    const y = Number(year.value);
    const m = Number(month.value);
    const d = Number(day.value);

    if (!y || !m || !d) return null;

    if (calendar.value === "BS") {
      if (!window.NepaliDatePicker?.bsToAd) return null;
      return window.NepaliDatePicker.bsToAd(y, m, d);
    }

    const date = new Date(y, m - 1, d);

    if (
      date.getFullYear() !== y ||
      date.getMonth() !== m - 1 ||
      date.getDate() !== d
    ) return null;

    return { year: y, month: m, day: d };
  }

  function syncDate() {
    const ad = convertToAD();

    if (!ad) {
      canonical.value = "";
      return false;
    }

    const iso =
      `${ad.year}-${String(ad.month).padStart(2, "0")}-${String(ad.day).padStart(2, "0")}`;

    const today = new Date();
    const todayIso =
      `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

    if (iso > todayIso) {
      canonical.value = "";
      return false;
    }

    canonical.value = iso;
    return true;
  }

  function validate() {
    const rawYear = year.value.trim();
    const y = Number(rawYear);
    const min = calendar.value === "BS" ? 1970 : 1870;

    if (!/^\d{4}$/.test(rawYear) || y < min || y > 2100) {
      show("कृपया मान्य जन्म वर्ष लेख्नुहोस्।",
           "Please enter a valid birth year.");
      return false;
    }

    const m = Number(month.value);
    const d = Number(day.value);

    if (m && d) {
      if (!syncDate()) {
        show("कृपया मान्य जन्ममिति छान्नुहोस्। भविष्यको मिति राख्न मिल्दैन।",
             "Please select a valid date. Future dates are not allowed.");
        return false;
      }
    } else {
      canonical.value = "";

      if (calendar.value === "AD") {
        const today = new Date();
        if (y > today.getFullYear() ||
            (y === today.getFullYear() && m > today.getMonth() + 1)) {
          show("भविष्यको जन्ममिति राख्न मिल्दैन।",
               "Future birth dates are not allowed.");
          return false;
        }
      } else if (window.NepaliDatePicker?.adToBs) {
        const todayBs = window.NepaliDatePicker.adToBs(new Date());
        if (y > todayBs.year ||
            (y === todayBs.year && m && m > todayBs.month)) {
          show("भविष्यको जन्ममिति राख्न मिल्दैन।",
               "Future birth dates are not allowed.");
          return false;
        }
      }
    }

    show("जन्ममिति विवरण ठीक छ।", "Birth date details are valid.");
    return true;
  }

  function initialize(data = {}) {
    const type = data.dobCalendar === "AD" ? "AD" : "BS";

    calendar.value = type;
    fillYears();

    year.value = data.dobYear || "";
    fillMonths(data.dobMonth || "");
    fillDays(data.dobDay || "");

    if (data.dob) canonical.value = data.dob;
    else syncDate();
  }

  calendar.addEventListener("change", () => {
    year.value = "";
    fillYears();
    fillMonths();
    canonical.value = "";
    show("", "");
  });

  year.addEventListener("input", () => {
    fillDays();
    canonical.value = "";
    show("", "");
  });

  month.addEventListener("change", () => {
    fillDays();
    canonical.value = "";
    show("", "");
  });

  day.addEventListener("change", () => {
    syncDate();
    show("", "");
  });

  document.getElementById("language")?.addEventListener("change", () => {
    const selectedMonth = month.value;
    const selectedDay = day.value;
    fillMonths(selectedMonth);
    fillDays(selectedDay);
  });

  window.RRProfileDOB = { initialize, validate };

  fillYears();
  fillMonths();
})();
