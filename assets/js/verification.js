import { db } from "../../firebase.js";

import {
  ref,
  get
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const $ = (id) => document.getElementById(id);

function showResult(title, message, icon = "?") {
  $("verificationTitle").textContent = title;
  $("verificationMessage").textContent = message;
  $("verificationIcon").textContent = icon;
}

async function verifyMember() {
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");

  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    showResult(
      "अमान्य QR Code",
      "प्रमाणीकरण कोड सही छैन वा उपलब्ध छैन।",
      "!"
    );
    return;
  }

  try {
    const snapshot = await get(
      ref(db, `publicMemberVerifications/${token}`)
    );

    if (!snapshot.exists()) {
      showResult(
        "रेकर्ड भेटिएन",
        "यो सदस्यता प्रमाणीकरण कोड भेटिएन वा अमान्य छ।",
        "!"
      );
      return;
    }

    const member = snapshot.val();

    if (
      member.status !== "approved" ||
      !member.memberId ||
      !member.fullName
    ) {
      showResult(
        "प्रमाणीकरण असफल",
        "यो सदस्यता हाल प्रमाणित गर्न सकिँदैन।",
        "!"
      );
      return;
    }

    $("memberName").textContent = member.fullName;
    $("memberId").textContent = member.memberId;
    $("memberStatus").textContent = "प्रमाणित सदस्य / VERIFIED MEMBER";
    $("memberDetails").hidden = false;

    $("verificationIcon").textContent = "✓";
    $("verificationIcon").style.background = "#e8f5ed";
    $("verificationIcon").style.color = "#176B48";

    showResult(
      "सदस्यता प्रमाणित भयो",
      "यो RR COMMUNITY NEPAL को स्वीकृत सदस्यको परिचयपत्र हो।",
      "✓"
    );

  } catch (error) {
    console.error("Member verification error:", error);

    showResult(
      "प्रमाणीकरण हुन सकेन",
      "इन्टरनेट वा Firebase Database अनुमति जाँच गर्नुहोस्।",
      "!"
    );
  }
}

verifyMember();
