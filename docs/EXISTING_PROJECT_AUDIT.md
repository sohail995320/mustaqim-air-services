# Existing project audit and preservation

Source baseline: the supplied **Mustaqim-Air-Services-EN-UR(2).zip**, recovered and inspected before rebuilding the upgrade. It contains the existing React/TypeScript/Vite/Tailwind site, original logo/assets and generated static build. The live production origin is https://mustaqim-air-services.web.app.

| Existing area         | Finding and treatment                                                                                                                                                               |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public sections       | Hero, services, destinations, about, assistance highlights, how-it-works, inquiry/contact and footer retained and extended                                                          |
| Branding/assets       | Existing original-branding.png, destination WebP variants, hero images, fonts, favicon and licensing records retained; byte comparison found all 22 original public files unchanged |
| Booking/contact forms | Existing validated inquiry forms prepare WhatsApp messages. Kept intact; added separate real account-backed booking requests                                                        |
| WhatsApp/call         | Existing Faisal number +92 304 9276918 retained, encoded Urdu/English inquiries preserved; no test messages sent                                                                    |
| Google Maps           | Existing outbound map link retained; no paid Maps API or new tracking embed introduced                                                                                              |
| Languages             | Existing LanguageProvider, Urdu dictionary, remembered preference and RTL behavior retained; portal dictionary added                                                                |
| Responsive/animation  | Existing responsive styling, reveal effects, mobile contact bar and reduced-motion behavior retained; portal adds sidebar/menu/table layouts                                        |
| SEO/build             | Existing prerender pipeline, TravelAgency metadata and optimization retained; public package/legal paths and private noindex app shell added                                        |
| Firebase              | Original dist build target/security approach preserved; existing known project/site/default alias fixed to mustaqim-air-services; targeted portal/Auth/package rewrites added       |
| Search Console        | Original ZIP lacked the later live verification file. The actual google4605d5ea99c5bee8.html was fetched read-only from production and added unchanged                              |
| Services/packages     | Original service cards were public content only. Seven real backend categories, CRUD, package catalog/detail and confirmed-seat accounting added                                    |
| Gallery/reviews/legal | Existing public content retained; database-backed gallery and consented real reviews added. Bilingual privacy/terms now linked in public footer and account flows                   |
| Backend/security      | No existing customer database, Auth, RLS, private storage, staff roles, ledger or reminders existed. Added one normalized Supabase backend                                          |
| Configuration         | Backend public settings remain blank in the deliverable. No live project credentials, customer records or production passwords included                                             |

The old bundled build is replaced by a fresh build of the upgraded source. Original public assets remain unchanged; generated SEO files now target the already deployed origin. Do not deploy the supplied unconfigured build. Complete backend setup and live acceptance first.
