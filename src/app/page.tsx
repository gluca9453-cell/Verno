"use client";

import { useEffect, useRef, useState } from "react";

type Mode = "Chiaro" | "Strategico" | "Creativo";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  image?: string;
  time: string;
}

interface MemoryItem {
  id: string;
  text: string;
  createdAt: string;
}

function VernoMark({ size = 36 }: { size?: number }) {
  const iconSize = Math.round(size * 0.56);
  return (
    <span
      style={{
        display: "inline-flex",
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 999,
        backgroundColor: "#faf9f6",
        border: "1px solid #e7e3d8",
        flexShrink: 0,
      }}
    >
      <svg
        viewBox="0 0 24 24"
        width={iconSize}
        height={iconSize}
        style={{
          width: iconSize,
          height: iconSize,
          display: "block",
          flexShrink: 0,
        }}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path
          d="M5.2 9.2C7.1 14.8 9.6 18.2 12 18.2s4.9-3.4 6.8-9"
          stroke="#b0893e"
          strokeWidth="2.2"
        />
        <circle cx="12" cy="7.6" r="1.65" fill="#18181b" />
      </svg>
    </span>
  );
}

function formatTime() {
  return new Date().toLocaleTimeString("it-IT", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDisplayText(text: string) {
  return text
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .trim();
}

function buildWhatsAppUrl(rawText: string) {
  const clean = formatDisplayText(rawText);
  return `https://wa.me/?text=${encodeURIComponent(clean)}`;
}

function buildSmsUrl(rawText: string) {
  const clean = formatDisplayText(rawText);
  return `sms:?&body=${encodeURIComponent(clean)}`;
}

function compressImage(file: File, maxSize = 1024, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => reject(new Error("Immagine non valida"));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Errore lettura immagine"));
    reader.readAsDataURL(file);
  });
}

const STORAGE_MEMORIES_KEY = "verno_vault_memories_v1";

export default function Home() {
  const [mode, setMode] = useState<Mode>("Strategico");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [residenzaOpen, setResidenzaOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [voiceAuto, setVoiceAuto] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_MEMORIES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as MemoryItem[];
        if (Array.isArray(parsed)) setMemories(parsed);
      }
    } catch {
      // ignora errori di storage
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MEMORIES_KEY, JSON.stringify(memories));
    } catch {
      // ignora errori di storage
    }
  }, [memories]);

  function stopSpeaking() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  }

  function speakText(id: string, rawText: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const text = formatDisplayText(rawText);
    if (!text) return;

    if (speakingId === id) {
      stopSpeaking();
      return;
    }

    stopSpeaking();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "it-IT";
    utterance.rate = 1.02;
    utterance.onend = () => setSpeakingId((curr) => (curr === id ? null : curr));
    utterance.onerror = () => setSpeakingId((curr) => (curr === id ? null : curr));
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  }

  async function toggleVoiceInput() {
    if (typeof window === "undefined" || sending || transcribing) return;
    setVoiceNotice(null);

    if (listening && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setListening(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setVoiceNotice(
        "Registrazione microfono non supportata qui. Usa il microfono della tastiera per dettare."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/mp4")
        ? "audio/mp4"
        : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        :
