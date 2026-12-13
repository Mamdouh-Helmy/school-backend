# School Management Backend

Next.js 16 (App Router) + React 19 + MongoDB/Mongoose 9 + Zod 4 + TypeScript 5. كل الـ API تحت `/api`.

## تشغيل

```bash
cp .env.example .env        # عدّل MONGODB_URI و JWT_SECRET (32+ حرف عشوائي) و CRON_SECRET و SEED_ADMIN_PASSWORD
npm install
npm run seed:admin          # بيعمل أول حساب أدمن (محتاج Node 20.9+)
npm run dev
```

بعد أول دخول للأدمن: غيّر الباسورد من `POST /api/auth/change-password`.

> **تنبيه أمني:** تأكد قبل النشر من استبدال القيم الافتراضية في `.env` (`JWT_SECRET`, `CRON_SECRET`, `SEED_ADMIN_PASSWORD`) بقيم عشوائية قوية.

## رفع الملفات (محلي + S3 / Cloudflare R2)

النظام يدعم طريقتين عبر `UPLOAD_DRIVER` في `.env`:
- `UPLOAD_DRIVER=local` (الافتراضي للتجربة والـ VPS): يرفع الملفات عبر `POST /api/uploads` (`multipart/form-data`) إلى `UPLOAD_LOCAL_DIR` ويخدمها بشكل محمي للمسجلين عبر `GET /api/uploads/:key`.
- `UPLOAD_DRIVER=s3` (للإنتاج مثل Vercel مع **Cloudflare R2** أو **AWS S3**):
  1. اطلب رابط رفع مؤقت من `POST /api/uploads/presign` (`{ filename, mimeType, size, kind }`).
  2. ارفع الملف مباشرة بـ `PUT` إلى `uploadUrl`، ثم احفظ `url` و `key` في `/api/media` أو المرفقات.

## الأوامر المتاحة

- `npm run dev` — تشغيل خادم التطوير
- `npm run build` — بناء نسخة الإنتاج والتحقق من المسارات
- `npm run start` — تشغيل نسخة الإنتاج
- `npm run typecheck` — توليد أنواع Next.js (`next typegen`) وفحص TypeScript (`tsc --noEmit`)
- `npm test` — تشغيل الاختبارات الآلية (`tests/**/*.test.ts`)
- `npm run seed:admin` — إنشاء حساب الأدمن الأول

## الأدوار
`admin` · `teacher` · `student` (حساب الطالب اللي بيستخدمه ولي الأمر) · `controller` · `bus_supervisor`

## ترتيب الإعداد (من الأدمن)
1. `PATCH /api/admin/settings` (اسم المدرسة والشعار واللون)
2. `POST /api/admin/classes` و `/api/admin/subjects`
3. `POST /api/admin/users` (مدرسين / كنترول / مشرفي باص) ← بيرجّع الباسورد مرة واحدة
4. `POST /api/admin/assignments` (ربط المدرس بفصل ومادة)
5. `POST /api/admin/buses` (مع المشرف)
6. `POST /api/admin/students` ← بيعمل حساب + Student ID + QR، والباسورد بيظهر مرة واحدة
7. `GET /api/admin/students/:id/qr` ← صورة الـ QR للطباعة

## الـ endpoints

