# Staff and customer guide

Use the English/اردو switch at the top. Urdu changes layout direction as well as translated labels; customer-entered names and notes remain as entered. Data needs an internet connection. Do not enter the same payment again just because a network response is slow—check its receipt or retry the unchanged form.

## A normal booking

1. Customer registers/verifies and signs in, opens a service/package, chooses travel details and adds every traveler.
2. The request appears in **Bookings**. Staff opens it, checks availability offline with suppliers, enters price/discount and confirms. The system creates the invoice and, for a package, consumes seats.
3. Customer opens **Documents** inside that booking and uploads a legible allowed file. Staff reviews it. Rejected files show a reason; upload a corrected copy.
4. Accounts opens **Payments** inside the booking and selects **Record manual payment** only after receiving the money. Enter amount, method, actual date, reference and notes. Non-cash methods need a reference.
5. Each installment creates a receipt and updates balance, history, statement and reports. Download the invoice from the booking header and receipts from the Payments tab. They are financial records, not airline tickets.
6. Review **Upcoming Departures** each working day. Open urgent bookings, upload the actual supplier-issued ticket/boarding pass/voucher, approve it, then update preparation. Printed/Issued stops unresolved preparation alerts.
7. Mark the booking Completed after the trip/service is fulfilled. The customer can then submit a review and decide whether to consent to publication.

## Corrections, cancellations and refunds

Confirmed prices and travel dates are locked. Cancel and rebook for a genuine change; record an agreed cancellation charge and a clear reason. The customer credit is shown automatically. A cancellation is not a refund payment.

Accounts requests a refund up to available credit. Admin approves/rejects. Accounts records Processing or Completed, with actual payment method/date/reference. Complete only after returning the money. The refund then affects cash reports and the customer statement.

If a payment or expense was entered incorrectly, an administrator uses Reverse with a reason, then records the correct transaction. This retains original evidence. A payment supporting a pending/completed refund cannot be reversed casually. Collect any outstanding cancellation charge through the normal payment form.

## Reports and statements

Use Reports for financial movements, bookings or outstanding balances. Set Today/Yesterday/This week/This month or a custom range, then optional customer/service/package/status/category filters. Booking reports filter creation dates; departure screens filter travel dates; financial reports use actual payment/correction dates. Export applies those same filters and pages through all matching records up to 10,000.

Statements show opening balance, dated debits/credits, running balance and closing balance. Positive means the customer owes the agency; negative means the agency owes the customer. Cash-basis profit is explained in ARCHITECTURE.md. Filtered service/customer figures exclude unallocated office expenses.

## Administration

- Manage Services and Tour Packages through the agency workspace. Deactivate/unpublish/archive instead of deleting history. Image upload is for public marketing material only.
- Website & integrations edits selected homepage/agency/contact text. Review translations before publishing content. Provider labels show disconnected until real adapters are installed.
- Gallery and genuine consented reviews appear on the public site after publication. There are no fabricated customer reviews.
- A Super Admin assigns staff roles only after staff register and verify their emails. Deactivation blocks subsequent server operations; never share one account across staff.
- Notifications are in-app. The ordinary WhatsApp website link opens a prepared conversation; it does not send automated reminders.
- Archive identity documents only after linked bookings close. Follow the backup guide before permanent cleanup. Keep downloaded identity files, receipts and exports private.

## اردو میں مختصر رہنمائی

اوپر **اردو** منتخب کریں۔ کسٹمر اکاؤنٹ بنا کر تصدیق کرے، سروس یا پیکیج منتخب کرے اور مسافروں کی معلومات کے ساتھ بکنگ کی درخواست دے۔ عملہ دستیابی اور قیمت کی تصدیق کے بعد بکنگ کنفرم کرے گا۔

