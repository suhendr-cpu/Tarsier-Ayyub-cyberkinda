import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Paperclip,
  Mic,
  Square,
  MapPin,
  Send,
  X,
  FileText,
  Loader2,
  SwitchCamera,
} from 'lucide-react';
import { CYBER_MODELS } from '../types';
import type { ChatAttachment, GeoLocationData, ModelId } from '../types';

interface MultimodalInputBarProps {
  token: string;
  prompt: string;
  onPromptChange: (value: string) => void;
  attachments: ChatAttachment[];
  onAttachmentsChange: React.Dispatch<React.SetStateAction<ChatAttachment[]>>;
  location: GeoLocationData | null;
  onLocationChange: (loc: GeoLocationData | null) => void;
  selectedModelId: ModelId;
  onModelChange: (id: ModelId) => void;
  onSend: () => void;
  sending: boolean;
  disabled?: boolean;
  placeholder?: string;
  showModelSelector?: boolean;
  costLabel?: string;
}

export const MultimodalInputBar: React.FC<MultimodalInputBarProps> = ({
  token,
  prompt,
  onPromptChange,
  attachments,
  onAttachmentsChange,
  location,
  onLocationChange,
  selectedModelId,
  onModelChange,
  onSend,
  sending,
  disabled = false,
  placeholder = 'Ketik perintah untuk CYBER CLOWNE...',
  showModelSelector = true,
  costLabel,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const [locating, setLocating] = useState(false);
  const [deviceError, setDeviceError] = useState<string | null>(null);
  const promptRef = useRef(prompt);

  useEffect(() => {
    promptRef.current = prompt;
  }, [prompt]);

  useEffect(() => {
    if (!recording) {
      setRecordSeconds(0);
      return;
    }
    const interval = window.setInterval(() => {
      setRecordSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [recording]);

  // Cleanup camera stream on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const openCamera = async (mode: 'environment' | 'user' = facingMode) => {
    setDeviceError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setDeviceError('Perangkat atau browser tidak mendukung akses kamera.');
      return;
    }
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: mode },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      window.requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      setDeviceError('Izin kamera ditolak atau kamera tidak tersedia di perangkat ini.');
    }
  };

  const closeCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    const base64Data = dataUrl.split(',')[1];
    const newAttachment: ChatAttachment = {
      id: `cam-${Date.now()}`,
      kind: 'image',
      name: `Kamera_${new Date().toISOString().slice(11, 19).replace(/:/g, '-')}.jpg`,
      mimeType: 'image/jpeg',
      base64Data,
      sizeBytes: Math.round((base64Data.length * 3) / 4),
    };
    onAttachmentsChange((prev) => [...prev.slice(0, 2), newAttachment]);
    closeCamera();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setDeviceError(null);
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    for (const file of files.slice(0, 3 - attachments.length)) {
      if (file.size > 6 * 1024 * 1024) {
        setDeviceError(`Ukuran berkas "${file.name}" melebihi batas 6 MB.`);
        continue;
      }

      try {
        if (file.type.startsWith('image/') || file.type === 'application/pdf') {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const result = String(reader.result || '');
              resolve(result.split(',')[1] || '');
            };
            reader.onerror = () => reject(new Error('Gagal membaca berkas.'));
            reader.readAsDataURL(file);
          });
          onAttachmentsChange((prev) => [
            ...prev.slice(0, 2),
            {
              id: `file-${Date.now()}-${Math.random()}`,
              kind: file.type.startsWith('image/') ? 'image' : 'document',
              name: file.name,
              mimeType: file.type,
              base64Data: base64,
              sizeBytes: file.size,
            },
          ]);
        } else {
          const text = await file.text();
          onAttachmentsChange((prev) => [
            ...prev.slice(0, 2),
            {
              id: `doc-${Date.now()}-${Math.random()}`,
              kind: 'document',
              name: file.name,
              mimeType: file.type || 'text/plain',
              textContent: text.slice(0, 30000),
              sizeBytes: file.size,
            },
          ]);
        }
      } catch {
        setDeviceError(`Gagal membaca berkas "${file.name}".`);
      }
    }
  };

  const toggleRecording = async () => {
    setDeviceError(null);
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setDeviceError('Perangkat tidak mendukung perekaman mikrofon.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType: preferredMime });
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: preferredMime });
        if (blob.size < 200) return;

        setTranscribing(true);
        try {
          const base64Audio = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
            reader.onerror = () => reject(new Error('Gagal memproses audio.'));
            reader.readAsDataURL(blob);
          });

          const res = await fetch('/api/ai/transcribe', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              audioBase64: base64Audio,
              mimeType: preferredMime,
            }),
          });
          const data = await res.json();
          if (!res.ok) {
            setDeviceError(data.error || 'Gagal mentranskripsi rekaman suara.');
          } else if (data.text) {
            const latestPrompt = promptRef.current;
            onPromptChange(
              latestPrompt ? `${latestPrompt.trim()} ${data.text}` : data.text
            );
          }
        } catch {
          setDeviceError('Koneksi transkripsi audio terputus.');
        } finally {
          setTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setDeviceError('Izin mikrofon ditolak atau perangkat audio tidak tersedia.');
    }
  };

  const toggleLocation = () => {
    setDeviceError(null);
    if (location) {
      onLocationChange(null);
      return;
    }
    if (!navigator.geolocation) {
      setDeviceError('GPS / Geolokasi tidak tersedia pada perangkat ini.');
      return;
    }
    setLocating(true);
    let settled = false;
    const fallbackTimer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        setLocating(false);
        setDeviceError('Permintaan lokasi GPS habis waktu. Pastikan izin lokasi aktif.');
      }
    }, 11000);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(fallbackTimer);
        onLocationChange({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracyMeters: pos.coords.accuracy,
        });
        setLocating(false);
      },
      () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(fallbackTimer);
        setDeviceError('Izin lokasi GPS ditolak atau sinyal lokasi tidak ditemukan.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!disabled && !sending && (prompt.trim() || attachments.length > 0)) {
        onSend();
      }
    }
  };

  return (
    <div className="space-y-2.5">
      {deviceError && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-950/30 px-3 py-2 text-xs text-amber-200 flex items-center justify-between gap-2">
          <span>{deviceError}</span>
          <button
            type="button"
            onClick={() => setDeviceError(null)}
            className="text-amber-300 hover:text-white shrink-0"
            aria-label="Tutup pesan perangkat"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Attachment & GPS Active Preview Strip */}
      {(attachments.length > 0 || location) && (
        <div className="flex flex-wrap items-center gap-2">
          {attachments.map((att) => (
            <div
              key={att.id}
              className="flex items-center gap-2 rounded-lg border border-neutral-800 bg-[#121212] px-2.5 py-1.5 text-xs text-neutral-200"
            >
              {att.kind === 'image' && att.base64Data ? (
                <img
                  src={`data:${att.mimeType};base64,${att.base64Data}`}
                  alt={att.name}
                  className="h-7 w-7 rounded object-cover border border-neutral-700"
                />
              ) : (
                <FileText className="w-4 h-4 text-neutral-400 shrink-0" />
              )}
              <span className="max-w-[140px] truncate">{att.name}</span>
              <button
                type="button"
                onClick={() =>
                  onAttachmentsChange((prev) => prev.filter((item) => item.id !== att.id))
                }
                className="text-neutral-400 hover:text-white p-0.5"
                aria-label={`Hapus ${att.name}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}

          {location && (
            <div className="flex items-center gap-1.5 rounded-lg border border-neutral-700 bg-[#141414] px-2.5 py-1.5 text-xs text-white font-mono tabular-nums">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span>
                {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}
              </span>
              <button
                type="button"
                onClick={() => onLocationChange(null)}
                className="text-neutral-400 hover:text-white ml-1"
                aria-label="Matikan lokasi GPS"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Input Composer */}
      <div className="rounded-xl border border-neutral-800 bg-[#0d0d0d] p-2.5 sm:p-3 focus-within:border-neutral-600 transition-colors">
        <textarea
          rows={2}
          value={prompt}
          disabled={disabled || sending}
          onChange={(e) => onPromptChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            transcribing
              ? 'Mentranskripsikan suara Anda...'
              : recording
              ? `Merekam suara... (${recordSeconds}s) — tekan tombol berhenti untuk transkripsi`
              : placeholder
          }
          className="w-full resize-none bg-transparent text-sm text-white placeholder:text-neutral-500 focus:outline-none px-1.5 py-1 disabled:opacity-50"
        />

        <div className="mt-2 pt-2 border-t border-neutral-800/70 flex flex-wrap items-center justify-between gap-2">
          {/* Native Device Permission Buttons */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={disabled || sending}
              onClick={() => openCamera()}
              title="Ambil foto dari Kamera"
              aria-label="Kamera"
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-lg text-neutral-300 hover:text-white hover:bg-neutral-800/80 flex items-center gap-1.5 text-xs transition-colors disabled:opacity-40"
            >
              <Camera className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Kamera</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.pdf,.txt,.md,.csv,.json,.ts,.tsx,.js,.py"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={disabled || sending}
              onClick={() => fileInputRef.current?.click()}
              title="Unggah Gambar, PDF, atau Dokumen"
              aria-label="Unggah File"
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-lg text-neutral-300 hover:text-white hover:bg-neutral-800/80 flex items-center gap-1.5 text-xs transition-colors disabled:opacity-40"
            >
              <Paperclip className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">File</span>
            </button>

            <button
              type="button"
              disabled={disabled || sending || transcribing}
              onClick={toggleRecording}
              title="Rekam Suara (Voice Input)"
              aria-label="Mikrofon"
              className={`min-h-[40px] min-w-[40px] px-2.5 rounded-lg flex items-center gap-1.5 text-xs transition-colors disabled:opacity-40 ${
                recording
                  ? 'bg-white text-black font-semibold'
                  : 'text-neutral-300 hover:text-white hover:bg-neutral-800/80'
              }`}
            >
              {transcribing ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : recording ? (
                <Square className="w-3.5 h-3.5 fill-current shrink-0" />
              ) : (
                <Mic className="w-4 h-4 shrink-0" />
              )}
              <span className="hidden sm:inline tabular-nums">
                {transcribing ? 'Transkripsi...' : recording ? `Stop (${recordSeconds}s)` : 'Suara'}
              </span>
            </button>

            <button
              type="button"
              disabled={disabled || sending || locating}
              onClick={toggleLocation}
              title="Sertakan Lokasi GPS"
              aria-label="Lokasi GPS"
              className={`min-h-[40px] min-w-[40px] px-2.5 rounded-lg flex items-center gap-1.5 text-xs transition-colors disabled:opacity-40 ${
                location
                  ? 'bg-neutral-800 text-white border border-neutral-600'
                  : 'text-neutral-300 hover:text-white hover:bg-neutral-800/80'
              }`}
            >
              {locating ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <MapPin className="w-4 h-4 shrink-0" />
              )}
              <span className="hidden sm:inline">GPS</span>
            </button>
          </div>

          {/* Model Selector + Send CTA (with right clearance so floating WhatsApp button never overlaps Send) */}
          <div className="flex items-center gap-2 ml-auto pr-16 md:pr-20">
            {showModelSelector && (
              <select
                value={selectedModelId}
                disabled={disabled || sending}
                onChange={(e) => onModelChange(e.target.value as ModelId)}
                aria-label="Pilih Model CYBER CLOWNE"
                className="min-h-[40px] rounded-lg border border-neutral-800 bg-[#050505] px-2.5 text-xs font-medium text-white focus:border-white focus:outline-none"
              >
                {CYBER_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} (Rp {m.priceIdr})
                  </option>
                ))}
              </select>
            )}

            {costLabel && (
              <span className="hidden md:inline text-[11px] font-mono text-neutral-400 tabular-nums whitespace-nowrap">
                {costLabel}
              </span>
            )}

            <button
              type="button"
              disabled={
                disabled ||
                sending ||
                (!prompt.trim() && attachments.length === 0)
              }
              onClick={onSend}
              aria-label="Kirim pesan"
              className="min-h-[40px] px-4 rounded-lg bg-white text-black font-semibold text-xs flex items-center gap-1.5 hover:bg-neutral-200 transition-colors disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              {sending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>{sending ? 'Memproses' : 'Kirim'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Live Camera Viewfinder Modal */}
      {cameraOpen && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-neutral-800 bg-[#0a0a0a] overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-800">
              <h3 className="text-sm font-semibold text-white">Kamera CYBER CLOWNE</h3>
              <button
                type="button"
                onClick={closeCamera}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-neutral-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-black aspect-video relative flex items-center justify-center">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  const next = facingMode === 'environment' ? 'user' : 'environment';
                  setFacingMode(next);
                  openCamera(next);
                }}
                className="min-h-[44px] px-4 rounded-lg border border-neutral-700 text-xs font-medium text-neutral-200 hover:border-white flex items-center gap-2"
              >
                <SwitchCamera className="w-4 h-4" />
                <span>Balik Kamera</span>
              </button>
              <button
                type="button"
                onClick={capturePhoto}
                className="min-h-[44px] px-6 rounded-lg bg-white text-black text-xs font-semibold hover:bg-neutral-200 flex items-center gap-2"
              >
                <Camera className="w-4 h-4" />
                <span>Ambil Foto</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
