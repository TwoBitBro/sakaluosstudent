"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { makeSafeId } from "@/lib/safe-id";

type ChatMessage = {
  id: string;
  sender: string;
  text: string;
  sentAt: string;
  fromMe: boolean;
  via: "local" | "p2p";
};

function encodeSignal(sdp: RTCSessionDescriptionInit): string {
  return btoa(unescape(encodeURIComponent(JSON.stringify(sdp))));
}

function decodeSignal(raw: string): RTCSessionDescriptionInit | null {
  try {
    const json = decodeURIComponent(escape(atob(raw.trim())));
    const parsed = JSON.parse(json) as RTCSessionDescriptionInit;
    if (!parsed || !parsed.type || !parsed.sdp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function waitForIceComplete(pc: RTCPeerConnection, timeoutMs = 4000): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      pc.removeEventListener("icegatheringstatechange", onState);
      resolve();
    }, timeoutMs);
    function onState() {
      if (pc.iceGatheringState === "complete") {
        window.clearTimeout(timer);
        pc.removeEventListener("icegatheringstatechange", onState);
        resolve();
      }
    }
    pc.addEventListener("icegatheringstatechange", onState);
  });
}

export default function P2PStudyChat({
  roomCode,
  myName,
  onStatus,
}: {
  roomCode: string;
  myName: string;
  onStatus?: (message: string) => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [p2pState, setP2pState] = useState<"idle" | "waiting" | "connected" | "error">("idle");
  const [offerCode, setOfferCode] = useState("");
  const [answerCode, setAnswerCode] = useState("");
  const [remoteInput, setRemoteInput] = useState("");
  const [signalError, setSignalError] = useState("");
  const [showSetup, setShowSetup] = useState(false);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const bcRef = useRef<BroadcastChannel | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const appendMessage = useCallback((msg: ChatMessage) => {
    setMessages((curr) => (curr.some((m) => m.id === msg.id) ? curr : [...curr, msg]));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  // Instant same-device / multi-tab chat via BroadcastChannel (0 server cost).
  useEffect(() => {
    if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(`student-os-p2p-${roomCode}`);
    bcRef.current = channel;
    channel.onmessage = (event) => {
      const data = event.data as Partial<ChatMessage>;
      if (!data?.id || !data?.text || !data?.sender) return;
      appendMessage({
        id: data.id,
        sender: data.sender,
        text: data.text,
        sentAt: data.sentAt || new Date().toISOString(),
        fromMe: false,
        via: "local",
      });
    };
    return () => {
      channel.close();
      bcRef.current = null;
    };
  }, [roomCode, appendMessage]);

  useEffect(() => () => {
    dcRef.current?.close();
    pcRef.current?.close();
  }, []);

  function attachChannel(channel: RTCDataChannel) {
    dcRef.current = channel;
    channel.onopen = () => {
      setP2pState("connected");
      setShowSetup(false);
      onStatus?.("Direct P2P chat connected (zero server usage).");
    };
    channel.onclose = () => setP2pState("idle");
    channel.onerror = () => setP2pState("error");
    channel.onmessage = (event) => {
      try {
        const data = JSON.parse(String(event.data)) as Partial<ChatMessage>;
        if (!data?.id || !data?.text || !data?.sender) return;
        appendMessage({
          id: data.id,
          sender: data.sender,
          text: data.text,
          sentAt: data.sentAt || new Date().toISOString(),
          fromMe: false,
          via: "p2p",
        });
      } catch {
        // Ignore malformed payloads.
      }
    };
  }

  function createPeer(): RTCPeerConnection {
    dcRef.current?.close();
    pcRef.current?.close();
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
    });
    pcRef.current = pc;
    return pc;
  }

  async function startOffer() {
    setSignalError("");
    setAnswerCode("");
    try {
      const pc = createPeer();
      const channel = pc.createDataChannel("student-os-chat");
      attachChannel(channel);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      setP2pState("waiting");
      await waitForIceComplete(pc);
      if (pc.localDescription) {
        setOfferCode(encodeSignal(pc.localDescription));
        onStatus?.("Offer code ready. Send it to your friend to connect directly.");
      }
    } catch {
      setP2pState("error");
      setSignalError("Could not start WebRTC connection on this browser.");
    }
  }

  async function acceptOfferAndMakeAnswer() {
    setSignalError("");
    const offer = decodeSignal(remoteInput);
    if (!offer || offer.type !== "offer") {
      setSignalError("Paste a valid Host Offer code first.");
      return;
    }
    try {
      const pc = createPeer();
      pc.ondatachannel = (event) => attachChannel(event.channel);
      await pc.setRemoteDescription(offer);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      setP2pState("waiting");
      await waitForIceComplete(pc);
      if (pc.localDescription) {
        setAnswerCode(encodeSignal(pc.localDescription));
        setRemoteInput("");
        onStatus?.("Answer code ready! Send it back to the host to complete P2P link.");
      }
    } catch {
      setP2pState("error");
      setSignalError("Could not accept that offer code. Ask your friend for a fresh one.");
    }
  }

  async function finishWithAnswer() {
    setSignalError("");
    const answer = decodeSignal(remoteInput);
    if (!answer || answer.type !== "answer") {
      setSignalError("Paste your friend's Answer code.");
      return;
    }
    try {
      if (!pcRef.current) throw new Error("Create an offer first.");
      await pcRef.current.setRemoteDescription(answer);
      setRemoteInput("");
    } catch {
      setSignalError("Could not complete handshake. Try generating a new offer.");
    }
  }

  function handleSend(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    const payload: ChatMessage = {
      id: makeSafeId("msg"),
      sender: myName || "Student",
      text,
      sentAt: new Date().toISOString(),
      fromMe: true,
      via: dcRef.current?.readyState === "open" ? "p2p" : "local",
    };
    appendMessage(payload);
    setDraft("");

    if (dcRef.current?.readyState === "open") {
      dcRef.current.send(JSON.stringify(payload));
    }
    bcRef.current?.postMessage(payload);
  }

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      onStatus?.(`${label} copied.`);
    } catch {
      onStatus?.("Copy failed — select and copy manually.");
    }
  }

  return (
    <div className="p2p-chat-panel">
      <div className="p2p-chat-head">
        <div>
          <b>Zero-Server Study Chat</b>
          <small>
            {p2pState === "connected"
              ? "Direct WebRTC P2P connected · 0 bytes on server"
              : "Direct device-to-device (WebRTC) + instant same-device tabs"}
          </small>
        </div>
        <button type="button" className="subtle-button" onClick={() => setShowSetup((v) => !v)}>
          {p2pState === "connected" ? "Connected ●" : showSetup ? "Hide P2P setup" : "Connect friend"}
        </button>
      </div>

      {showSetup && (
        <div className="p2p-setup-box">
          <div className="p2p-setup-actions">
            <button type="button" className="primary-btn" onClick={() => void startOffer()}>
              1. Host: Create Offer code
            </button>
            <button type="button" className="subtle-button" onClick={() => void acceptOfferAndMakeAnswer()}>
              2. Friend: Paste Offer → Make Answer
            </button>
            <button type="button" className="subtle-button" onClick={() => void finishWithAnswer()}>
              3. Host: Paste Answer to link
            </button>
          </div>
          {offerCode && (
            <div className="p2p-code-row">
              <small>Send this Offer code to your friend:</small>
              <button type="button" className="subtle-button" onClick={() => void copy(offerCode, "Offer code")}>Copy Offer</button>
            </div>
          )}
          {answerCode && (
            <div className="p2p-code-row">
              <small>Send this Answer code back to Host:</small>
              <button type="button" className="subtle-button" onClick={() => void copy(answerCode, "Answer code")}>Copy Answer</button>
            </div>
          )}
          <textarea
            rows={2}
            value={remoteInput}
            onChange={(e) => setRemoteInput(e.target.value)}
            placeholder="Paste your friend's Offer or Answer code here…"
          />
          {signalError && <div className="inline-error">{signalError}</div>}
        </div>
      )}

      <div className="p2p-messages" aria-live="polite">
        {messages.length ? messages.map((m) => (
          <div key={m.id} className={`p2p-msg${m.fromMe ? " is-me" : ""}`}>
            <small>{m.fromMe ? "You" : m.sender} · {new Date(m.sentAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</small>
            <p>{m.text}</p>
          </div>
        )) : (
          <div className="p2p-empty">No messages yet. Click <b>Connect friend</b> to chat peer-to-peer with zero server cost.</div>
        )}
        <div ref={endRef} />
      </div>

      <form className="p2p-composer" onSubmit={handleSend}>
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Message your study partner (direct P2P)…"
        />
        <button type="submit" className="primary-btn" disabled={!draft.trim()}>Send</button>
      </form>
    </div>
  );
}
