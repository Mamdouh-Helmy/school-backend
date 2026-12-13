export type Lang = "ar" | "en";

export const copy = {
  ar: {
    dir: "rtl" as const,
    nav: {
      about: "عن المدرسة",
      academics: "المراحل الدراسية",
      campusLife: "الحياة المدرسية",
      news: "الأخبار والتقويم",
      contact: "تواصل معنا",
      login: "تسجيل الدخول",
    },
    hero: {
      eyebrow: "مدرسة رسالة • بيئة تعليمية متكاملة",
      titleLine1: "حيث يُصنع الشغف بالعلم،",
      titleLine2: "وتنمو الشخصية.",
      subtitle:
        "في مدرسة رسالة، نجمع بين قوة التأسيس الأكاديمي والرعاية التربوية اليومية في بيئة آمنة ومنظمة — ليشعر الطالب بالانتماء، ويبقى ولي الأمر على تواصل دائم وهادئ مع يوم ابنه الدراسي.",
      ctaPrimary: "بوابة تسجيل الدخول",
      ctaSecondary: "استكشف المراحل الدراسية",
      cardTag: "اليوم الدراسي في رسالة",
      cardYearLabel: "العام الدراسي",
      cardHoursLabel: "ساعات الدوام",
      cardHoursValue: "07:30 ص – 02:30 م",
      cardBusLabel: "النقل المدرسي",
      cardBusValue: "خطوط منظمة ومشرف لكل حافلة",
      cardPortalLabel: "متابعة ولي الأمر",
      cardPortalValue: "النتائج، الواجبات، الحضور، والملاحظات",
    },
    about: {
      eyebrow: "رسالتنا التربوية",
      title: "تعليم يبني العقل ويحترم خصوصية كل طالب.",
      quote:
        "نؤمن في مدرسة رسالة أن المدرسة الحقيقية ليست مبنىً وفصولاً فحسب، بل شراكة يومية صادقة بين المعلم والأسرة تصنع طالباً واثقاً، محباً للمعرفة، ومنضبطاً في سلوكه.",
      quoteAuthor: "إدارة مدرسة رسالة",
      pillars: [
        {
          title: "رعاية تعليمية متدرجة",
          desc: "مناهج متوازنة تجمع بين التأسيس المتين في العربية والإنجليزية والرياضيات والعلوم، مع متابعة مستمرة لمستوى كل طالب.",
        },
        {
          title: "بيئة آمنة ومنظمة",
          desc: "من لحظة صعود الطالب إلى الحافلة المدرسية وحتى عودته إلى المنزل، تحيطه إجراءات إشراف دقيقة وتواصل مباشر مع الأسرة.",
        },
        {
          title: "شراكة صادقة مع ولي الأمر",
          desc: "متابعة دورية لملاحظات المعلمين اليومية، الحضور، الواجبات، والتقييمات الفصلية بوضوح وشفافية تامة.",
        },
      ],
    },
    academics: {
      eyebrow: "المراحل الدراسية",
      title: "مسيرة تعليمية متصلة من التأسيس حتى التخرج.",
      subtitle: "ثلاث مراحل دراسية متكاملة تراعي الفروق العمرية وتبني مهارات الطالب خطوة بخطوة.",
      stages: [
        {
          num: "01",
          name: "المرحلة الابتدائية",
          grades: "الصف الأول — السادس",
          desc: "غرس حب القراءة والبحث، وبناء الأساس السليم في اللغات والحساب والعلوم بأسلوب تفاعلي دافئ.",
          subjects: ["اللغة العربية والإنجليزية", "الرياضيات التأسيسية", "العلوم والاستكشاف"],
        },
        {
          num: "02",
          name: "المرحلة الإعدادية",
          grades: "الصف السابع — التاسع",
          desc: "تنمية التفكير التحليلي والعمل الجماعي داخل المعامل والمكتبة، مع تقييمات دورية دقيقة للمستوى.",
          subjects: ["المعامل العلمية", "البرمجة والتقنية", "البحث والمشروعات"],
        },
        {
          num: "03",
          name: "المرحلة الثانوية",
          grades: "الصف العاشر — الثاني عشر",
          desc: "تأهيل أكاديمي جاد للالتحاق بأفضل الجامعات عبر خطط دراسية منضبطة وإرشاد أكاديمي مستمر.",
          subjects: ["المسارات التخصصية", "اختبارات قياس المستوى", "الإرشاد الجامعي"],
        },
      ],
    },
    campusLife: {
      eyebrow: "الحياة المدرسية",
      title: "مساحات تنمّي الموهبة والانضباط.",
      subtitle: "يوم الطالب في مدرسة رسالة متوازن بين الحصص الدراسية، الأنشطة، والاهتمام بالسلوك.",
      spaces: [
        {
          title: "معامل العلوم والحاسب",
          desc: "تطبيق عملي للمفاهيم العلمية والتقنية في مختبرات مجهزة بإشراف متخصصين.",
        },
        {
          title: "المكتبة المركزية والقراءة",
          desc: "مكتبة هادئة تضم مئات المصادر العربية والأجنبية لتشجيع القراءة الحرة والبحث.",
        },
        {
          title: "الملاعب والأنشطة الطلابية",
          desc: "برامج رياضية وفنية ومسابقات ثقافية تصقل روح الفريق والقيادة لدى الطلاب.",
        },
        {
          title: "النقل المدرسي الآمن",
          desc: "حافلات مدرسية مجهزة بخطوط واضحة ومشرفين مدربين يتابعون صعود ونزول الطلاب.",
        },
      ],
    },
    voices: {
      eyebrow: "آراء أولياء الأمور",
      title: "ثقة الأسر هي رصيدنا الحقيقي.",
      items: [
        {
          quote:
            "أكثر ما يريحني في مدرسة رسالة هو الاهتمام الفعلي بتفاصيل يوم ابني، سواء في ملاحظات المعلمين أو الاطمئنان على وصوله صباحاً.",
          name: "أم عمر — ولية أمر بالصف الخامس",
        },
        {
          quote:
            "النظام والالتزام داخل المدرسة واضحان جداً؛ الجداول والواجبات والنتائج تصلنا بانتظام وبصورة محترمة ومرتبة.",
          name: "م. طارق عبد الرحمن — ولي أمر بالمرحلة الإعدادية",
        },
        {
          quote:
            "معلمو المرحلة الابتدائية قريبون جداً من الطلاب، وتشجيعهم المستمر صنع فارقاً كبيراً في حب ابنتي للمدرسة.",
          name: "د. ندى حسن — ولية أمر بالصف الثالث",
        },
      ],
    },
    noticeboard: {
      eyebrow: "الأخبار والتقويم",
      title: "مستجدات مدرسة رسالة.",
      subtitle: "تابع أحدث الإعلانات الرسمية ومواعيد التقويم الدراسي والفعاليات المدرسية.",
      liveLabel: "محدّث",
      fallbackItems: [
        { month: "مايو", day: "14", tag: "جدول الامتحانات", title: "انطلاق اختبارات نهاية الفصل الدراسي الثاني" },
        { month: "مايو", day: "22", tag: "إجازة رسمية", title: "إجازة رسمية للطلاب وهيئة التدريس — تُستأنف الدراسة الأحد" },
        { month: "إرشاد", day: "", tag: "اللائحة المدرسية", title: "تذكير بمواعيد الحضور الصباحي والزي المدرسي المعتمد" },
      ],
      portalHint: "للاطلاع على الإعلانات الخاصة بفصل ابنك وجدول الحصص، سجّل الدخول إلى البوابة.",
    },
    faq: {
      eyebrow: "أسئلة شائعة",
      title: "معلومات تهم الأسرة.",
      items: [
        {
          q: "ما هي مواعيد اليوم الدراسي في مدرسة رسالة؟",
          a: "تُفتح بوابات المدرسة في السابعة والربع صباحاً، ويبدأ الطابور والحصة الأولى في السابعة والنصف، وينتهي اليوم الدراسي في الثانية والنصف عصراً.",
        },
        {
          q: "كيف يحصل ولي الأمر على حساب المتابعة الإلكتروني؟",
          a: "تُسلّم إدارة المدرسة كل ولي أمر بيانات الدخول الخاصة بالطالب فور إتمام القيد، ويمكن عبرها متابعة الجداول والواجبات والنتائج والملاحظات والحضور.",
        },
        {
          q: "هل تتوفر خدمة النقل المدرسي لجميع المناطق القريبة؟",
          a: "نعم، تغطي حافلات المدرسة خطوطاً متعددة مع مشرف مرافق لكل خط لتأمين صعود ونزول الطلاب وإبلاغ الأسرة.",
        },
        {
          q: "كيف يمكن التواصل مع إدارة المدرسة أو شؤون الطلاب؟",
          a: "يسعد مكتب الاستقبال وشؤون الطلاب باستقبالكم من الأحد إلى الخميس من السابعة صباحاً حتى الرابعة عصراً أو عبر الهاتف الموضح أدناه.",
        },
      ],
    },
    cta: {
      title: "هل لديك حساب في بوابة مدرسة رسالة؟",
      desc: "سجّل الدخول الآن لمتابعة الجدول الدراسي، النتائج، الحضور، والملاحظات اليومية.",
      btn: "الانتقال إلى تسجيل الدخول",
    },
    footer: {
      hours: "ساعات العمل: الأحد – الخميس، 7:00 ص – 4:00 م",
      linksTitle: "روابط المدرسة",
      rights: "جميع الحقوق محفوظة لـ مدرسة رسالة",
    },
    login: {
      backCampus: "العودة لموقع المدرسة",
      eyebrow: "البوابة الموحدة • مدرسة رسالة",
      titleLine1: "أهلاً بك في",
      titleLine2: "بوابة مدرسة رسالة.",
      subtitle: "سجّل الدخول لمتابعة الحضور، الجدول الدراسي، ملاحظات المعلمين، والنتائج المعتمدة.",
      securityTitle: "حماية خصوصية حساب الطالب",
      securityDesc:
        "حفاظاً على سرية بيانات الطالب، يرتبط حساب ولي الأمر بالهاتف الشخصي عند أول تسجيل دخول. في حال تغيير الهاتف يُرجى مراجعة إدارة المدرسة.",
      cardTitle: "تسجيل الدخول",
      cardSub: "بوابة أولياء الأمور، الهيئة التعليمية، والإدارة",
      usernameLabel: "اسم المستخدم أو رقم الطالب",
      usernamePlaceholder: "مثال: ST2026001",
      passwordLabel: "كلمة المرور",
      passwordPlaceholder: "أدخل كلمة المرور",
      submit: "دخول",
      submitting: "جاري التحقق...",
      helperNote: "في حال نسيان كلمة المرور أو تغيير الهاتف، تواصل مع شؤون الطلاب.",
      successTitle: "تم تسجيل الدخول بنجاح",
      successRole: "الصفة",
      successUsername: "اسم المستخدم",
      successBody: "مرحباً بك في بوابة مدرسة رسالة.",
      logout: "تسجيل الخروج",
      roleNames: {
        admin: "إدارة المدرسة",
        teacher: "معلم",
        student: "ولي أمر / طالب",
        controller: "الكنترول",
        bus_supervisor: "مشرف الباص",
      } as Record<string, string>,
    },
  },
  en: {
    dir: "ltr" as const,
    nav: {
      about: "Our School",
      academics: "Academics",
      campusLife: "Campus Life",
      news: "News & Calendar",
      contact: "Contact",
      login: "Sign In",
    },
    hero: {
      eyebrow: "Resala Academy • Integrated Learning Community",
      titleLine1: "Where curiosity takes root,",
      titleLine2: "and character grows.",
      subtitle:
        "At Resala Academy, strong academic foundations meet attentive daily care in a calm, structured campus—keeping students inspired and families closely connected.",
      ctaPrimary: "Portal Sign In",
      ctaSecondary: "Explore Academics",
      cardTag: "A Day at Resala",
      cardYearLabel: "Academic Year",
      cardHoursLabel: "School Hours",
      cardHoursValue: "07:30 AM – 02:30 PM",
      cardBusLabel: "School Transport",
      cardBusValue: "Dedicated routes with trained supervisors",
      cardPortalLabel: "Family Portal",
      cardPortalValue: "Grades, homework, attendance & teacher notes",
    },
    about: {
      eyebrow: "OUR PHILOSOPHY",
      title: "Education that nurtures the mind and respects every learner.",
      quote:
        "We believe a great school is built on daily partnership between dedicated educators and supportive families—shaping confident learners with strong values.",
      quoteAuthor: "Resala Academy Leadership",
      pillars: [
        {
          title: "Structured Academic Growth",
          desc: "Balanced bilingual curricula in Arabic, English, mathematics, and sciences with attentive follow-up for every student.",
        },
        {
          title: "Safe, Orderly Campus",
          desc: "From morning bus boarding to afternoon dismissal, clear supervision protocols keep every child safe and accounted for.",
        },
        {
          title: "Transparent Family Partnership",
          desc: "Consistent communication around classroom notes, attendance, homework, and official term evaluations.",
        },
      ],
    },
    academics: {
      eyebrow: "ACADEMIC STAGES",
      title: "A continuous journey from early foundations to graduation.",
      subtitle: "Three well-structured stages tailored to each age group's intellectual and personal growth.",
      stages: [
        {
          num: "01",
          name: "Primary Stage",
          grades: "Grades 1 — 6",
          desc: "Cultivating fluent reading, foundational numeracy, and natural curiosity through guided classroom discovery.",
          subjects: ["Arabic & English", "Core Mathematics", "Discovery Science"],
        },
        {
          num: "02",
          name: "Preparatory Stage",
          grades: "Grades 7 — 9",
          desc: "Building analytical reasoning, lab practice, and collaborative project skills backed by periodic assessments.",
          subjects: ["Science Laboratories", "Computing & Tech", "Research Projects"],
        },
        {
          num: "03",
          name: "Secondary Stage",
          grades: "Grades 10 — 12",
          desc: "Rigorous preparation for university admissions with structured study plans, mock exams, and academic advising.",
          subjects: ["Specialized Tracks", "Mock Assessments", "University Guidance"],
        },
      ],
    },
    campusLife: {
      eyebrow: "CAMPUS LIFE",
      title: "Spaces designed for discovery, discipline, and joy.",
      subtitle: "Students experience a thoughtful balance between classroom learning, labs, reading, and athletics.",
      spaces: [
        {
          title: "Science & Computing Labs",
          desc: "Hands-on experimentation and digital literacy guided by dedicated subject instructors.",
        },
        {
          title: "Central Library",
          desc: "A sunlit reading hall stocked with curated Arabic and English collections for independent study.",
        },
        {
          title: "Sports & Student Clubs",
          desc: "Organized athletics, arts, and cultural activities that build teamwork and leadership.",
        },
        {
          title: "Supervised Bus Network",
          desc: "Clear bus routes staffed by trained supervisors ensuring calm morning and afternoon commutes.",
        },
      ],
    },
    voices: {
      eyebrow: "PARENT VOICES",
      title: "Trusted by Resala families.",
      items: [
        {
          quote:
            "What gives us real peace of mind at Resala is how attentive the teachers are—and knowing right away when our son arrives safely.",
          name: "Mrs. Hala Mansour — Grade 5 Parent",
        },
        {
          quote:
            "Everything feels calm and organized. Schedules, homework expectations, and term results are always clear and dependable.",
          name: "Eng. Tarek Abdelrahman — Prep Stage Parent",
        },
        {
          quote:
            "The primary faculty truly know their students. Their daily encouragement made our daughter look forward to every morning.",
          name: "Dr. Nada Hassan — Grade 3 Parent",
        },
      ],
    },
    noticeboard: {
      eyebrow: "NEWS & CALENDAR",
      title: "Around Resala Campus.",
      subtitle: "Stay informed on upcoming exam dates, official school holidays, and campus notices.",
      liveLabel: "Updated",
      fallbackItems: [
        { month: "MAY", day: "14", tag: "EXAM SCHEDULE", title: "Term 2 final examinations begin" },
        { month: "MAY", day: "22", tag: "HOLIDAY", title: "Official campus holiday — classes resume Sunday" },
        { month: "INFO", day: "", tag: "SCHOOL GUIDE", title: "Reminder on morning arrival hours and school uniform" },
      ],
      portalHint: "Sign in to the school portal to view class-specific announcements and timetables.",
    },
    faq: {
      eyebrow: "FREQUENT QUESTIONS",
      title: "Helpful information for families.",
      items: [
        {
          q: "What are the daily school hours at Resala Academy?",
          a: "Campus gates open at 7:15 AM, morning assembly begins at 7:30 AM, and the regular school day concludes at 2:30 PM.",
        },
        {
          q: "How do parents receive their portal login credentials?",
          a: "School Administration provides each family with their student's unique ID and initial password upon enrollment.",
        },
        {
          q: "Does the school provide supervised bus transportation?",
          a: "Yes. Resala operates organized bus routes covering nearby neighborhoods, each accompanied by a dedicated bus supervisor.",
        },
        {
          q: "How can families reach Student Affairs or Admissions?",
          a: "Our front office welcomes visitors Sunday through Thursday from 7:00 AM to 4:00 PM, or via the campus phone listed below.",
        },
      ],
    },
    cta: {
      title: "Already part of the Resala community?",
      desc: "Sign in to access your family, faculty, or administrative school portal.",
      btn: "Go to Sign In",
    },
    footer: {
      hours: "Office hours: Sun–Thu, 7:00 AM – 4:00 PM",
      linksTitle: "Explore",
      rights: "All rights reserved • Resala Academy",
    },
    login: {
      backCampus: "Back to School Website",
      eyebrow: "RESALA ACADEMY PORTAL",
      titleLine1: "Welcome back to",
      titleLine2: "Resala Academy.",
      subtitle: "Sign in to view attendance, timetables, teacher notes, and approved academic records.",
      securityTitle: "Student Account Privacy",
      securityDesc:
        "To protect student records, each parent account binds to one primary phone upon first sign-in. Contact Student Affairs if you change devices.",
      cardTitle: "Sign In",
      cardSub: "Access for Parents, Faculty, and School Administration",
      usernameLabel: "Username or Student ID",
      usernamePlaceholder: "e.g. ST2026001",
      passwordLabel: "Password",
      passwordPlaceholder: "Enter your password",
      submit: "Sign In",
      submitting: "Signing in...",
      helperNote: "Need help with your password or device reset? Contact School Administration.",
      successTitle: "Signed in successfully",
      successRole: "Role",
      successUsername: "Username",
      successBody: "Welcome to Resala Academy Portal.",
      logout: "Sign Out",
      roleNames: {
        admin: "Administration",
        teacher: "Teacher",
        student: "Parent / Student",
        controller: "Exam Office",
        bus_supervisor: "Bus Supervisor",
      } as Record<string, string>,
    },
  },
} as const;
