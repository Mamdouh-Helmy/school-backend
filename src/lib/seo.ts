export const SITE = {
  url: "https://resala.tech",
  name: "مدرسة رسالة",
  nameEn: "Resala Academy",
  title: "مدرسة رسالة بالبيطاش، الإسكندرية | Resala Academy",
  description:
    "مدرسة رسالة بالبيطاش في الإسكندرية، تأسست 1998. منصة لمتابعة أولياء الأمور للحضور والباص بالـ QR وملاحظات الفصل ونتائج الامتحانات.",
  founded: "1998",
  phones: ["+201000355323", "033089777"],
  email: "resalaschool2022@gmail.com",
  address: {
    street: "شارع بالس، شهر العسل",
    area: "البيطاش",
    city: "الإسكندرية",
    country: "EG",
  },
};

export const schoolJsonLd = {
  "@context": "https://schema.org",
  "@type": "School",
  "@id": `${SITE.url}/#school`,
  name: SITE.name,
  alternateName: SITE.nameEn,
  url: SITE.url,
  description: SITE.description,
  foundingDate: SITE.founded,
  telephone: SITE.phones[0],
  email: SITE.email,
  address: {
    "@type": "PostalAddress",
    streetAddress: `${SITE.address.street}، ${SITE.address.area}`,
    addressLocality: SITE.address.city,
    addressCountry: SITE.address.country,
  },
};
