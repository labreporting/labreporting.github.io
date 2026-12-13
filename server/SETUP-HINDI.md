# Automatic plan activation (Cashfree -> Cloudflare Worker -> Firebase)

Lab Cashfree form se pay kare to plan apne aap chalu ho jata hai. Ye server free hai.
**Kisi bhi secret (Cashfree Secret Key, Firebase service-account JSON) ko chat, website ya GitHub par mat daalna.**
Sirf Cloudflare ke "Secrets" box mein daalna hai.

## 1. Firebase ki chaabi (service account)
1. Firebase Console -> Project settings -> **Service accounts** -> **Generate new private key**.
2. Ek `.json` file download hogi. Use khol kar poora text copy kar lo (ye step 3 mein chahiye).

## 2. Cashfree ka Secret Key
Cashfree dashboard -> **Developers -> API Keys** -> **Secret Key** copy karo (Live mode ka).

## 3. Cloudflare Worker banao
1. dash.cloudflare.com par free account banao -> **Workers & Pages -> Create -> Create Worker**.
2. Naam: `pathosaathi-pay` -> **Deploy** -> **Edit code**.
3. Pehla code hata kar `server/cashfree-worker.js` ka poora code paste karo -> **Deploy**.
4. **Settings -> Variables and Secrets -> Add** (type: *Secret*):
   - `CASHFREE_SECRET` = Cashfree ka Secret Key
   - `SA_JSON` = step 1 wali poori JSON file ka text
5. Worker ka address aisa hoga: `https://pathosaathi-pay.<tumhara-naam>.workers.dev`
   Browser mein kholo: "PathoSathi payment webhook is running." dikhna chahiye.

## 4. Cashfree mein webhook jodo
Cashfree -> **Developers -> Webhooks -> Add Webhook URL** -> event: **Payment Forms**
URL: `https://pathosaathi-pay.<tumhara-naam>.workers.dev/cashfree`

## 4b. Har Cashfree form mein ek extra field jodo (zaroori)
Form edit karo -> Step 3 (extra fields) mein ek **Text field** jodo, naam: **Lab login email** (required).
Lab is box mein apna login email likhega. UPI se pay karne par Cashfree kabhi-kabhi nakli email (no-reply@cashfree.com) bhejta hai, isliye ye field zaroori hai.
Email se lab mile to plan turant chalu. Sirf mobile se mile to admin ko "Activate" dabana padta hai (galat lab ko plan na mile).

## 5. Test
1. Admin -> Plans & Pricing mein har plan ka Cashfree form link save hona chahiye.
2. Ek lab account se form mein **wahi email** daal kar (login email) pay karo (pehle Rs 1 ka test form).
3. 1 minute mein lab ka plan badh jana chahiye, aur Admin -> Payments mein **Auto-activated** dikhna chahiye.

## Kaise kaam karta hai
- Signature check: Cashfree ke asli bheje hue payment hi maane jaate hain.
- Plan: form ke link se pata chalta hai ki kaunsa plan hai (isliye har plan ka alag form).
- Lab: form ke email se (nahi mila to mobile se) lab dhoondta hai.
- Amount plan ki price se kam ho, lab pause ho, ya lab na mile -> auto-activate nahi hota, Payments mein **pending** dikhta hai. Admin dekh kar activate kare.
- Ek order do baar activate nahi hota.

---

## Admin "Fix login" (galat email ya bhule hue password ke liye)

Admin panel me Labs table me har lab ke saamne **Fix login** button hai. Isse aap us lab ka login email badal sakte ho aur naya temporary password set kar sakte ho. Lab ka data waisa hi rehta hai.

- Ye kaam isi Worker (`/admin/fix-login`) se hota hai. Worker aapke admin login ka token khud check karta hai, to sirf aap hi chala sakte ho.
- Naya Worker code paste karke **Deploy** karna padega (Worker ka naam mat badalna).
- Agar button dabane par "Firebase refused ... PERMISSION" jaisa error aaye, to Google Cloud Console → IAM me Worker wale service account ko role **Firebase Authentication Admin** de do. (Default `firebase-adminsdk` account me ye pehle se hota hai.)
- Lab ka naya email apne aap in jagah bhi badal jata hai: profile, plan, aur User ID wala record.
