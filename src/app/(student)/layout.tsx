import type { ReactNode } from "react";
import StudentOS from "./StudentOS";

export default function StudentOSLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <StudentOS />
      {children}
    </>
  );
}