شناختی دستاویزات بکنگ کے **دستاویزات** حصے میں اپ لوڈ کریں۔ مسترد ہونے پر وجہ پڑھیں اور درست فائل دیں۔ اصل ٹکٹ یا واؤچر عملہ اپ لوڈ اور منظور کرے گا؛ انوائس ٹکٹ کا متبادل نہیں ہے۔

رقم وصول ہونے کے بعد ہی **ادائیگی درج کریں** استعمال کریں۔ رقم، طریقہ، تاریخ اور حوالہ نمبر درست لکھیں۔ ہر قسط کی الگ رسید بنتی ہے اور باقی رقم خود درست ہوتی ہے۔ غلط اندراج حذف کرنے کے بجائے مجاز منتظم وجہ کے ساتھ تصحیح کرے۔

روزانہ **قریب آنے والی روانگیاں** اور اطلاعات دیکھیں۔ ٹکٹ تیار ہونے کے بعد تیاری کی حالت تبدیل کریں۔ رقم واپسی کو صرف حقیقی ادائیگی کے بعد مکمل قرار دیں۔ رپورٹس میں درست تاریخ اور کسٹمر منتخب کر کے PDF یا Excel ڈاؤن لوڈ کریں۔

انٹرنیٹ بند ہونے پر ادائیگی دوبارہ درج نہ کریں؛ کنکشن بحال ہونے پر پہلے ریکارڈ اور رسید چیک کریں۔ نجی فائل یا اکاؤنٹ کسی غیر متعلقہ شخص کے ساتھ شیئر نہ کریں۔


## Khata counter workflow (version with quick entry)

- **New Ticket** (Dashboard, Bookings): choose the customer (or **+ New Customer** without leaving the page), issue date, PNR, sector (for example ISB to RUH), flight date, optional return date, passengers, price and discount. Net Total is calculated live. A price above zero confirms the ticket, creates the invoice and updates the customer's balance in one click. Leave the price empty to save only an inquiry.
- **Money Received Now (وصول)** on the same form records the first payment and receipt at the same time. Only administrators and accounts staff see it.
- **+ Receive Money (وصول)** (green button on Dashboard, Payments, each customer row, the Khata page and each booking): pick the customer, choose a ticket or "Overall account balance" (oldest ticket is cleared first, one receipt per ticket), amount, method, reference and date. It cannot exceed what the customer owes.
- **Customer Khata (کھاتہ)** shows Issue Date, PNR, Sector, Passenger, Flight Date, Price, Discount and the running Total after every line. Received money appears in green with a minus sign. Use Print, PDF or Excel. PDF/Excel headings are in English; the screen is bilingual.
- **Delete Customer** (administrators): works only for a wrong entry with no tickets, invoices, payments, documents or portal login. Otherwise use **Archive / Hide Wrong Entry**: the customer leaves the active list but the Khata and ledger stay correct. Administrators can tick **Show archived customers** and press **Restore customer**.

- **Delete Booking** (administrators; booking page or Tickets list): removes a wrong or duplicate ticket and its invoice. If money was received, press Reverse on the payment first, or Cancel the booking instead. A full copy stays in the Audit Log.
- **Delete Customer** now also removes that customer's tickets that have no money received.

## Daily expenses and money the agency owes

- **Daily Expenses (روزانہ خرچ)**: type what the money was for (for example "lunch for staff"), the amount, date and how it was paid, then **Save Expense**. It is not tied to any customer. Totals for Today, Last 7 days and This month are shown, and everything is deducted from profit. An administrator can **Cancel wrong entry**.
- **Agency Owes (ہمارے ذمے)**: add a person or company, then use **+ We Owe** when the agency takes something on credit and **+ We Paid** when it pays them. The page always shows how much is **still to pay**. Open Khata shows each line with the running remaining, with Print, PDF and Excel. When paying, leave the box ticked if it is a business cost; untick it for something like a loan repayment so profit is not reduced.
- Do not enter the same supplier cost twice: either on the ticket (Supplier Costs) or here as a payment.
