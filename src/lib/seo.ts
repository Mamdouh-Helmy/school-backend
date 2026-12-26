import { extra } from "./landingCopy";

export const SITE = {
  url: "https://resala.tech",
  name: "مدرسة رسالة",
  nameEn: "Resala National and International Schools",
  otherNames: ["مدرسة رسالة للغات", "Resala Schools", "Resala Language School"],
  title: "مدرسة رسالة بالبيطاش، الإسكندرية | Resala National and International Schools",
  description:
    "مدرسة رسالة (ناشونال وإنترناشونال) في البيطاش بالعجمي، الإسكندرية. بوابة أولياء الأمور لمتابعة الباص والملاحظات والواجبات والنتائج.",
  keywords: [
    "مدرسة رسالة",
    "مدرسة رسالة بالبيطاش",
    "مدرسة رسالة العجمي",
    "مدرسة رسالة الإسكندرية",
    "مدرسة رسالة للغات",
    "مدارس البيطاش",
    "مدارس العجمي الإسكندرية",
    "مدرسة انترناشونال الإسكندرية",
    "Resala Language School",
    "Resala National and International Schools",
    "Resala Schools Alexandria",
  ],
  phones: ["+201000355323", "+2033089777"],
  email: "resalaschool2022@gmail.com",
  address: {
    street: "شارع بالس، شهر العسل",
    area: "البيطاش، العجمي",
    city: "الإسكندرية",
    country: "EG",
  },
  geo: { latitude: 31.1313706, longitude: 29.7895364 },
  mapUrl: "https://www.google.com/maps?cid=5184219453888013785",
  sameAs: ["https://www.facebook.com/Resalaschools2026"],
};

export const schoolJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "School",
      "@id": `${SITE.url}/#school`,
      name: SITE.name,
      alternateName: [SITE.nameEn, ...SITE.otherNames],
      url: SITE.url,
      logo: {
        "@type": "ImageObject",
        url: `${SITE.url}/logo.png`,
        width: 640,
        height: 640,
      },
      image: `${SITE.url}/opengraph-image.jpg`,
      description: SITE.description,
      telephone: SITE.phones[0],
      email: SITE.email,
      availableLanguage: ["ar", "en"],
      geo: { "@type": "GeoCoordinates", ...SITE.geo },
      hasMap: SITE.mapUrl,
      sameAs: SITE.sameAs,
      areaServed: [
        { "@type": "Place", name: "البيطاش" },
        { "@type": "Place", name: "العجمي" },
        { "@type": "City", name: "الإسكندرية" },
        { "@type": "Country", name: "Egypt" },
      ],
      openingHoursSpecification: [
        {
          "@type": "OpeningHoursSpecification",
          dayOfWeek: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"],
          opens: "07:00",
          closes: "16:00",
        },
      ],
      contactPoint: SITE.phones.map((telephone) => ({
        "@type": "ContactPoint",
        telephone,
        contactType: "admissions",
        areaServed: "EG",
        availableLanguage: ["ar", "en"],
      })),
      address: {
        "@type": "PostalAddress",
        streetAddress: `${SITE.address.street}، ${SITE.address.area}`,
        addressLocality: SITE.address.city,
        addressRegion: SITE.address.city,
        addressCountry: SITE.address.country,
      },
      hasOfferCatalog: {
        "@type": "OfferCatalog",
        name: "المراحل الدراسية",
        itemListElement: extra.ar.stages.items.map((stage) => ({
          "@type": "Offer",
          itemOffered: {
            "@type": "EducationalOccupationalProgram",
            name: `${stage.name} (${stage.grades})`,
            description: stage.desc,
          },
        })),
      },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE.url}/#website`,
      url: SITE.url,
      name: SITE.name,
      description: SITE.description,
      inLanguage: ["ar", "en"],
      publisher: { "@id": `${SITE.url}/#school` },
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE.url}/#faq`,
      inLanguage: "ar",
      mainEntity: extra.ar.faq.items.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.a,
        },
      })),
    },
  ],
};
