"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import AIAnswer from "@/components/AIAnswer";
import VisualStudyOutput from "@/components/VisualStudyOutput";
import SujoLiveModal from "@/components/SujoLiveModal";
import type { SujoLiveTurn } from "@/lib/sujo-live-client";
import { readAPIResponse } from "@/lib/api-client";
import { apiUrl } from "@/lib/api-url";
import { aiNetworkErrorMessage, OFFLINE_AI_MESSAGE } from "@/lib/ai-offline";
import { deleteRecord, listRecords, putRecord, type StoredRecord } from "@/lib/storage/storageService";
import {
  insertDictatedText,
  studentOSVoiceDictation,
  type DictationState,
} from "@/lib/student-os-voice-dictation";
import { naturalVoiceEngine } from "@/lib/student-os-natural-voice";

type SujoMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode: "text" | "voice";
  visualMode?: VisualOutputMode;
  createdAt: string;
  attachmentName?: string;
};

type SujoConversation = StoredRecord & {
  title: string;
  pinned?: boolean;
  messages: SujoMessage[];
};

type VisualOutputMode = "auto" | "text" | "diagram" | "mindmap" | "graph" | "summary";

type RecognitionAlternative = { transcript: string };
type RecognitionResult = { isFinal: boolean; 0: RecognitionAlternative };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
type BrowserSpeechRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

const VISUAL_MODES: { id: VisualOutputMode; label: string; hint: string }[] = [
  { id: "auto", label: "Smart", hint: "Concise text with mind map, flow diagram, or cheat sheet when useful" },
  { id: "text", label: "Text", hint: "Direct answers; detailed explanations when useful" },
  { id: "diagram", label: "Diagram", hint: "Structured flow/concept diagram in blocks" },
  { id: "mindmap", label: "Mind map", hint: "Interactive concept hierarchy" },
  { id: "summary", label: "Cheat sheet", hint: "Key terms, formulas & quick recall points" },
];

const LANGUAGES = [
  { value: "en-US", label: "English" },
  { value: "bn-BD", label: "বাংলা (Bengali)" },
  { value: "hi-IN", label: "हिन्दी (Hindi)" },
];

