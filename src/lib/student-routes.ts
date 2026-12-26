const studentRoutes = [
  { view: "Dashboard", path: "/" },
  { view: "AI Personal Tutor", path: "/ai-personal-tutor" },
  { view: "Study Planner", path: "/timetable" },
  { view: "To-do List", path: "/to-do-list" },
  { view: "Focus Mode", path: "/focus-mode" },
  { view: "Notes Editor", path: "/notes-editor" },
  { view: "AI Question Generator", path: "/ai-question-generator" },
  { view: "AI Summarizer", path: "/ai-summarizer" },
  { view: "Ask My Notes", path: "/ask-my-notes" },
  { view: "Smart Flashcards", path: "/smart-flashcards" },
  { view: "Vocabulary Builder", path: "/vocabulary-builder" },
  { view: "Mistake Notebook", path: "/mistake-notebook" },
  { view: "Exam Mode", path: "/exam-mode" },
  { view: "Syllabus Tracker", path: "/syllabus-tracker" },
  { view: "Performance Analytics", path: "/performance-analytics" },
  { view: "Scholarship Finder", path: "/scholarship-finder" },
  { view: "AI Doubt Solver", path: "/ai-doubt-solver" },
  { view: "Revision Centre", path: "/revision-centre" },
  { view: "Student Community", path: "/student-community" },
  { view: "Document Library", path: "/document-library" },
  { view: "Notifications", path: "/notifications" },
  { view: "Privacy Policy", path: "/privacy-policy" },
  { view: "Terms and Conditions", path: "/terms" },
  { view: "Profile and Settings", path: "/profile-and-settings" },
] as const;

export type StudentView = (typeof studentRoutes)[number]["view"];

export function studentPathForView(view: StudentView): string {
  return studentRoutes.find((route) => route.view === view)?.path ?? "/";
}

export function studentViewFromPath(pathname: string): StudentView {
  const normalizedPath = `/${pathname.split("/").filter(Boolean).join("/")}`;
  return studentRoutes.find((route) => route.path === normalizedPath)?.view ?? "Dashboard";
}

export function studentSectionParams(): { section: string }[] {
  return studentRoutes
    .filter((route) => route.path !== "/")
    .map((route) => ({ section: route.path.slice(1) }));
}
