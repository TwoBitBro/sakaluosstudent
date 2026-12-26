import type { Metadata } from "next";
import { studentSectionParams, studentViewFromPath } from "@/lib/student-routes";

const SECTION_DESCRIPTIONS: Record<string, string> = {
  "AI Personal Tutor": "Free AI personal tutor for students with step-by-step explanations, voice chat, diagrams, and multilingual support (English, Bengali, Hindi).",
  "Study Planner": "Smart weekly timetable and study planner for students — organize classes, breaks, and study blocks offline on web and Android.",
  "To-do List": "Simple, private student to-do list to track homework, assignments, and daily study tasks offline.",
  "Focus Mode": "Distraction-free Pomodoro focus timer for students with daily goals, streak tracking, and Android Do Not Disturb support.",
  "Notes Editor": "Fast Markdown notes editor for students with local-first privacy, instant search, and offline access.",
  "AI Question Generator": "Generate practice MCQs, short questions, and exam-ready quizzes from your notes or syllabus with AI.",
  "AI Summarizer": "Turn dense chapters, PDFs, and class notes into clear summaries, mind maps, and cheat sheets.",
  "Ask My Notes": "Ask questions directly from your uploaded PDFs and study notes with grounded AI answers.",
  "Smart Flashcards": "Spaced-repetition flashcards for students to review definitions, formulas, and exam concepts faster.",
  "Vocabulary Builder": "Build academic and exam vocabulary with meanings, examples, and quick daily review.",
  "Mistake Notebook": "Log wrong exam and quiz answers to review weak areas before test day.",
  "Exam Mode": "Timed exam practice workspace with AI-generated mock questions and focused review.",
  "Syllabus Tracker": "Track chapters, topics, and completion percentage across every subject.",
  "Performance Analytics": "Real study analytics showing focus minutes, task completion, streaks, and flashcard progress.",
  "Scholarship Finder": "Explore scholarship guidance and prepare requirements inside your study workspace.",
  "AI Doubt Solver": "Upload a tough question or photo and get step-by-step doubt solving from Sujo AI.",
  "Revision Centre": "Focused revision hub combining flashcards, practice questions, and key cheat sheets.",
  "Student Community": "Private 1v1 Study Duels — connect with a friend using a 6-character code, chat live, and battle with Question Pairing.",
  "Document Library": "Private local-first library for your saved notes, AI answers, and study PDFs.",
  "Privacy Policy": "Read how Student OS protects student data with local-first storage, optional Google Drive backup, and strict privacy.",
  "Terms and Conditions": "Read the Student OS Terms & Conditions for web and Android open beta.",
  "Profile and Settings": "Customize Student OS with 31 themes, Sujo natural voice settings, local backups, and Google Drive backup.",
};

export const dynamicParams = false;

export function generateStaticParams() {
  return studentSectionParams();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ section: string }>;
}): Promise<Metadata> {
  const { section } = await params;
  const view = studentViewFromPath(`/${section}`);
  const description =
    SECTION_DESCRIPTIONS[view] ||
    "Plan your study, find your focus, and learn with AI in a calm, private student workspace.";
  const canonical = `/${section}`;

  return {
    title: view,
    description,
    alternates: { canonical },
    openGraph: {
      title: `${view} | Student OS`,
      description,
      url: canonical,
      siteName: "Student OS",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${view} | Student OS`,
      description,
    },
  };
}

export default function StudentSectionPage() {
  return null;
}
