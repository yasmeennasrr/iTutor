export const studentCurricula = [
  "Egyptian Thanaweya Amma",
  "Cambridge IGCSE / A-Level",
  "International Baccalaureate",
  "American Diploma / SAT",
  "Canadian curriculum",
  "French Baccalauréat",
  "German Abitur",
  "IELTS / TOEFL",
] as const;

export const studentGrades = [
  "Grade 9",
  "Grade 10",
  "Grade 11",
  "Grade 12",
  "A-Level Year 1",
  "A-Level Year 2",
] as const;

export const studentSubjects = [
  "Mathematics",
  "Biology",
  "Physics",
  "Chemistry",
  "English",
] as const;

export function isValidStudentName(value: string) {
  return /^[\p{L}\p{M}][\p{L}\p{M}'’ -]{1,119}$/u.test(value.trim());
}

