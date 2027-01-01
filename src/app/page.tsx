const abortRef = useRef<AbortController | null>(null);

function stopStreaming() {
  abortRef.current?.abort();
  abortRef.current = null;
  setLoading(false);
  showNotice("Generazione interrotta");
}
