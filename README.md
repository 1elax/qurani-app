# بِيُسر | Qurani

موقع عربي لقراءة القرآن الكريم والتفسير، والاستماع للتلاوات والأذكار والأحاديث، مع بوت Discord ولوحة تحكم وDiscord Activity. الموقع يستخدم Next.js وReact وTypeScript وSCSS، والبوت يستخدم discord.js وSQLite.

## المتطلبات
- Node.js 22.18 أو أحدث، وnpm وGit.
- FFmpeg لتشغيل التلاوات في القنوات الصوتية.
- تطبيق وبوت في [Discord Developer Portal](https://discord.com/developers/applications).

## 1. تثبيت وتشغيل الموقع

انسخ رابط المستودع من GitHub ثم شغّل:

~~~bash
git clone https://github.com/1elax/qurani-app.git
cd qurani-app
npm ci
npm run dev
~~~

الموقع: http://localhost:3000، ولوحة التحكم: http://localhost:3000/dashboard.

للإنتاج:

~~~bash
npm run build
npm run start
~~~

## 2. إعداد تطبيق Discord والبوت

1. أنشئ تطبيقًا في Discord Developer Portal، ثم من تبويب Bot أنشئ البوت واحفظ التوكن في جهازك فقط.
2. فعّل Message Content Intent في تبويب Bot؛ يحتاج البوت إليه لقراءة الأوامر النصية. لا تمنحه Administrator لمجرد تشغيله.
3. من OAuth2 → URL Generator اختر bot وapplications.commands، وصلاحيات View Channels وSend Messages وRead Message History وEmbed Links وAttach Files، وللصوت Connect وSpeak. امنح Manage Nicknames فقط إن احتجت تخصيص الاسم. افتح رابط الدعوة وأضف البوت إلى سيرفر تملك صلاحية إدارته.
4. من OAuth2 أضف Redirect URI: http://localhost:3000/api/biyusr/auth/callback. عند النشر استخدم رابط HTTPS الحقيقي لنفس المسار.
5. انسخ Application ID وClient Secret لاستخدامهما محليًا في لوحة التحكم. لا تشارك التوكن أو السر.

## 3. متغيرات البيئة (تُنشأ محليًا فقط)

لا يحتوي المستودع على ملفات .env أو .env.example أو قاعدة بيانات تشغيلية. أنشئ ملفًا باسم .env في جذر المشروع واكتب المتغيرات التالية بقيمك الخاصة، بصيغة KEY=value:

| المتغير | الغرض |
| --- | --- |
| BIYUSR_WEB_URL | عنوان الموقع، مثل http://localhost:3000 |
| BIYUSR_SESSION_SECRET | مفتاح جلسة عشوائي مستقل بطول 32 حرفًا على الأقل |
| BIYUSR_OWNER_ID | معرّف مستخدم Discord للمالك |
| BIYUSR_CONFIG_KEY | مفتاح تشفير إعدادات الاتصال من 64 رمزًا سداسيًا |
| DISCORD_CLIENT_ID | Application ID العام |
| DISCORD_CLIENT_SECRET | سر تطبيق OAuth2 |
| BIYUSR_DB_PATH | اختياري: المسار المطلق لقاعدة SQLite المشتركة |
| NEXT_PUBLIC_DISCORD_ACTIVITY_CLIENT_ID | اختياري: Application ID العام لتطبيق Activity |
| NEXT_PUBLIC_SITE_URL | اختياري: عنوان الموقع المنشور |

لتوليد مفتاحين مستقلين آمنين، نفّذ الأمر مرتين واحفظ كل نتيجة في متغيرها المناسب:

~~~bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
~~~

داخل discord-bot أنشئ ملف .env محليًا، ولا ترفعه. المتغيرات:

- DISCORD_TOKEN: توكن البوت الخاص بك.
- BIYUSR_CONFIG_KEY: نفس مفتاح تشفير الإعدادات الموجود في ملف الموقع.
- BIYUSR_SITE_URL: رابط الموقع، مثل http://localhost:3000.
- BIYUSR_DB_PATH (اختياري): نفس المسار المطلق المعرّف في الموقع عند الحاجة. افتراضيًا يستخدم المشروع discord-bot/data/biyusr.sqlite.

تأكد من تشغيل الموقع والبوت على بيئة يمكنهما الوصول فيها إلى قاعدة البيانات نفسها. لا تضع توكنًا أو سرًا في متغير يبدأ بـ NEXT_PUBLIC.

## 4. تثبيت وتشغيل البوت

من نافذة طرفية ثانية، في جذر المشروع:

~~~bash
cd discord-bot
npm ci
npm run check
npm test
npm start
~~~

التثبيت قد يحتاج السماح لبرنامج ffmpeg-static بتنفيذ خطوات التثبيت الموثوقة. إن لم يتوفر FFmpeg، ثبّته من مصدر رسمي موثوق. بعد ظهور البوت Online في Discord، جرّب -مساعدة في سيرفر الاختبار. للنشر المستمر استخدم استضافة Node.js آمنة مع تخزين دائم للبيانات.

أمثلة: -مصحف 1، -سورة الفاتحة، -تفسير البقرة 255، -قراء، -تشغيل الفاتحة، -أذكار، -صلاة، -حديث 1، -اعدادات. التفاصيل في [README البوت](discord-bot/README.md).

## 5. Discord Activity

يتضمن المشروع شاشة استماع داخل Discord دون بث الصوت إلى القناة. راجع [إعداد Activity](DISCORD_ACTIVITY.md) لمسارات URL وتجربة التلاوة داخل التطبيق.

## البنية

| المجلد | المحتوى |
| --- | --- |
| src/app | صفحات الموقع، لوحة التحكم وواجهات API |
| src/components | مكونات واجهة المستخدم والمشغّل |
| src/content، src/data | المحتوى ولقطات البيانات |
| src/lib | خدمات الموقع والتخزين والمشغّل |
| public | الصور والخطوط والأصول |
| scripts | أدوات تحديث البيانات والأصول |
| discord-bot | البوت واختباراته وأصوله |

المحفوظات في المتصفح، وإعدادات السيرفر والتذكيرات في SQLite. لا يحتفظ المستودع ببيانات المستخدمين أو قواعد بيانات التشغيل.

## المصادر والتراخيص

الكود الأصلي للمشروع منشور بموجب رخصة [MIT](LICENSE). لا تشمل هذه الرخصة بيانات القرآن والتفسير أو الخطوط أو الصور والمحتوى والمواد ذات الرخص المستقلة.

راجع صفحة /about وsrc/content/sources.ts. يُحافظ على نسب نص القرآن إلى Tanzil (CC BY 3.0)، ومصدر quran-json (CC BY-SA 4.0)، والتفسير من QuranEnc، وترقيم الصفحات من Quranpedia، والتلاوات المتدفقة من MP3Quran وEveryAyah. رخص الخطوط OFL في public/fonts. لا تمنح رخصة كود المشروع أي حقوق إضافية على البيانات أو الخطوط أو أصول الأطراف الثالثة؛ التزم بشروط كل مصدر. المشروع للقراءة والاستماع والتذكير وليس مصدرًا للفتوى.

## تجديد البيانات عند الحاجة

~~~bash
node scripts/fetch-data.mjs
node scripts/fetch-fonts.mjs
~~~
