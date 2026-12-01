# Pathology Lab Reporting

Browser mein chalne wala lab software: patient registration, test results, PDF report (letterhead ke saath), bill/receipt, aur daily/monthly summary.
Data Firebase (Google) mein save hota hai, isliye har computer aur mobile par same records dikhte hain. Login ke bina koi data nahi dekh sakta.

## Setup (ek baar, lagbhag 15 minute)

### 1. Firebase project banao
1. https://console.firebase.google.com par jao aur **Add project** dabao (Google Analytics ki zarurat nahi).
2. **Build → Firestore Database → Create database**. Location **asia-south1 (Mumbai)** chuno, **production mode** mein shuru karo.
3. Firestore ke **Rules** tab mein is repo ki `firestore.rules` file ka content paste karo. `owner@example.com` ki jagah apna aur staff ka email likho, phir **Publish** dabao.

### 2. Login chalu karo
1. **Build → Authentication → Get started → Email/Password** ko enable karo.
2. **Users** tab mein **Add user** se apna aur staff ka email aur password banao. Yahi emails `firestore.rules` mein hone chahiye.
3. (Recommended) **Settings → User actions** mein "Enable create (sign-up)" ka tick hata do, taaki koi aur khud account na bana sake.
4. **Settings → Authorized domains** mein `timesramkola-wq.github.io` add karo.

### 3. Website ko Firebase se jodo
1. Firebase mein **Project settings (⚙) → Your apps → Web (</>)** dabao aur app register karo.
2. Jo `firebaseConfig` dikhe, uski values is repo ki `firebase-config.js` mein paste karo. GitHub par file kholo, pencil icon se edit karo aur commit karo.

### 4. GitHub Pages chalu karo
Repo ke **Settings → Pages** mein jao. Source: **Deploy from a branch**, Branch: **main**, folder **/ (root)**, phir **Save** dabao.
1-2 minute baad software yahan khulega: `https://timesramkola-wq.github.io/lab-reporting/`

### 5. Pehli baar use
1. Login karo.
2. **Lab Settings** mein lab ka naam, address, phone aur pathologist ka naam bharo.
3. **Tests & Rates** mein "Load 18 common tests" dabao, phir apne rates aur normal ranges check karke badlo.

## Software bechna (Admin Panel) — Version 5
- Har lab owner website par **Create an account** se apna account banata hai. Har lab ka data alag rehta hai, koi doosre ka data nahi dekh sakta.
- Account tabhi chalu hota hai jab lab owner **Plan & Activation** mein activation code daale.
- **Admin Console alag page par hai:** `https://timesramkola-wq.github.io/lab-reporting/admin.html` (sirf `nikhilchaudhari807@gmail.com` login kar sakta hai). Isme Dashboard, Activation Codes, Labs / Customers, Software Settings aur Tools hain:
  - **Activation codes:** plan chuno (7-day trial, 1/3/6 mahine, 1/2 saal ya custom), code banao, Copy ya WhatsApp se bhejo. Plan ke din tab se gine jaate hain jab lab owner code daalta hai.
  - **Labs:** saari labs, unka mobile/email, plan kab tak hai. +1 month / +1 year se seedha badhao, ya Pause karo.
- Plan khatam hone par lab purani reports dekh sakti hai, lekin naye patient nahi jod sakti.
- Ek code sirf ek baar chalta hai. Plan chalte hue naya code daalne par din jud jaate hain.

### Version 5 ke liye Firebase mein zaroori badlav
1. **Firestore → Rules** mein is repo ki nayi `firestore.rules` poori paste karke **Publish** karo.
2. **Authentication → Settings → User actions** mein **Enable create (sign-up)** ka tick lagao, taaki lab owners khud account bana sakein.
3. Admin email badalna ho to `firestore.rules` (isAdmin) aur `firebase-config.js` (ADMIN_EMAILS) dono mein badlo.