function getSpeechRecognitionCtor(): (new () => BrowserSpeechRecognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

const AGE_QUERY_RE = /\b(how\s+old|your\s+age|ur\s+age|you\s+age|what'?s\s+your\s+age|whts?\s+ur\s+age|age\??)\b/i;
const AGE_BIT_FIRST = "Huh—ayo, I forgot. Lemme ask my mom.";
const AGE_BIT_SECOND = "Okay, update: it's 17. Mom says I'm not allowed to lose track of my own lore again.";

function hasAgeBitInMessages(messages: SujoMessage[]): boolean {
  return messages.some(
    (m) => m.role === "assistant" && m.content.includes("Lemme ask my mom"),
  );
}

function detectRequestedVisualMode(text: string): VisualOutputMode {
  const q = text.toLowerCase();
  if (/\b(mind\s*-?\s*map|concept\s+map)\b/.test(q)) return "mindmap";
  if (/\b(graph|plot|chart|curve|value\s+table|x\s+vs\s+y|y\s*=)\b/.test(q)) return "graph";
  if (/\b(diagram|flow\s*-?\s*chart|step\s+flow|process\s+flow)\b/.test(q)) return "diagram";
  if (/\b(cheat\s*-?\s*sheet|quick\s+summary|formula\s+sheet)\b/.test(q)) return "summary";
  return "text";
}

function buildVisualInstruction(mode: VisualOutputMode): string {
  if (mode === "diagram") {
    return "\n\nFormat your answer as a structured flow diagram using `# Main Title` followed by `## Step Title` sections (3 to 7 steps), each with a concise 1-line explanation bullet `- ...`. Avoid ASCII art boxes.";
  }
  if (mode === "mindmap") {
    return "\n\nPresent a structured hierarchical mind map using `# Main Topic`, then `## Branch` headings (3 to 7 branches), each with indented `- sub-point` bullets, followed by a concise takeaway.";
  }
  if (mode === "graph") {
    return "\n\nExplain the mathematical/scientific relationship clearly with a 2-column numeric Markdown table (`| x | y |`) derived from the actual equation/data ONLY. If the topic has no real numeric data or equation, say clearly that no graph applies and do NOT invent fake numbers.";
  }
  if (mode === "summary") {
    return "\n\nProvide a crisp `## Cheat Sheet`: **Core Idea**, **Key Terms**, **Formulas / Rules**, and **Quick Recall Checklist**.";
  }
  return "";
}

function buildContextPrompt(messages: SujoMessage[], nextText: string, visualMode: VisualOutputMode): string {
  const recent = messages.slice(-6).map((m) => `${m.role === "user" ? "Student" : "Sujo"}: ${m.content.slice(0, 600)}`).join("\n");
  const contextBlock = recent ? `Recent conversation context:\n${recent}\n\n` : "";
  return `${contextBlock}Student's new message:\n${nextText}${buildVisualInstruction(visualMode)}`;
}

function makeTitle(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "New conversation";
  return clean.length > 42 ? `${clean.slice(0, 42)}…` : clean;
}

export default function SujoAssistant({
  isOpen,
  onClose,
  initialPrompt = "",
  onConsumeInitialPrompt,
  onSaveToLibrary,
  onStatus,
}: {
  isOpen: boolean;
  onClose: () => void;
  initialPrompt?: string;
  onConsumeInitialPrompt?: () => void;
  onSaveToLibrary?: (title: string, content: string, kind: string) => void;
  onStatus?: (message: string) => void;
}) {
  const [mode, setMode] = useState<"text" | "voice">("text");
  const [conversations, setConversations] = useState<SujoConversation[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [loaded, setLoaded] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [composer, setComposer] = useState("");
  const [visualMode] = useState<VisualOutputMode>("text");
  void visualMode;
  const [attachment, setAttachment] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [showJumpDown, setShowJumpDown] = useState(false);
  const messagesScrollRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const ageBitTimerRef = useRef<number | null>(null);
  const ageBitShownRef = useRef<boolean>(false);

  // Auto-grow composer textarea smoothly between 1 and 4 lines.
  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 108)}px`;
  }, [composer]);

  // Clean up any pending two-step age gag timer on unmount.
  useEffect(() => {
    return () => {
      if (ageBitTimerRef.current !== null) {
        window.clearTimeout(ageBitTimerRef.current);
        ageBitTimerRef.current = null;
      }
    };
  }, []);

  // Voice conversation state (separate mode)
  const [voiceInputEnabled, setVoiceInputEnabled] = useState(true);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [voiceLang, setVoiceLang] = useState("en-US");
  const [speechRate, setSpeechRate] = useState(0.96);
  const [listening, setListening] = useState(false);
  const [dictationState, setDictationState] = useState<DictationState>("idle");
  const [speaking, setSpeaking] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [voiceNotice, setVoiceNotice] = useState("");

  const abortRef = useRef<AbortController | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const finalTranscriptRef = useRef("");
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const speechRecognitionSupported = typeof window !== "undefined"
    && (Boolean(navigator.mediaDevices?.getUserMedia) || Boolean(getSpeechRecognitionCtor()));
  const ttsSupported = typeof window !== "undefined";

  useEffect(() => {
    let active = true;
    void listRecords<SujoConversation>("aiStudyMaterials")
      .then((records) => {
        if (!active) return;
        const convos = records
          .filter((r) => r.kind === "sujo-conversation" && Array.isArray(r.messages))
          .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
        setConversations(convos);
        if (convos.length) setActiveId(convos[0].id);
        setLoaded(true);
      })
      .catch(() => {
        if (active) setLoaded(true);
      });
    return () => { active = false; };
  }, []);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) || null,
    [conversations, activeId],
  );

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...conversations]
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || (b.updatedAt || "").localeCompare(a.updatedAt || ""))
      .filter((c) => !q || c.title.toLowerCase().includes(q) || c.messages.some((m) => m.content.toLowerCase().includes(q)));
  }, [conversations, searchQuery]);

  const persistConversation = useCallback(async (convo: SujoConversation) => {
    const saved = await putRecord<SujoConversation>("aiStudyMaterials", {
      ...convo,
      kind: "sujo-conversation",
      updatedAt: new Date().toISOString(),
    });
    setConversations((current) => {
      const exists = current.some((c) => c.id === saved.id);
      return exists ? current.map((c) => (c.id === saved.id ? saved : c)) : [saved, ...current];
    });
    return saved;
  }, []);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [activeConversation?.messages.length, busy]);

  const stopSpeech = useCallback(() => {
    naturalVoiceEngine.stop();
    setSpeaking(false);
  }, []);

  const speakText = useCallback((text: string) => {
    if (!ttsEnabled) return;
    setSpeaking(true);
    const preferredLang = voiceLang.startsWith("bn") ? "bn" : voiceLang.startsWith("hi") ? "hi" : "auto";
    void naturalVoiceEngine.speak(
      text,
      { language: preferredLang, rate: speechRate },
      (msg) => setVoiceNotice(msg),
    ).finally(() => {
      if (naturalVoiceEngine.getState() === "idle" || naturalVoiceEngine.getState() === "error") {
        setSpeaking(false);
      }
    });
  }, [ttsEnabled, voiceLang, speechRate]);

  useEffect(() => naturalVoiceEngine.subscribe((st) => {
    setSpeaking(st === "speaking" || st === "loading");
  }), []);

  const sendMessage = useCallback(async (
    rawText: string,
    viaMode: "text" | "voice",
    attachedFile?: File | null,
  ) => {
    const text = rawText.trim();
    if (!text && !attachedFile) return;
    setError("");
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setError(OFFLINE_AI_MESSAGE);
      return;
    }
    if (attachedFile) {
      const allowed = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/gif"];
      if (!allowed.includes(attachedFile.type)) {
        setError("Choose a PDF or supported image (JPG, PNG, WebP or GIF).");
        return;
      }
      if (attachedFile.size > 15 * 1024 * 1024) {
        setError("Choose a file smaller than 15 MB.");
        return;
      }
    }

    const now = new Date().toISOString();
    const detectedMode = viaMode === "text" ? detectRequestedVisualMode(text) : "text";
    const userMsg: SujoMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: text || `Attached: ${attachedFile?.name}`,
      mode: viaMode,
      visualMode: detectedMode,
      createdAt: now,
      ...(attachedFile ? { attachmentName: attachedFile.name } : {}),
    };

    let target: SujoConversation = activeConversation
      ? { ...activeConversation, messages: [...activeConversation.messages, userMsg] }
      : {
          id: crypto.randomUUID(),
          kind: "sujo-conversation",
          title: makeTitle(text || attachedFile?.name || "New conversation"),
          pinned: false,
          messages: [userMsg],
          createdAt: now,
          updatedAt: now,
        };

    setActiveId(target.id);
    if (viaMode === "text") {
      setComposer("");
      setAttachment(null);
      if (fileRef.current) fileRef.current.value = "";
    }

    // Two-step interactive age bit (runs before calling LLM API; resets per session).
    const alreadyShown = ageBitShownRef.current || hasAgeBitInMessages(activeConversation?.messages || []);
    if (!attachedFile && !alreadyShown && AGE_QUERY_RE.test(text)) {
      ageBitShownRef.current = true;
      if (ageBitTimerRef.current !== null) {
        window.clearTimeout(ageBitTimerRef.current);
        ageBitTimerRef.current = null;
      }
      const firstMsg: SujoMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: AGE_BIT_FIRST,
        mode: viaMode,
        visualMode: "text",
        createdAt: new Date().toISOString(),
      };
      target = { ...target, messages: [...target.messages, firstMsg] };
      setBusy(true);
      await persistConversation(target);
      if (viaMode === "voice") speakText(AGE_BIT_FIRST);

      const snapshotTarget = target;
      ageBitTimerRef.current = window.setTimeout(() => {
        ageBitTimerRef.current = null;
        const secondMsg: SujoMessage = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: AGE_BIT_SECOND,
          mode: viaMode,
          visualMode: "text",
          createdAt: new Date().toISOString(),
        };
        const updated: SujoConversation = {
          ...snapshotTarget,
          messages: [...snapshotTarget.messages, secondMsg],
        };
        void persistConversation(updated).finally(() => {
          setBusy(false);
          if (viaMode === "voice") speakText(AGE_BIT_SECOND);
        });
      }, 1200);
      return;
    }

    setBusy(true);
    try {
      await persistConversation(target);
      const controller = new AbortController();
      abortRef.current = controller;
      const form = new FormData();
      form.set("feature", "tutor");
      form.set("persona", "sujo");
      form.set("prompt", buildContextPrompt(activeConversation?.messages || [], text || "Please explain this attachment.", detectedMode));
      if (attachedFile) form.set("file", attachedFile);

      const response = await fetch(apiUrl("/api/ai"), { method: "POST", body: form, signal: controller.signal });
      const result = await readAPIResponse<{ answer: string }>(response);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const assistantMsg: SujoMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: result.data.answer,
        mode: viaMode,
        visualMode: detectedMode,
        createdAt: new Date().toISOString(),
      };
      target = { ...target, messages: [...target.messages, assistantMsg] };
      await persistConversation(target);
      if (viaMode === "voice") speakText(result.data.answer);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setError("Generation stopped.");
      } else {
        setError(aiNetworkErrorMessage(err, typeof navigator === "undefined" ? true : navigator.onLine));
      }
    } finally {
      abortRef.current = null;
      setBusy(false);
    }
  }, [activeConversation, persistConversation, speakText]);

  useEffect(() => {
    if (!isOpen || !loaded || !initialPrompt.trim()) return;
    const prompt = initialPrompt.trim();
    onConsumeInitialPrompt?.();
    const timer = window.setTimeout(() => {
      void sendMessage(prompt, "text");
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isOpen, loaded, initialPrompt, onConsumeInitialPrompt, sendMessage]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  function startNewChat() {
    abortRef.current?.abort();
    stopSpeech();
    if (ageBitTimerRef.current !== null) {
      window.clearTimeout(ageBitTimerRef.current);
      ageBitTimerRef.current = null;
    }
    ageBitShownRef.current = false;
    setBusy(false);
    setActiveId("");
    setError("");
    setComposer("");
    setAttachment(null);
    setSidebarOpen(false);
  }

  async function togglePin(convo: SujoConversation) {
    await persistConversation({ ...convo, pinned: !convo.pinned });
  }

  async function submitRename(convo: SujoConversation) {
    const clean = renameValue.trim();
    setRenamingId(null);
    if (!clean) return;
    await persistConversation({ ...convo, title: clean });
  }

  async function removeConversation(convo: SujoConversation) {
    if (!window.confirm(`Delete "${convo.title}" from this device?`)) return;
    await deleteRecord("aiStudyMaterials", convo.id);
    setConversations((current) => current.filter((c) => c.id !== convo.id));
    if (activeId === convo.id) {
      if (ageBitTimerRef.current !== null) {
        window.clearTimeout(ageBitTimerRef.current);
        ageBitTimerRef.current = null;
      }
      ageBitShownRef.current = false;
      setBusy(false);
      setActiveId("");
    }
    onStatus?.("Conversation removed from this device.");
  }

  async function clearAllHistory() {
    if (!conversations.length) return;
    if (!window.confirm("Delete ALL Sujo conversations saved on this device? This cannot be undone.")) return;
    await Promise.all(conversations.map((c) => deleteRecord("aiStudyMaterials", c.id)));
    if (ageBitTimerRef.current !== null) {
      window.clearTimeout(ageBitTimerRef.current);
      ageBitTimerRef.current = null;
    }
    ageBitShownRef.current = false;
    setBusy(false);
    setConversations([]);
    setActiveId("");
    onStatus?.("All Sujo chat history cleared from this device.");
  }

  async function startVoiceListening(intoComposer = false) {
    setVoiceNotice("");
    setError("");
    if (dictationState === "recording") {
      studentOSVoiceDictation.stop();
      return;
    }
    if (dictationState === "transcribing") return;

    stopSpeech();
    const baseText = composer;
    await studentOSVoiceDictation.start({
      language: "auto",
      mode: "smart",
      callbacks: {
        onStateChange: (next) => {
          setDictationState(next);
          setListening(next === "recording");
        },
        onStatus: (msg) => setVoiceNotice(msg),
        onInterim: (interim) => {
          if (intoComposer) setComposer(insertDictatedText(baseText, interim));
        },
        onFinal: (finalText) => {
          setVoiceNotice("");
          if (intoComposer) {
            setComposer(insertDictatedText(baseText, finalText));
          } else {
            void sendMessage(finalText, "voice");
          }
        },
        onError: (msg) => {
          setVoiceNotice(msg);
          setError(msg);
        },
      },
    });
  }

  function stopVoiceListening() {
    if (studentOSVoiceDictation.isRecording()) {
      studentOSVoiceDictation.stop();
    } else {
      recognitionRef.current?.stop();
    }
    setListening(false);
  }

  const [liveOpen, setLiveOpen] = useState(false);

  const handleSaveLiveTranscript = useCallback(async (turns: SujoLiveTurn[]) => {
    if (!turns.length) return;
    const summaryText = turns
      .map((t) => `**${t.role === "user" ? "You" : "Sujo"}:** ${t.text}`)
      .join("\n\n");
    const now = new Date().toISOString();
    const userMsg: SujoMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: "Sujo Live voice session transcript",
      mode: "voice",
      createdAt: now,
    };
    const assistantMsg: SujoMessage = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: `### Sujo Live Session (${turns.length} turns)\n\n${summaryText}`,
      mode: "voice",
      createdAt: now,
    };
    const target: SujoConversation = activeConversation
      ? { ...activeConversation, messages: [...activeConversation.messages, userMsg, assistantMsg] }
      : {
          id: crypto.randomUUID(),
          kind: "sujo-conversation",
          title: `Sujo Live · ${new Date().toLocaleDateString()}`,
          pinned: false,
          messages: [userMsg, assistantMsg],
          createdAt: now,
          updatedAt: now,
        };
    setActiveId(target.id);
    await persistConversation(target);
    setMode("text");
    onStatus?.("Saved Sujo Live transcript to your chat.");
  }, [activeConversation, persistConversation, onStatus]);

  function handleFormSubmit(event: FormEvent) {
    event.preventDefault();
    void sendMessage(composer, "text", attachment);
  }

  if (!isOpen) return null;

  return (
    <div className="sujo-drawer-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sujo-drawer" role="dialog" aria-modal="true" aria-label="Sujo AI Assistant">
      <div className="sujo-drawer-header">
        <div className="sujo-drawer-brand">
          <span className="sujo-drawer-dot" aria-hidden="true" />
          <div>
            <b>Sujo</b>
            <small>Floating AI Assistant · saved locally</small>
          </div>
        </div>
        <div className="sujo-mode-switch" role="tablist" aria-label="Sujo conversation mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "text"}
            className={mode === "text" ? "active" : ""}
            onClick={() => { stopVoiceListening(); setMode("text"); }}
          >
            Text
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "voice"}
            className={mode === "voice" ? "active" : ""}
            onClick={() => {
              stopVoiceListening();
              stopSpeech();
              setLiveOpen(true);
            }}
          >
            Sujo Live
          </button>
        </div>
        <button type="button" className="icon-btn" onClick={() => { stopVoiceListening(); stopSpeech(); onClose(); }} aria-label="Close Sujo">×</button>
      </div>

      <div className="sujo-workspace">
        <aside className={`surface sujo-history${sidebarOpen ? " is-open" : ""}`}>
          <div className="sujo-history-top">
            <button type="button" className="primary-btn sujo-new-btn" onClick={startNewChat}>+ New chat</button>
            <button type="button" className="subtle-button sujo-history-close" onClick={() => setSidebarOpen(false)}>Close</button>
          </div>
          <input
            className="sujo-search"
            placeholder="Search chats…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search conversations"
          />
          <div className="sujo-history-list">
            {filteredConversations.length ? filteredConversations.map((convo) => (
              <div key={convo.id} className={`sujo-history-item${convo.id === activeId ? " active" : ""}`}>
                {renamingId === convo.id ? (
                  <form onSubmit={(e) => { e.preventDefault(); void submitRename(convo); }} className="sujo-rename-form">
                    <input value={renameValue} onChange={(e) => setRenameValue(e.target.value)} autoFocus />
                    <button type="submit" className="subtle-button">Save</button>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      className="sujo-history-select"
                      onClick={() => {
                        if (ageBitTimerRef.current !== null) {
                          window.clearTimeout(ageBitTimerRef.current);
                          ageBitTimerRef.current = null;
                          setBusy(false);
                        }
                        ageBitShownRef.current = hasAgeBitInMessages(convo.messages);
                        setActiveId(convo.id);
                        setSidebarOpen(false);
                      }}
                    >
                      <b>{convo.pinned ? "📌 " : ""}{convo.title}</b>
                      <small>{convo.messages.length} msgs</small>
                    </button>
                    <div className="sujo-history-actions">
                      <button type="button" aria-label={convo.pinned ? "Unpin" : "Pin"} title="Pin" onClick={() => void togglePin(convo)}>•</button>
                      <button type="button" aria-label="Rename" title="Rename" onClick={() => { setRenamingId(convo.id); setRenameValue(convo.title); }}>✎</button>
                      <button type="button" aria-label="Delete" title="Delete" onClick={() => void removeConversation(convo)}>×</button>
                    </div>
                  </>
                )}
              </div>
            )) : (
              <div className="sujo-history-empty">No saved chats yet. Your history stays on this device.</div>
            )}
          </div>
          {conversations.length > 0 && (
            <button type="button" className="text-button sujo-clear-all" onClick={() => void clearAllHistory()}>
              Clear local history
            </button>
          )}
        </aside>

        <section className="surface sujo-main">
          <div className="sujo-main-top">
            <button type="button" className="subtle-button sujo-history-toggle" onClick={() => setSidebarOpen(true)}>
              Chats ({conversations.length})
            </button>
            <div className="sujo-thread-meta">
              <b>{activeConversation?.title || "New chat"}</b>
              <small>Saved locally on this device</small>
            </div>
            <button
              type="button"
              className="subtle-button sujo-quick-new-btn"
              onClick={startNewChat}
              aria-label="Start new chat"
              title="New chat"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          </div>

          {mode === "voice" ? (
            <div className="sujo-voice-stage">
              <div className={`sujo-voice-orb${listening ? " is-listening" : ""}${speaking ? " is-speaking" : ""}${busy ? " is-thinking" : ""}`}>
                <span className="sujo-orb-ring sujo-orb-ring-1" aria-hidden="true" />
                <span className="sujo-orb-ring sujo-orb-ring-2" aria-hidden="true" />
                <div className="sujo-orb-core">
                  <div className="sujo-orb-wave" aria-hidden="true">
                    <i /><i /><i /><i /><i />
                  </div>
                  <span className="sujo-orb-label">{listening ? "Listening…" : speaking ? "Speaking…" : busy ? "Thinking…" : "Ready"}</span>
                </div>
              </div>
              <p className="sujo-voice-sub">
                {speechRecognitionSupported
                  ? "Tap the mic button to speak naturally. Your transcript is saved right in this chat."
                  : "Speech recognition isn’t supported in this browser/WebView. You can still listen to replies or switch to Text mode."}
              </p>
              {liveTranscript && (
                <div className="sujo-voice-transcript">
                  <small>Transcript</small>
                  <p>{liveTranscript}</p>
                </div>
              )}
              {voiceNotice && <div className="inline-error">{voiceNotice}</div>}
              <div className="sujo-voice-controls">
                <button
                  type="button"
                  className={`primary-btn${listening ? " is-recording" : ""}`}
                  onClick={() => { if (listening) stopVoiceListening(); else void startVoiceListening(); }}
                  disabled={busy || dictationState === "transcribing"}
                >
                  {listening ? "Stop listening" : "Start speaking"}
                </button>
                {speaking && (
                  <button type="button" className="subtle-button" onClick={stopSpeech}>Stop voice reply</button>
                )}
                {activeConversation?.messages.some((m) => m.role === "assistant") && !speaking && ttsSupported && (
                  <button
                    type="button"
                    className="subtle-button"
                    onClick={() => {
                      const last = [...(activeConversation?.messages || [])].reverse().find((m) => m.role === "assistant");
                      if (last) speakText(last.content);
                    }}
                  >
                    Replay last reply
                  </button>
                )}
              </div>
              <div className="sujo-voice-settings">
                <label>
                  <input type="checkbox" checked={voiceInputEnabled} onChange={(e) => setVoiceInputEnabled(e.target.checked)} />
                  Voice input
                </label>
                <label>
                  <input type="checkbox" checked={ttsEnabled} onChange={(e) => { setTtsEnabled(e.target.checked); if (!e.target.checked) stopSpeech(); }} />
                  Spoken replies (TTS)
                </label>
                <label className="sujo-inline-select">
                  Language
                  <select value={voiceLang} onChange={(e) => setVoiceLang(e.target.value)}>
                    {LANGUAGES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                  </select>
                </label>
                <label className="sujo-inline-select">
                  Speed ({speechRate.toFixed(2)}×)
                  <input type="range" min="0.7" max="1.35" step="0.05" value={speechRate} onChange={(e) => setSpeechRate(Number(e.target.value))} />
                </label>
              </div>
            </div>
          ) : (
            <div
              ref={messagesScrollRef}
              className="sujo-messages"
              onScroll={(e) => {
                const el = e.currentTarget;
                const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
                setShowJumpDown(distFromBottom > 160);
              }}
            >
              {activeConversation?.messages.length ? activeConversation.messages.map((msg) => (
                <article key={msg.id} className={`sujo-msg sujo-msg-${msg.role}`}>
                  {msg.role === "assistant" && (
                    <div className="sujo-msg-meta">
                      <span className="sujo-avatar-dot" aria-hidden="true" />
                      <b>Sujo</b>
                      {msg.mode === "voice" && <span>Voice</span>}
                    </div>
                  )}
                  {msg.attachmentName && <div className="sujo-msg-attachment">📎 {msg.attachmentName}</div>}
                  <div className="sujo-msg-body">
                    {msg.role === "assistant" ? (
                      <>
                        <VisualStudyOutput content={msg.content} visualMode={msg.visualMode} disableImageRef />
                        <AIAnswer content={msg.content} />
                      </>
                    ) : <p>{msg.content}</p>}
                  </div>
                  {msg.role === "assistant" && (
                    <div className="sujo-msg-actions">
                      <button
                        type="button"
                        aria-label="Copy reply"
                        title="Copy"
                        onClick={() => { void navigator.clipboard?.writeText(msg.content); onStatus?.("Copied Sujo's reply."); }}
                      >
                        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <rect x="9" y="9" width="13" height="13" rx="2" />
                          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                        </svg>
                        <span>Copy</span>
                      </button>
                      {ttsSupported && (
                        <button
                          type="button"
                          aria-label={speaking ? "Stop audio" : "Listen"}
                          title={speaking ? "Stop audio" : "Listen"}
                          onClick={() => speaking ? stopSpeech() : speakText(msg.content)}
                        >
                          {speaking ? (
                            <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" /></svg>
                          ) : (
                            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                              <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                            </svg>
                          )}
                          <span>{speaking ? "Stop" : "Listen"}</span>
                        </button>
                      )}
                      {onSaveToLibrary && (
                        <button
                          type="button"
                          aria-label="Save to library"
                          title="Save to library"
                          onClick={() => onSaveToLibrary(activeConversation.title, msg.content, "sujo-note")}
                        >
                          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                          </svg>
                          <span>Save</span>
                        </button>
                      )}
                    </div>
                  )}
                </article>
              )) : (
                <div className="sujo-empty sujo-empty-v2">
                  <span className="sujo-empty-dot" aria-hidden="true" />
                  <h3>Hey — what are we tackling?</h3>
                  <p>Ask normally, or say &ldquo;mind map of…&rdquo; / &ldquo;graph y = …&rdquo;</p>
                  <div className="sujo-starter-grid">
                    <button type="button" onClick={() => void sendMessage("Explain Newton's three laws simply with everyday examples.", "text")}>
                      <b>Explain a concept</b>
                      <small>Simple step-by-step breakdown</small>
                    </button>
                    <button type="button" onClick={() => void sendMessage("Make me a mind map of photosynthesis.", "text")}>
                      <b>Make a mind map</b>
                      <small>Visual branches you can download</small>
                    </button>
                    <button type="button" onClick={() => void sendMessage("Quiz me with 5 quick practice questions on algebra basics.", "text")}>
                      <b>Quiz me in 5 Qs</b>
                      <small>Fast active-recall warm-up</small>
                    </button>
                  </div>
                </div>
              )}
              {busy && (
                <div className="sujo-thinking sujo-typing-dots" role="status" aria-label="Sujo is typing">
                  <span className="sujo-avatar-dot" aria-hidden="true" />
                  <i /><i /><i />
                </div>
              )}
              <div ref={scrollEndRef} />
            </div>
          )}

          {mode === "text" && showJumpDown && (
            <button
              type="button"
              className="sujo-jump-latest"
              aria-label="Jump to latest message"
              title="Jump to latest"
              onClick={() => scrollEndRef.current?.scrollIntoView({ behavior: "smooth" })}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 5v14M6 13l6 6 6-6" />
              </svg>
            </button>
          )}

          {error && <div className="inline-error sujo-error">{error}</div>}

          {mode === "text" && (
            <form className="sujo-composer" onSubmit={handleFormSubmit}>
              {attachment && (
                <div className="sujo-attached-chip">
                  <span>📎 {attachment.name}</span>
                  <button type="button" onClick={() => { setAttachment(null); if (fileRef.current) fileRef.current.value = ""; }}>×</button>
                </div>
              )}
              <div className="sujo-composer-row">
                <input ref={fileRef} type="file" className="file-input" accept="application/pdf,image/jpeg,image/png,image/webp,image/gif" onChange={(e) => setAttachment(e.target.files?.[0] || null)} />
                <button type="button" className="subtle-button" onClick={() => fileRef.current?.click()} aria-label="Attach file" title="Attach PDF or image">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="m8 12.5 6.7-6.7a3 3 0 0 1 4.2 4.2l-8.5 8.5a5 5 0 0 1-7.1-7.1l8.5-8.5" />
                  </svg>
                </button>
                <button
                  type="button"
                  className={`subtle-button sujo-mic-btn${listening ? " is-recording" : ""}`}
                  onClick={() => { if (listening) stopVoiceListening(); else void startVoiceListening(true); }}
                  aria-label={listening ? "Stop voice input" : "Speak message"}
                  title={listening ? "Stop listening" : "Voice to text"}
                >
                  {listening
                    ? <span aria-hidden="true">■</span>
                    : <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      <rect x="9" y="3" width="6" height="12" rx="3" />
                      <path d="M5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8" />
                    </svg>}
                </button>
                <textarea
                  ref={composerRef}
                  rows={1}
                  value={composer}
                  onChange={(e) => setComposer(e.target.value)}
                  placeholder="Ask Sujo anything…"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void sendMessage(composer, "text", attachment);
                    }
                  }}
                />
                {busy ? (
                  <button type="button" className="danger-button" onClick={() => abortRef.current?.abort()}>Stop</button>
                ) : (
                  <button type="submit" className="primary-btn" disabled={!composer.trim() && !attachment}>Send</button>
                )}
              </div>
            </form>
          )}
        </section>
      </div>
      </div>
      <SujoLiveModal
        isOpen={liveOpen}
        onClose={() => {
          setLiveOpen(false);
          setMode("text");
        }}
        onSaveTranscript={(turns) => void handleSaveLiveTranscript(turns)}
      />
    </div>
  );
}
