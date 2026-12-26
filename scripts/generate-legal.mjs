import { writeFile } from "node:fs/promises";
const pages = {
  "privacy.html": {
    title: "Privacy Policy",
    ur: "رازداری کی پالیسی",
    sections: [
      [
        "Your travel information",
        "آپ کی سفری معلومات",
        "We use account contact details, booking requests, traveler details, documents and payment records to arrange and manage travel services. The public WhatsApp forms prepare a message in your browser; sending it in WhatsApp shares it with the agency and WhatsApp. Portal records are saved in the agency’s secured backend.",
        "ہم اکاؤنٹ، بکنگ، مسافروں، دستاویزات اور ادائیگیوں کی معلومات سفری خدمات کے لیے استعمال کرتے ہیں۔ عوامی واٹس ایپ فارم براؤزر میں پیغام تیار کرتا ہے؛ بھیجنے پر وہ ایجنسی اور واٹس ایپ کو ملتا ہے۔ پورٹل کے ریکارڈ محفوظ بیک اینڈ میں رہتے ہیں۔",
      ],
      [
        "Access and storage",
        "رسائی اور ذخیرہ",
        "Customer documents are stored privately. Access is limited to the customer and authorized staff according to their role. Signed download links expire quickly. Authentication and data services use Supabase; the website is hosted on Firebase Hosting. Do not share your password or downloaded identity documents.",
        "صارف کی دستاویزات نجی رہتی ہیں۔ رسائی صارف اور متعلقہ مجاز عملے تک محدود ہے۔ ڈاؤن لوڈ لنک مختصر مدت کے لیے ہوتا ہے۔ اکاؤنٹ اور ڈیٹا کے لیے سپابیس اور ویب سائٹ کے لیے فائربیس ہوسٹنگ استعمال ہوتی ہے۔ اپنا پاس ورڈ یا شناختی دستاویزات دوسروں کو نہ دیں۔",
      ],
      [
        "Retention and requests",
        "ریکارڈ کی مدت اور درخواستیں",
        "The agency retains financial and audit records for operational and applicable record-keeping needs. Documents for closed bookings can be archived and become eligible for deletion after 30 days; deletion is an administrator-controlled operation after backup, not a guaranteed automatic schedule. Ask Faisal at +92 304 9276918 to correct information or request account/document removal. The agency must review outstanding transactions and retention needs before removal.",
        "ایجنسی مالی اور آڈٹ ریکارڈ عملی اور متعلقہ ریکارڈ رکھنے کی ضروریات کے لیے محفوظ رکھتی ہے۔ بند بکنگ کی دستاویزات محفوظ کرکے ۳۰ دن بعد حذف کے لیے اہل ہوتی ہیں۔ حذف ایڈمن بیک اپ کے بعد کرتا ہے، یہ خودکار ضمانت نہیں۔ معلومات درست کرنے یا حذف کی درخواست کے لیے فیصل سے رابطہ کریں۔",
      ],
      [
        "Optional services",
        "اختیاری خدمات",
        "Online payment gateways, automated WhatsApp/SMS and live travel inventory are not active until real providers are connected. Basic site language preference and authentication sessions may be stored in your browser. Business records are not stored as a local browser database.",
        "آن لائن ادائیگی، خودکار واٹس ایپ یا ایس ایم ایس اور سفری انوینٹری تبھی فعال ہوتی ہیں جب اصل فراہم کنندہ منسلک ہو۔ زبان کی ترجیح اور لاگ اِن سیشن براؤزر میں محفوظ ہو سکتے ہیں۔ کاروباری ریکارڈ براؤزر کے مقامی ڈیٹابیس میں نہیں رکھا جاتا۔",
      ],
    ],
  },
  "terms.html": {
    title: "Terms & Conditions",
    ur: "شرائط و ضوابط",
    sections: [
      [
        "Booking requests and confirmation",
        "بکنگ کی درخواست اور تصدیق",
        "Submitting a request does not issue an airline ticket, reserve a hotel, guarantee a visa or confirm package seats. Staff confirm availability, the quotation, payment terms and supplier conditions. Travel is subject to the actual airline, hotel, consular or other supplier terms supplied for your booking.",
        "درخواست بھیجنے سے ٹکٹ جاری، ہوٹل ریزرو، ویزا منظور یا نشست کی تصدیق نہیں ہوتی۔ عملہ دستیابی، قیمت، ادائیگی اور سپلائر کی شرائط کی تصدیق کرتا ہے۔ سفر اصل متعلقہ ادارے کی فراہم کردہ شرائط کے تابع ہے۔",
      ],
      [
        "Accurate information",
        "درست معلومات",
        "Provide correct traveler names, dates and valid travel documents. Check your quotation and issued tickets promptly. An invoice is a billing document, not proof of ticket issuance. Contact the agency immediately about mistakes or changed travel plans.",
        "مسافروں کے درست نام، تاریخیں اور معتبر دستاویزات فراہم کریں۔ قیمت اور جاری شدہ ٹکٹ فوراً چیک کریں۔ انوائس بل ہے، ٹکٹ کے اجرا کا ثبوت نہیں۔ غلطی یا منصوبے کی تبدیلی پر فوراً رابطہ کریں۔",
      ],
      [
        "Payments, changes and refunds",
        "ادائیگیاں، تبدیلیاں اور واپسی",
        "Staff record payments actually received by cash, bank transfer, JazzCash, Easypaisa or a manual card terminal. Keep the transaction reference and agency receipt. Cancellation charges are agreed and recorded for the booking. A requested or approved refund is not a completed payment; completion is recorded only after money is actually returned. Supplier restrictions may apply.",
        "عملہ نقد، بینک، جاز کیش، ایزی پیسہ یا دستی کارڈ ٹرمینل سے واقعی موصول شدہ رقم درج کرتا ہے۔ حوالہ اور رسید محفوظ رکھیں۔ منسوخی کے متفقہ اخراجات بکنگ میں درج ہوتے ہیں۔ رقم واپسی کی درخواست یا منظوری مکمل ادائیگی نہیں؛ اصل واپسی کے بعد مکمل درج ہوتی ہے۔ سپلائر کی پابندیاں لاگو ہو سکتی ہیں۔",
      ],
      [
        "Support",
        "رابطہ",
        "Mustaqim Air Services — Faisal, +92 304 9276918. Timergara, Lower Dir, Khyber Pakhtunkhwa, Pakistan. Contact the agency for the exact office location and booking-specific written conditions.",
        "مستقیم ایئر سروسز — فیصل، +92 304 9276918۔ تیمرگرہ، لوئر دیر، خیبر پختونخوا، پاکستان۔ دفتر کے درست پتے اور بکنگ کی تحریری شرائط کے لیے رابطہ کریں۔",
      ],
    ],
  },
};
const esc = (s) =>
  s.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