## Firebase free plan ki limits
Free (Spark) plan mein roz 50,000 reads aur 20,000 writes milte hain, aur 1 GB storage. Ek chhote-medium lab ke liye yeh kaafi hai. Software ek baar mein sirf latest 300 patients load karta hai taaki reads kam rahein.

## Files
- `index.html`: poora software
- `firebase-config.js`: aapki Firebase settings
- `default-tests.js`: 18 common tests ki starter list
- `firestore.rules`: kaun data dekh/badal sakta hai

## Version 7: QR code se online report

- Report PDF par jo **QR code** chhapta hai, use phone camera se scan karte hi patient ki report online khulti hai, aur wahin se PDF download ho sakti hai.
- Patient page par **Copy report link** aur **WhatsApp patient** (message mein report ka link) bhi hai.
- Iske liye `firestore.rules` mein `reports` wala hissa zaroori hai: nayi poori `firestore.rules` Firebase mein paste karke **Publish** karo.
- Barcode mein Reg No hota hai (lab ke scanner ke liye). Report kholne ke liye QR code scan karein.

## Version 8: Stock / Kits

- **Stock / Kits** page: kit banao (naam, ek kit mein kitne test, kaun se tests isse hote hain).
- **+ Add stock**: kitne kit aaye, kitne ka pada, supplier, batch, expiry. Chaho to rakam Expenses mein bhi jud jaati hai.
- Report **Mark ready** karte hi linked kit ka stock apne aap 1 test kam hota hai (ek report par ek hi baar).
- Page par dikhta hai: kitne test/kit bache, cost per test, 30 din ka use, kitne din chalega, Low/Out alert, expiry alert. Dashboard par bhi Low stock ki warning.
- Wastage/repeat/QC ke liye **Wastage / extra use**, aur galti ho to History mein **Undo**.

## Version 9: correct normal ranges, 60+ standard tests, sub-headings

- All standard tests have checked adult normal ranges, with separate Male / Female ranges where they differ.
- 61 standard tests (Haematology, Biochemistry, Hormones, Serology, Clinical Pathology).
- Tests can have **sub-headings** (e.g. CBC: Red Cell Indices, Differential Leucocyte Count; Urine: Physical / Chemical / Microscopic). They show on the result screen, the PDF report and the online report. Add them in a test with "+ Add sub-heading"; reorder rows with ↑.
- Existing labs: open **Tests & Rates** and press **Update now** (or "Update standard tests & normal ranges"). Your rates stay the same, your own tests are not changed and old reports are not changed.

## Version 10: auto calculation and auto page arrangement

- CBC: MCV, MCH, MCHC fill automatically from Hb, RBC and PCV. Typing the machine value replaces the auto value.
- DLC total check: shows ✓ when Neutrophils + Lymphocytes + Eosinophils + Monocytes + Basophils = 100 %, otherwise a warning.
- KFT / Creatinine: eGFR (CKD-EPI 2021) is calculated from creatinine, age and sex (adults).
- Reports group tests by department (Haematology, Biochemistry, Hormones, Serology, Clinical Pathology) whatever order they were added in.
- A test is not split across two pages when it fits on one page; the department heading moves with it.
- Existing labs: Tests & Rates → Update now, to get the new auto calculations.

## Version 11: 3-day free demo and online subscription (Razorpay)

- Login page: **Start 3-day free demo**. One demo per account (enforced by the Firestore rules).
- During the demo a yellow bar shows days left; after 3 days the lab is locked for new entries (data stays safe) and asks to subscribe.
- Plan & Activation page shows the plans set in Admin → Software Settings. "Subscribe & pay" opens Razorpay (UPI, card, net banking, wallet).
- After payment the lab sees "Payment successful". Admin → Payments shows it; check it in the Razorpay dashboard and press **Activate plan**.
- Admin → Software Settings: plan days and prices, and the Razorpay **Key ID** (never the Key Secret).
- **Re-publish firestore.rules** in Firebase after this update (needed for the demo and payments).
