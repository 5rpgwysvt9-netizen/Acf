# Store listing drafts (for the client to review)

Arabic text below was written by the developer and **must be checked by a native speaker** before submission.

## App name
- English: **ACF Staff** (subtitle: Al Insania Charity Foundation)
- Arabic: **فريق مؤسسة الإنسانية الخيرية**

## Short description (80 characters)
- EN: Staff app of Al Insania Charity Foundation: orphans, projects, chat, reports.
- AR: تطبيق موظفي مؤسسة الإنسانية الخيرية: الأيتام والمشاريع والمحادثات والتقارير.

## Full description
- EN: ACF Staff is the working app of the Al Insania Charity Foundation team. It works with or without a connection: changes made offline are saved on the phone and sent safely when the connection returns. Sign-in is by account issued by the foundation. What each person sees depends on their role. Features include orphan records and reports, applications, payments, projects, education, attendance, team chat with voice messages, files, and administration for authorised staff. English and Arabic.
- AR: تطبيق «فريق المؤسسة» هو تطبيق العمل لفريق مؤسسة الإنسانية الخيرية. يعمل مع الاتصال وبدونه: التغييرات التي تتم دون اتصال تُحفظ على الهاتف وتُرسل بأمان عند عودة الاتصال. الدخول بحساب تُصدره المؤسسة، وما يراه كل شخص يعتمد على دوره. يشمل التطبيق سجلات الأيتام وتقاريرهم والطلبات والمدفوعات والمشاريع والتعليم والحضور ومحادثات الفريق مع الرسائل الصوتية والملفات والإدارة للمصرّح لهم. باللغتين الإنجليزية والعربية.

## Category / age rating
Business (or Productivity). Not for children; contains no ads; rated for adults (staff only).

## Review notes (paste into App Store Connect "Notes" and Play "App access")
The app is for staff of one organisation; there is no public sign-up. Please use the demo account:
`president@insania.test` / password given in the private field (fictional data on a test server).
Some screens (System, Security, Updates, Website, Accounts) are visible only to administrator accounts; they are online-only and ask for the administrator's password before any change. The app contains no payments for goods or services, no in-app purchases, no ads, no tracking.

## Privacy (draft, for the foundation's lawyer)
- Data the app handles: staff account (name, email), records about orphans and families (children's names, photos, documents), attendance photo at clock-in, chat messages and voice messages, payments entered by staff.
- Where data goes: only to the foundation's own server. No third-party analytics, ads or crash services. Push notifications use Apple (APNs) and Google (FCM) only to deliver short, non-personal alerts.
- On the phone: an encrypted-at-rest sign-in token in the system keystore; a local cache for offline work, removed when a different person signs in or on sign-out; private photos and files are never written to the gallery.
- Deletion: the foundation deletes accounts and records on the server; sign-out removes all local data.
- Contact for questions: (the foundation's address, to be added).

## Google Play data safety (draft answers)
- Data collected: Personal info (name, email), Photos (orphan and attendance photos), Audio (voice messages), Messages (chat), Financial info (payments entered by staff). All are **required for the app to work**, **sent to the foundation's server only**, **encrypted in transit**, **not shared with third parties**, **not used for ads**. Users can request deletion through the foundation.

## Apple privacy "nutrition label" (draft)
Contact info, User content (photos, audio, messages), Identifiers (user id): "linked to the user", **not used for tracking**. No data from third-party SDKs.

## Screenshots needed
6.7" and 5.5" iPhone, 12.9" iPad (the app supports tablets), phone and 7"/10" Android: dashboard, orphans list, orphan profile, chat, notifications, Arabic dashboard. Take them from the demo server only (fictional data, no real photos).
