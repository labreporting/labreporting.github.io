// Firebase web app config (Firebase console > Project settings > Your apps > Web app).
// These values are not secret; your data is protected by Firebase login + firestore.rules.
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyASVdO4PKvDtS4_GiuKh45CtVWcxQtj5II",
  authDomain: "lab-reporting-a904f.firebaseapp.com",
  projectId: "lab-reporting-a904f",
  storageBucket: "lab-reporting-a904f.firebasestorage.app",
  messagingSenderId: "44477872797",
  appId: "1:44477872797:web:7c161df8b68a65e76ab274",
  measurementId: "G-9XJ9086ML8"
};

// Software owner accounts: these see the Admin Panel.
// Keep this list the same as isAdmin() in firestore.rules (the rules are what actually protect the data).
window.ADMIN_EMAILS = ["nikhilchaudhari807@gmail.com"];

// Name shown on the login page, and an optional support number for customers (e.g. "98xxxxxxxx").
window.APP_NAME = "Lab Reporting";
window.SUPPORT_PHONE = "";
