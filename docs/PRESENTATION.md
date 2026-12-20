# Presentation - PlayBook (10 slides)

| # | Slide | Content | Presenter |
|---|---|---|---|
| 1 | Title | PlayBook - book sports venues in minutes. Team names, course | all |
| 2 | Problem and idea | Finding a free pitch/court is slow; PlayBook shows live availability and books in seconds | any |
| 3 | Features | Search + filters, hourly booking, my bookings, admin dashboard | any |
| 4 | Architecture | Browser -> Express API -> SQLite, Firebase for sign-in (draw the diagram from `FINAL_DOCUMENTATION.md` section 4) | any |
| 5 | Authentication (Part 1) | Firebase login, token on every request, admin = signed claim | Part 1 |
| 6 | Venues (Part 2) | schema, 5 endpoints, validation, server-chosen icon/colour | Part 2 |
| 7 | Bookings (Part 3) | unique index prevents double booking, price snapshot, cancel frees slot | Part 3 |
| 8 | Live demo | see script below | all |
| 9 | Testing | 32 API tests + 35 browser-level checks, all passing | any |
| 10 | Challenges and future work | async migration, race conditions; payments, reminders, photos | any |

## Demo script (about 3 minutes)
1. Home -> quick search "Padel" -> venues list filtered.
2. Sign up as a new player -> open a venue -> pick tomorrow 10:00 -> **Confirm**.
3. Open the same venue as a second browser (private window, another player): the 10:00 slot is already grey.
4. My Bookings -> **Cancel** -> the slot is free again.
5. Sign in as admin -> dashboard cards -> add a venue -> edit it -> cancel a booking -> delete the venue.
6. Show the terminal: `npm test` and `npm run test:e2e` all green.

## الكلام (بالعامية - كل واحدة تقول جزءها)

**سلايد 2 - الفكرة:** "إحنا عملنا PlayBook، موقع بتدوّري فيه على ملعب، وتشوفي المواعيد الفاضية، وتحجزي في ثواني. المشكلة إن الحجز العادي بيكون بالتليفون وبيحصل فيه لخبطة."

**سلايد 4 - المعمارية:** "الصفحات بتكلّم سيرفر Express، والسيرفر بيخزّن في قاعدة SQLite. وFirebase مسؤول بس عن تسجيل الدخول."

**سلايد 5 - تسجيل الدخول:** "الباسورد مش بنخزّنه إحنا، Firebase هو اللي بيتعامل معاه. وبعد الدخول بيدّينا توكن موقّع، وبنبعته مع كل طلب، والسيرفر بيتأكد منه. والأدمن هو حد عنده صلاحية موقّعة جوه التوكن، ومينفعش حد يغيّرها من المتصفح."

**سلايد 6 - الأماكن:** "في جدول venues وخمس endpoints: القراءة للكل، والإضافة والتعديل والحذف للأدمن بس. السيرفر بيراجع كل البيانات، وهو اللي بيحدد الأيقونة واللون عشان محدش يحقن كود."

**سلايد 7 - الحجوزات:** "أهم حاجة منع الحجز المزدوج. بدل ما نعتمد على الكود، حطينا قيد في قاعدة البيانات يمنع حجزين مؤكدين لنفس الملعب في نفس اليوم والساعة. لو اتنين داسوا في نفس اللحظة، واحد بس بينجح والتاني بياخد رسالة إن الميعاد اتحجز. وسعر الحجز بيتسجل وقت الحجز، فالإيراد مبيتغيرش لو السعر اتعدّل بعدين. ولما حد يلغي، الميعاد بيرجع متاح."

**سلايد 9 - الاختبارات:** "عملنا 32 اختبار للـ API و35 اختبار على الصفحات نفسها، وبيشتغلوا من غير إنترنت، وكلهم ناجحين."

**سلايد 10 - التحديات:** "أصعب حاجة كانت تحويل الصفحات من localStorage لنداءات شبكة، وإننا نخلّي الأمان على السيرفر مش على الواجهة. وفي المستقبل ممكن نضيف دفع أونلاين وتذكيرات وصور للملاعب."

## أسئلة متوقعة
- **إيه اللي بيمنع الحجز المزدوج؟** قيد unique في قاعدة البيانات على (الملعب، اليوم، الساعة) للحجوزات المؤكدة، فمستحيل يتسجل اتنين حتى لو الطلبين وصلوا مع بعض.
- **ليه Firebase للدخول بس؟** عشان الأمان جاهز ومحدش فينا يخزّن باسوردات، والداتا نفسها محتاجة علاقات فاستخدمنا SQL.
- **إزاي بتعمل أدمن؟** بأمر `npm run set-admin` بياخد الـ UID ويضيف claim موقّع على الحساب.
- **لو يوزر عادي حاول يحذف venue؟** السيرفر بيرجّع 403 حتى لو بعت الطلب بـ Postman.
- **ليه SQLite؟** SQL حقيقية من غير تسطيب، والـ schema ينفع MySQL بعدين.
- **ليه سعر الحجز متخزّن في الحجز؟** عشان الإيرادات تفضل صح لو سعر الملعب اتغيّر.
