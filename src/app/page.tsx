async function toggleVoiceInput() {
  if (typeof window === "undefined" || sending || transcribing) return;
  setVoiceNotice(null);

  if (listening && mediaRecorderRef.current) {
    mediaRecorderRef.current.stop();
    setListening(false);
    return;
  }

  const hasMedia =
    Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) &&
    typeof MediaRecorder !== "undefined";

  if (!hasMedia) {
    setVoiceNotice(
      "Registrazione microfono non supportata qui. Usa il microfono della tastiera per dettare."
    );
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    let mimeType = "";
    if (typeof MediaRecorder.isTypeSupported === "function") {
      if (MediaRecorder.isTypeSupported("audio/mp4")) mimeType = "audio/mp4";
      else if (MediaRecorder.isTypeSupported("audio/webm")) mimeType = "audio/webm";
    }

    const recorder = mimeType
      ? new MediaRecorder(stream, { mimeType })
      : new MediaRecorder(stream);

    audioChunksRef.current = [];
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        audioChunksRef.current.push(event.data);
      }
    };

    recorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(audioChunksRef.current, {
        type: recorder.mimeType || "audio/mp4",
      });
      audioChunksRef.current = [];

      if (blob.size < 200) {
        setVoiceNotice("Audio troppo corto, riprova.");
        return;
      }

      setTranscribing(true);
      try {
        const fd = new FormData();
        fd.append("audio", blob, "voice.m4a");

        const res = await fetch("/api/transcribe", {
          method: "POST",
          body: fd,
        });

        const data = (await res.json().catch(() => ({}))) as {
          text?: string;
          error?: string;
        };

        if (!res.ok || !data.text) {
          setVoiceNotice(
            data.error ||
              "Trascrizione non disponibile. Usa il microfono della tastiera per dettare."
          );
          return;
        }

        setInput((prev) => (prev ? `${prev} ${data.text}` : data.text!));
      } catch {
        setVoiceNotice("Errore di rete durante la trascrizione.");
      } finally {
        setTranscribing(false);
      }
    };

    mediaRecorderRef.current = recorder;
    recorder.start();
    setListening(true);
  } catch {
    setVoiceNotice(
      "Permesso microfono negato o non disponibile. Controlla Impostazioni Safari."
    );
  }
}