| المجموعة | المسارات |
|---|---|
| Public & Health | `GET health` (يتحقق من اتصال MongoDB) · `GET school` (اسم المدرسة والشعار واللون) |
| Auth | `POST auth/login` · `POST auth/logout` · `GET auth/me` · `POST auth/change-password` |
| Uploads | `POST uploads` (multipart) · `POST uploads/presign` · `GET uploads/:key` (محمي بالجلسة) |
| Admin | `admin/settings` · `admin/students` (+`/:id` GET/PATCH/DELETE, `/:id/qr`) · `admin/users` (+`/:id`, `/:id/reset-password`) · `admin/devices` (+`/:userId/reset`) · `admin/classes` · `admin/subjects` · `admin/assignments` (+`/:id`) · `admin/buses` (+`/:id`) · `admin/timetable` (+`/:id`) · `admin/attendance` (GET/POST + نطاق تواريخ وملخص) · `admin/scan-logs` · `admin/notes` · `admin/logs` · `admin/stats` · `admin/exams/:id/approve` · `admin/exams/:id/reopen` |
| Teacher | `teacher/classes` · `teacher/classes/:id/students` · `teacher/notes` (+`/:id`) · `teacher/homework` (+`/:id` PATCH/DELETE) |
| Controller | `controller/exams` (+`/:id`, `/:id/results` مع `?q=`, `/:id/submit`, `/:id/export`) · `controller/summary` (+`/export`) |
| Parent | `parent/me` · `parent/subjects` · `results` · `attendance` · `notes` · `timetable` · `homework` · `exams` |
| Bus | `bus/scan` · `bus/roster` · `bus/absence` |
| مشترك | `announcements` (+`/:id`) · `notifications` (+`/read`) · `albums` (+`/:id` GET/PATCH/DELETE) · `media` (GET/POST +`/:id` PATCH/DELETE) |
| Cron | `GET cron/release-notifications` (Header: `Authorization: Bearer $CRON_SECRET`) |

## ازاي المتطلبات الحساسة اتنفذت

**ربط الحساب بجهاز واحد:** أول تسجيل دخول للطالب، السيرفر بيولّد توكن عشوائي سري ويحطه في cookie (httpOnly) وبيخزّن الـ hash بتاعه في `Device`. أي جهاز تاني بيترفض بـ `DEVICE_MISMATCH`. الفحص بيتعمل على **كل request** مش بس وقت الدخول، فلما الأدمن يفك الربط (`POST admin/devices/:userId/reset`) الجهاز القديم بيتفصل فوراً. مفيش اعتماد على IP. وفيه unique index جزئي في الداتابيز بيمنع أكتر من جهاز active للحساب. المحاولات المرفوضة بتتسجل في `ActivityLog` (`device_rejected`).
> لو ولي الأمر مسح cookies المتصفح، هيتعامل كجهاز جديد ويتطلب فك الربط من الإدارة. ده السلوك المقصود، والـ frontend لازم يوضحه للمستخدم.

**الدرجات:** الكنترول يدخّل (draft) ← يرسل (submitted) ← الأدمن يعتمد (approved) مع `releaseAt`. الدرجة المعتمدة مقفولة (409) إلا لو الأدمن عمل `reopen`. ولي الأمر مش بيشوف غير المعتمد اللي ميعاده جه. المجموع والنسبة والتقدير بيتحسبوا في السيرفر. كل تغيير في `ActivityLog` بالقيمة القديمة والجديدة.

**الحضور:** unique index على (طالب، تاريخ، رحلة) بيمنع التكرار. كل مسح (حتى المرفوض) بيتسجل في `ScanLog`. المشرف مش بيقدر يسجل غير طلاب باصه.

**الصلاحيات والأمان:** كل route متغلّف بـ `route([...roles], handler)` المتوافق مع Next.js 16 async `params`. المدرس بيشوف فصوله بس (`assertTeacherHasClass`). الطالب بياخد بياناته هو بس لأن الـ id بييجي من الجلسة مش من الـ request. bcrypt (cost 12)، JWT في cookie httpOnly، قفل الحساب بعد 5 محاولات غلط، rate limit على الدخول وتغيير كلمة المرور، فحص Origin على طلبات التعديل، headers أمنية موحّدة في `next.config.ts` (CSP, HSTS, COOP, CORP, Permissions-Policy)، حماية CSV export من formula injection، و validation بـ Zod 4.

## اللي لسه يعتمد على البنية التحتية
- **Backup تلقائي**: يتم تفعيله من MongoDB Atlas أو cron بـ `mongodump`.
- **Rate limit** الحالي in-memory (instance واحدة). لو هتشغّل أكتر من instance استخدم Redis.
- **HTTPS**: بيجي من الاستضافة (Vercel / Nginx / Cloudflare). الـ cookies بتبقى `secure` في production.
- **Push و Email**: الإشعارات داخل الموقع جاهزة، والباقي مرحلة تانية.
