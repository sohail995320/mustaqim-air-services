import { useLanguage } from '../lib/language'
import { SectionTitle, WhatsAppLink } from './Shared'

export const faqs = [
  {
    q: 'Where is Mustaqim Air Services located?',
    a: 'Mustaqim Air Services is based in Timergara, Lower Dir, Khyber Pakhtunkhwa, Pakistan. You can contact Faisal directly by phone or WhatsApp on +92 304 9276918.',
    qUr: 'مستقیم ایئر سروسز کہاں واقع ہے؟',
    aUr: 'مستقیم ایئر سروسز تیمرگرہ، لوئر دیر، خیبر پختونخوا، پاکستان میں ہے۔ فیصل سے فون یا واٹس ایپ ‎+92 304 9276918‎ پر براہ راست رابطہ کریں۔',
  },
  {
    q: 'What travel services does Mustaqim Air Services offer?',
    a: 'Air ticket booking, domestic and international flights, reservation assistance, travel consultation, group and family travel, and ticket changes and support subject to your airline\u2019s rules.',
    qUr: 'مستقیم ایئر سروسز کون سی سفری خدمات فراہم کرتی ہے؟',
    aUr: 'ہوائی ٹکٹ بکنگ، ملکی اور بین الاقوامی پروازیں، ریزرویشن میں مدد، سفری مشورہ، گروپ اور خاندانی سفر، اور ایئرلائن کے قواعد کے مطابق ٹکٹ تبدیلی اور معاونت۔',
  },
  {
    q: 'Which destinations can I ask about?',
    a: 'Popular destinations include Dubai, Jeddah, Riyadh and Doha internationally, and Islamabad and Karachi within Pakistan. Share your destination and dates and we will help you explore flight options.',
    qUr: 'کن مقامات کے بارے میں پوچھ سکتا ہوں؟',
    aUr: 'مقبول مقامات میں بین الاقوامی دبئی، جدہ، ریاض اور دوحہ، اور پاکستان میں اسلام آباد اور کراچی شامل ہیں۔ اپنا مقام اور تاریخیں بتائیں، ہم پرواز کے اختیارات تلاش کرنے میں مدد کریں گے۔',
  },
  {
    q: 'How do I book an air ticket from Timergara?',
    a: 'Send a travel inquiry on this website or message Faisal on WhatsApp with your destination, travel dates and passenger details. We will help you understand suitable options before you confirm.',
    qUr: 'تیمرگرہ سے ہوائی ٹکٹ کیسے بک کروں؟',
    aUr: 'اس ویب سائٹ پر سفری استفسار بھیجیں یا فیصل کو واٹس ایپ پر اپنا مقام، سفر کی تاریخیں اور مسافروں کی تفصیلات بھیجیں۔ تصدیق سے پہلے ہم مناسب اختیارات سمجھنے میں مدد کریں گے۔',
  },
]

export function Faq() {
  const { language, t } = useLanguage()
  const ur = language === 'ur'
  return <section id="faq" className="section faq-section"><div className="container">
    <div className="section-top" data-reveal><SectionTitle eyebrow={t("QUESTIONS, ANSWERED")} title={ur ? 'اکثر پوچھے جانے والے سوالات' : 'Questions about travel from Timergara.'}>{ur ? 'ٹکٹ بکنگ سے پہلے عام سوالات کے جوابات۔' : 'Common questions before you book your air ticket.'}</SectionTitle><WhatsAppLink className="text-link">{t("Talk to Faisal")}</WhatsAppLink></div>
    <div className="faq-list">{faqs.map((f) => <details key={f.q} className="faq-item" data-reveal><summary><h3>{ur ? f.qUr : f.q}</h3></summary><p>{ur ? f.aUr : f.a}</p></details>)}</div>
  </div></section>
}
