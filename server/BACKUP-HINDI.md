# PathoSathi Backup Website (Hinglish guide)

Data (patients, reports) Firebase mein hai, website band hone par bhi safe rehta hai.
Website sirf "dukaan ka darwaza" hai. Backup ka matlab: same code dusri free hosting par bhi chalana.

## Step 1: Cloudflare Pages par backup banao (free, 5 minute)
1. dash.cloudflare.com -> Workers & Pages -> Create -> Pages -> Connect to Git.
2. GitHub repo `labreporting/labreporting.github.io` chuno, branch `main`.
3. Framework: None. Build command: khali chhodo. Output directory: `/` (khali).
4. Save and Deploy. Aapko link milega, jaise `pathosathi.pages.dev`.
5. Ab jab bhi GitHub par push hoga, backup site apne aap update hogi.

## Step 2: Firebase mein backup domain allow karo (zaroori)
Firebase Console -> Authentication -> Settings -> Authorized domains -> Add domain:
`pathosathi.pages.dev` (apna asli link). Iske bina backup par login nahi chalega.

## Step 3: Agar main site band ho jaye
- GoDaddy DNS mein `pathosathi.in` ka CNAME/A record Cloudflare Pages ki taraf mod do
  (Cloudflare Pages -> Custom domains -> Set up a domain, wahan jo record bataye wo GoDaddy mein lagao).
- Tab tak labs ko WhatsApp par backup link bhej do: `https://pathosathi.pages.dev`
- Nayi domain par login ke liye Step 2 ki tarah us domain ko bhi Authorized domains mein jodo.

## Step 4: Code ka offline backup
- GitHub repo -> Code -> Download ZIP, mahine mein ek baar Google Drive par rakho.
- Firestore data ka backup: Firebase Console -> Firestore -> Import/Export (Blaze plan chahiye),
  ya admin panel se labs ki list export karte raho.

## Dhyan rakho
- Cashfree webhook Worker ka URL (pathosaathi-payment.timesramkola.workers.dev) alag hai, wo website band hone par bhi chalta hai.
- Backup link par Service Worker alag cache banata hai, pehli baar internet chahiye.
