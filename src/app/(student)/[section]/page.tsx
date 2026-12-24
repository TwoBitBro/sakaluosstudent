import { studentSectionParams } from "@/lib/student-routes";

export const dynamicParams = false;

export function generateStaticParams() {
  return studentSectionParams();
}

export default function StudentSectionPage() {
  return null;
}
