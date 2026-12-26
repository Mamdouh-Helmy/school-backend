export const SITE = {
  url: "https://resala.tech",
  name: "مدارس رسالة",
  nameEn: "Resala National and International Schools",
  otherNames: ["مدرسة رسالة", "مدرسة رسالة للغات", "Resala Schools", "Resala Language School"],
  title: "مدارس رسالة بالبيطاش، الإسكندرية | Resala National and International Schools",
  description:
    "مدارس رسالة (ناشونال وإنترناشونال) في البيطاش بالعجمي، الإسكندرية. بوابة أولياء الأمور لمتابعة الباص والملاحظات والواجبات والنتائج.",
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
      logo: `${SITE.url}/logo.png`,
      image: `${SITE.url}/opengraph-image.jpg`,
      description: SITE.description,
      telephone: SITE.phones[0],
      email: SITE.email,
      geo: { "@type": "GeoCoordinates", ...SITE.geo },
      hasMap: SITE.mapUrl,
      sameAs: SITE.sameAs,
      contactPoint: SITE.phones.map((telephone) => ({
        "@type": "ContactPoint",
        telephone,
        contactType: "admissions",
        availableLanguage: ["ar", "en"],
      })),
      address: {
        "@type": "PostalAddress",
        streetAddress: `${SITE.address.street}، ${SITE.address.area}`,
        addressLocality: SITE.address.city,
        addressCountry: SITE.address.country,
      },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE.url}/#website`,
      url: SITE.url,
      name: SITE.name,
      inLanguage: "ar",
      publisher: { "@id": `${SITE.url}/#school` },
    },
  ],
};
