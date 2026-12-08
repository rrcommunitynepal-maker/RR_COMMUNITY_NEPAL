
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getAuth
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  getDatabase
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyAkOAdx1xJtb9mGXF-VdJ3xR5FV70udUXw",
  authDomain: "rr-community-nepal.firebaseapp.com",
  databaseURL: "https://rr-community-nepal-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "rr-community-nepal",
  storageBucket: "rr-community-nepal.firebasestorage.app",
  messagingSenderId: "321907016863",
  appId: "1:321907016863:web:5db7ae9b0c835371af4eaa",
  measurementId: "G-7E035N3M15"
};

// Firebase सुरु गर्ने
const app = initializeApp(firebaseConfig);

// Authentication
const auth = getAuth(app);

// Realtime Database
const db = getDatabase(app);

export { app, auth, db };
