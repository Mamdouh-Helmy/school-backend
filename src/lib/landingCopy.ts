import type { Lang } from "@/locales/types";

export interface LandingExtra {
  stats: { v: string; l: string }[];
  features: { eyebrow: string; title: string; sub: string; items: { t: string; d: string }[] };
  stages: {
    eyebrow: string;
    title: string;
    sub: string;
    items: { n: string; grades: string; name: string; desc: string; subjects: string[] }[];
  };
  voices: { eyebrow: string; title: string; items: { q: string; name: string; role: string }[] };
  faq: { eyebrow: string; title: string; items: { q: string; a: string }[] };
  stamp: string;
  cta: { title: string; desc: string; btn: string };
  footerLinks: { day: string; stages: string; features: string; faq: string };
}

export const extra: Record<Lang, LandingExtra> = {
  ar: {
    stats: [
      { v: "+1,200", l: "طالب وطالبة" },
      { v: "+85", l: "معلم ومعلمة" },
      { v: "18", l: "باص بخطوط آمنة" },
      { v: "28", l: "عاماً من الخبرة" },
    ],
    features: {
      eyebrow: "كل ما تحتاجه الأسرة",
      title: "منصة واحدة، طمأنينة كاملة.",
      sub: "صُممت كل أداة لتوفر على ولي الأمر الوقت وتمنحه صورة واضحة عن يوم ابنه.",
      items: [
        { t: "متابعة الباص لحظياً", d: "إشعار فوري عند صعود الطالب ونزوله، مع سجل كامل للرحلات الصباحية والمسائية." },
        { t: "بطاقة QR ذكية", d: "هوية رقمية فريدة لكل طالب تُمسح في ثانية، ولا تعمل بعد إعادة توليدها." },
        { t: "ملاحظات المعلمين", d: "ملاحظات أكاديمية وسلوكية وإيجابية مع سجل تعديلات شفاف." },
        { t: "نتائج معتمدة", d: "درجات تُحسب تلقائياً وتُعتمد من الإدارة وتظهر في الموعد المحدد." },
        { t: "إعلانات وتقويم", d: "أخبار المدرسة والإجازات وجداول الامتحانات في لوحة واحدة." },
        { t: "ألبومات الأنشطة", d: "صور وفيديوهات من الأنشطة والرحلات بصلاحيات محكومة." },
      ],
    },
    stages: {
      eyebrow: "المراحل الدراسية",
      title: "رحلة تعليمية تنمو مع طفلك.",
      sub: "ثلاث مراحل متكاملة، كل مرحلة تبني على التي قبلها.",
      items: [
        { n: "01", grades: "الصفوف 1 – 6", name: "المرحلة الابتدائية", desc: "أساس قوي في القراءة والحساب والفضول العلمي، في بيئة دافئة وآمنة.", subjects: ["اللغة العربية", "الرياضيات", "العلوم", "اللغة الإنجليزية"] },
        { n: "02", grades: "الصفوف 7 – 9", name: "المرحلة الإعدادية", desc: "تعميق المهارات وبناء الشخصية، مع أنشطة بحثية ومشروعات جماعية.", subjects: ["الجبر والهندسة", "العلوم المتكاملة", "الحاسب الآلي", "الدراسات"] },
        { n: "03", grades: "الصفوف 10 – 12", name: "المرحلة الثانوية", desc: "تحضير أكاديمي وتوجيه مهني يفتحان أبواب الجامعات المناسبة.", subjects: ["الفيزياء والكيمياء", "الأحياء", "الرياضيات المتقدمة", "التوجيه الجامعي"] },
      ],
    },
    voices: {
      eyebrow: "أصوات أولياء الأمور",
      title: "كلمات تعني لنا الكثير.",
      items: [
        { q: "أول مرة أطمئن تماماً وأنا في العمل. أعرف متى ركب ابني الباص ومتى وصل.", name: "أ. هالة محمود", role: "ولية أمر الصف الخامس" },
        { q: "ملاحظات المعلمين واضحة ومنظمة، وصرت أتابع الواجبات دون أي تعب.", name: "م. طارق السيد", role: "ولي أمر الصف الثاني" },
        { q: "النتائج تصلني معتمدة وفي موعدها، والشفافية هنا فرق كبير بالنسبة لي.", name: "د. منى عبد الله", role: "ولية أمر الصف التاسع" },
      ],
    },
    faq: {
      eyebrow: "أسئلة شائعة",
      title: "إجابات سريعة للأسر.",
      items: [
        { q: "كيف أحصل على بيانات الدخول؟", a: "تسلّم الإدارة اسم المستخدم (رقم الطالب) وكلمة المرور لولي الأمر عند تسجيل الطالب، ويمكنك تغيير كلمة المرور بعد أول دخول." },
        { q: "لماذا يرتبط الحساب بجهاز واحد؟", a: "لحماية خصوصية الطالب؛ يرتبط الحساب بهاتف ولي الأمر عند أول دخول، ويُرفض أي جهاز آخر حتى تفك الإدارة الربط." },
        { q: "ماذا لو غيّرت هاتفي؟", a: "تواصل مع إدارة المدرسة لفك ربط الجهاز القديم، ثم سجّل الدخول من هاتفك الجديد وسيرتبط تلقائياً." },
        { q: "متى تظهر النتائج؟", a: "بعد مراجعة الكنترول واعتماد الإدارة، وتظهر في الموعد الذي تحدده المدرسة." },
      ],
    },
    stamp: "معتمد",
    cta: { title: "جاهز لبدء يوم أهدأ؟", desc: "سجّل دخولك الآن وتابع الباص والملاحظات والنتائج من مكان واحد.", btn: "دخول البوابة المدرسية" },
    footerLinks: { day: "يوم داخل المدرسة", stages: "المراحل الدراسية", features: "المميزات", faq: "الأسئلة الشائعة" },
  },
  en: {
    stats: [
      { v: "1,200+", l: "Students" },
      { v: "85+", l: "Teachers" },
      { v: "18", l: "Safe bus routes" },
      { v: "28", l: "Years of experience" },
    ],
    features: {
      eyebrow: "EVERYTHING A FAMILY NEEDS",
      title: "One platform. Complete peace of mind.",
      sub: "Every tool is designed to save parents time and show a clear picture of their child's day.",
      items: [
        { t: "Live bus tracking", d: "Instant alerts when your child boards and gets off, with a full morning and afternoon trip history." },
        { t: "Smart QR pass", d: "A unique digital ID scanned in a second, and invalidated the moment it's regenerated." },
        { t: "Teacher notes", d: "Academic, behavioral and positive notes with a transparent edit history." },
        { t: "Approved results", d: "Scores are calculated automatically, approved by administration and released on schedule." },
        { t: "Notices & calendar", d: "School news, holidays and exam schedules in one calm board." },
        { t: "Activity albums", d: "Photos and videos from activities and trips, with controlled permissions." },
      ],
    },
    stages: {
      eyebrow: "ACADEMIC STAGES",
      title: "A learning journey that grows with your child.",
      sub: "Three connected stages, each building on the last.",
      items: [
        { n: "01", grades: "Grades 1 – 6", name: "Primary School", desc: "A strong foundation in reading, numbers and curiosity, in a warm and safe environment.", subjects: ["Arabic", "Mathematics", "Science", "English"] },
        { n: "02", grades: "Grades 7 – 9", name: "Middle School", desc: "Deepening skills and building character through research activities and team projects.", subjects: ["Algebra & Geometry", "Integrated Science", "Computing", "Social Studies"] },
        { n: "03", grades: "Grades 10 – 12", name: "High School", desc: "Academic preparation and career guidance that open the right university doors.", subjects: ["Physics & Chemistry", "Biology", "Advanced Math", "University Guidance"] },
      ],
    },
    voices: {
      eyebrow: "PARENT VOICES",
      title: "Words that mean a lot to us.",
      items: [
        { q: "For the first time I feel completely at ease at work. I know when my son boards the bus and when he arrives.", name: "Mrs. Hala Mahmoud", role: "Grade 5 parent" },
        { q: "Teacher notes are clear and organized, and I keep up with homework without any effort.", name: "Mr. Tarek El-Sayed", role: "Grade 2 parent" },
        { q: "Results arrive approved and on time. That transparency makes a real difference to me.", name: "Dr. Mona Abdallah", role: "Grade 9 parent" },
      ],
    },
    faq: {
      eyebrow: "FREQUENTLY ASKED",
      title: "Quick answers for families.",
      items: [
        { q: "How do I get my login details?", a: "The administration hands parents the username (Student ID) and password at enrollment. You can change the password after your first sign-in." },
        { q: "Why is an account bound to one device?", a: "To protect the student's privacy. The account binds to the parent's phone on first login, and any other device is rejected until administration unbinds it." },
        { q: "What if I change my phone?", a: "Contact school administration to unbind the old device, then sign in from the new phone and it will bind automatically." },
        { q: "When do results appear?", a: "After the exam office reviews and administration approves them, on the release date the school sets." },
      ],
    },
    stamp: "APPROVED",
    cta: { title: "Ready for a calmer school day?", desc: "Sign in now and follow the bus, notes and results from one place.", btn: "Enter School Portal" },
    footerLinks: { day: "A Day at School", stages: "Academic Stages", features: "Features", faq: "FAQ" },
  },
};