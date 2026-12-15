// src/lib/deadline.ts
// يوم التسليم نفسه محسوب كله، والتسليم بيقفل بعده
export function isDeadlinePassed(dueDate?: Date | string | null) {
  if (!dueDate) return false; // واجب من غير ميعاد يفضل مفتوح
  return Date.now() > new Date(dueDate).getTime() + 86_400_000;
}