for (const [file, p] of Object.entries(pages)) {
  const part = (tag, en, ur) =>
    `<${tag} data-en="${esc(en)}" data-ur="${esc(ur)}">${esc(en)}</${tag}>`;
  await writeFile(
    "public/" + file,
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${p.title} | Mustaqim Air Services</title><link rel="canonical" href="https://mustaqim-air-services.web.app/${file}"><meta name="robots" content="index,follow"><link rel="icon" href="/favicon.svg"><style>body{font:17px/1.85 system-ui,sans-serif;background:#f3f7f6;color:#193748;margin:0}main{max-width:850px;margin:40px auto;background:white;padding:35px;border-radius:14px}nav{display:flex;gap:20px;align-items:center;flex-wrap:wrap}button{padding:8px 15px;cursor:pointer}a{color:#16746c}h1{font-size:32px}h2{font-size:22px;margin-top:35px}footer{border-top:1px solid #ddd;margin-top:30px;padding-top:20px;font-size:14px}@media(max-width:600px){main{margin:10px;padding:24px}body{font-size:16px}}</style></head><body><main><nav><a href="/">Mustaqim Air Services</a><button data-language="en">English</button><button data-language="ur">اردو</button></nav>${part("h1", p.title, p.ur)}${p.sections.map(([h, hu, body, bu]) => part("h2", h, hu) + part("p", body, bu)).join("")}<footer><a href="/">Home</a> · <a href="/privacy.html">Privacy Policy</a> · <a href="/terms.html">Terms &amp; Conditions</a></footer></main><script src="/utility-language.js"></script></body></html>`,
  );
}
