import React, { useEffect, useRef, useState } from 'react';
import {
  SlidersHorizontal,
  Globe,
  Trash2,
  Wallet,
  FileText,
  MapPin,
  Terminal,
} from 'lucide-react';
import {
  ChatAttachment,
  ChatMessage,
  CYBER_MODELS,
  GeoLocationData,
  ModelId,
  UserProfile,
} from '../types';
import { MultimodalInputBar } from './MultimodalInputBar';

interface PlaygroundViewProps {
  token: string;
  user: UserProfile;
  messages: ChatMessage[];
  onMessagesChange: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  onUserUpdate: (user: UserProfile) => void;
  onNotify: (
    title: string,
    message: string,
    level: 'info' | 'warning' | 'success' | 'alert'
  ) => void;
  onNavigateTopUp: () => void;
  onNavigateTester: () => void;
}

export const PlaygroundView: React.FC<PlaygroundViewProps> = ({
  token,
  user,
  messages,
  onMessagesChange,
  onUserUpdate,
  onNotify,
  onNavigateTopUp,
  onNavigateTester,
}) => {
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const [prompt, setPrompt] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [showConfig, setShowConfig] = useState(false);
  const [enableWebSearch, setEnableWebSearch] = useState(false);
  const [selectedModelId, setSelectedModelId] = useState<ModelId>('clowne-core-v1');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [location, setLocation] = useState<GeoLocationData | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedModel =
    CYBER_MODELS.find((m) => m.id === selectedModelId) || CYBER_MODELS[1];
  const insufficientBalance = user.balanceIdr < selectedModel.priceIdr;
  const freeTesterAvailable = !user.hasToppedUp && user.testerUsed < user.testerLimit;

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  const handleSend = async () => {
    if (sending || insufficientBalance) return;
    if (!prompt.trim() && attachments.length === 0) return;

    setError(null);
    const currentPrompt = prompt.trim();
    const currentAttachments = [...attachments];
    const currentLocation = location;
    const optimisticId = `pg-${Date.now()}-u`;

    const userMessage: ChatMessage = {
      id: optimisticId,
      role: 'user',
      content: currentPrompt || 'Analisis lampiran yang dikirim.',
      attachments: currentAttachments.map((a) => ({
        name: a.name,
        kind: a.kind,
        previewUrl:
          a.kind === 'image' && a.base64Data
            ? `data:${a.mimeType};base64,${a.base64Data}`
            : undefined,
      })),
      location: currentLocation,
      createdAt: new Date().toISOString(),
    };

    const historyPayload = messages.slice(-12).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    onMessagesChange((prev) => [...prev, userMessage]);
    setPrompt('');
    setAttachments([]);
    setSending(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 45_000);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          mode: 'playground',
          modelId: selectedModelId,
          prompt: currentPrompt,
          systemPrompt: systemPrompt.trim(),
          enableWebSearch,
          history: historyPayload,
          attachments: currentAttachments,
          location: currentLocation,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        // Restore input & rollback optimistic bubble on error
        onMessagesChange((prev) => prev.filter((m) => m.id !== optimisticId));
        setPrompt(currentPrompt);
        setAttachments(currentAttachments);
        setError(data.error || 'Gagal menjalankan permintaan Playground.');
        return;
      }

      const assistantMsg: ChatMessage = {
        id: `pg-${Date.now()}-a`,
        role: 'assistant',
        content: data.reply,
        modelId: data.modelId,
        modelName: data.modelName,
        costIdr: data.costIdr,
        createdAt: new Date().toISOString(),
      };
      onMessagesChange((prev) => [...prev, assistantMsg]);

      if (data.user) {
        const updatedUser = data.user as UserProfile;
        onUserUpdate(updatedUser);
        if (updatedUser.balanceIdr < 500) {
          onNotify(
            'Saldo Kredit Menipis',
            `Saldo Anda tersisa Rp ${updatedUser.balanceIdr.toLocaleString('id-ID')}.`,
            'warning'
          );
        }
      }
    } catch (err) {
      onMessagesChange((prev) => prev.filter((m) => m.id !== optimisticId));
      setPrompt(currentPrompt);
      setAttachments(currentAttachments);
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('Permintaan melebihi batas waktu (45 detik). Silakan coba lagi.');
      } else {
        setError('Gagal terhubung ke server Playground CYBER CLOWNE.');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 max-w-6xl mx-auto w-full">
      {/* Toolbar Header */}
      <div className="shrink-0 border-b border-neutral-800 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 bg-[#080808]">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white">AI Playground</h2>
          <p className="text-xs text-neutral-400">
            Ruang kerja penuh dengan pemilihan model CYBER CLOWNE, instruksi sistem, dan input multimodal
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowConfig((v) => !v)}
            className={`min-h-[40px] px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              showConfig
                ? 'border-white bg-white text-black'
                : 'border-neutral-800 bg-[#121212] text-neutral-300 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Parameter</span>
          </button>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => onMessagesChange([])}
              className="min-h-[40px] px-3 rounded-lg border border-neutral-800 bg-[#121212] text-xs font-medium text-neutral-300 hover:text-white flex items-center gap-1.5 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Bersihkan</span>
            </button>
          )}
        </div>
      </div>

      {/* Expandable System Prompt & Search Grounding Controls */}
      {showConfig && (
        <div className="shrink-0 border-b border-neutral-800 bg-[#0b0b0b] px-4 sm:px-6 py-4 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 space-y-1.5">
              <label
                htmlFor="pg-system-prompt"
                className="block text-xs font-medium text-neutral-300"
              >
                Instruksi Sistem Tambahan (Opsional)
              </label>
              <textarea
                id="pg-system-prompt"
                rows={2}
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                placeholder="Contoh: Jawab dalam format Markdown terstruktur sebagai arsitek sistem backend."
                className="w-full rounded-lg border border-neutral-800 bg-[#050505] px-3 py-2 text-xs text-white placeholder:text-neutral-600 focus:border-white focus:outline-none"
              />
            </div>

            <div className="space-y-2 flex flex-col justify-between">
              <div className="space-y-1">
                <span className="text-xs font-medium text-neutral-300 block">
                  Pencarian Web Real-Time
                </span>
                <p className="text-[11px] text-neutral-500">
                  Aktifkan untuk Clowne-Core v1 & Clowne-Code Pro saat membutuhkan data terkini atau cuaca/tempat GPS.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEnableWebSearch((v) => !v)}
                className={`min-h-[40px] px-3.5 rounded-lg border text-xs font-medium flex items-center justify-center gap-2 transition-colors ${
                  enableWebSearch
                    ? 'border-white bg-white text-black'
                    : 'border-neutral-700 bg-[#050505] text-neutral-400'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{enableWebSearch ? 'Pencarian Web: Aktif' : 'Pencarian Web: Nonaktif'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Model Selector Cards Strip */}
      <div className="shrink-0 border-b border-neutral-800/80 px-4 sm:px-6 py-3 bg-[#060606] grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {CYBER_MODELS.map((m) => {
          const active = m.id === selectedModelId;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setSelectedModelId(m.id);
                setError(null);
              }}
              className={`text-left rounded-lg border px-3.5 py-2.5 transition-colors ${
                active
                  ? 'border-white bg-[#141414]'
                  : 'border-neutral-800/80 bg-[#0a0a0a] hover:border-neutral-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">{m.name}</span>
                <span className="text-xs font-mono tabular-nums text-neutral-300">
                  Rp {m.priceIdr}/req
                </span>
              </div>
              <p className="text-[11px] text-neutral-400 mt-1 truncate">
                {m.contextWindow} · {m.latencyLabel}
              </p>
            </button>
          );
        })}
      </div>

      {/* Chat Thread */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-6 space-y-5">
        {messages.length === 0 ? (
          <div className="h-full min-h-[180px] flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-2">
            <h3 className="text-base font-semibold text-white">
              {selectedModel.name} Siap Digunakan
            </h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              {selectedModel.tagline} Setiap permintaan memotong saldo kredit sebesar{' '}
              <span className="font-mono text-white">Rp {selectedModel.priceIdr}</span>.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[90%] sm:max-w-[80%] rounded-xl px-4 py-3 space-y-2 ${
                  msg.role === 'user'
                    ? 'bg-white text-black'
                    : 'border border-neutral-800 bg-[#0e0e0e] text-neutral-100'
                }`}
              >
                {msg.role === 'assistant' && (
                  <div className="flex items-center justify-between gap-3 text-[11px] text-neutral-400 border-b border-neutral-800/80 pb-1.5">
                    <span className="font-semibold text-white">{msg.modelName}</span>
                    <span className="font-mono tabular-nums">
                      -Rp {(msg.costIdr || 0).toLocaleString('id-ID')}
                    </span>
                  </div>
                )}

                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {msg.attachments.map((att, idx) =>
                      att.previewUrl ? (
                        <img
                          key={idx}
                          src={att.previewUrl}
                          alt={att.name}
                          className="max-h-40 rounded-lg border border-neutral-700 object-cover"
                        />
                      ) : (
                        <div
                          key={idx}
                          className="flex items-center gap-1.5 rounded bg-black/15 px-2 py-1 text-xs"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>{att.name}</span>
                        </div>
                      )
                    )}
                  </div>
                )}

                {msg.location && (
                  <div className="flex items-center gap-1 text-[11px] opacity-75 font-mono tabular-nums">
                    <MapPin className="w-3 h-3" />
                    <span>
                      GPS: {msg.location.latitude.toFixed(4)}, {msg.location.longitude.toFixed(4)}
                    </span>
                  </div>
                )}

                <div className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                  {msg.content}
                </div>
              </div>
            </div>
          ))
        )}

        {sending && (
          <div className="flex justify-start">
            <div className="rounded-xl border border-neutral-800 bg-[#0e0e0e] px-4 py-3 text-xs text-neutral-400">
              {selectedModel.name} sedang mengeksekusi permintaan Anda...
            </div>
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Bottom Input */}
      <div className="shrink-0 border-t border-neutral-800 bg-[#070707] p-4 sm:p-5">
        {error && (
          <div className="mb-3 rounded-lg border border-red-500/40 bg-red-950/30 px-3.5 py-2 text-xs text-red-200">
            {error}
          </div>
        )}

        {insufficientBalance ? (
          <div className="rounded-xl border border-neutral-700 bg-[#0f0f0f] p-4 sm:p-5 pr-16 md:pr-20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-white">
                Saldo Kredit Tidak Mencukupi ({selectedModel.name}: Rp {selectedModel.priceIdr})
              </h3>
              <p className="text-xs text-neutral-400">
                Saldo Anda saat ini Rp {user.balanceIdr.toLocaleString('id-ID')}. Isi saldo
                Pay-As-You-Go untuk menggunakan Playground
                {freeTesterAvailable
                  ? `, atau coba ${user.testerLimit - user.testerUsed}x AI Tester gratis terlebih dahulu.`
                  : '.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {freeTesterAvailable && (
                <button
                  type="button"
                  onClick={onNavigateTester}
                  className="min-h-[44px] px-4 rounded-lg border border-neutral-600 text-xs font-semibold text-white hover:border-white flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Terminal className="w-4 h-4" />
                  <span>AI Tester Gratis</span>
                </button>
              )}
              <button
                type="button"
                onClick={onNavigateTopUp}
                className="min-h-[44px] px-5 rounded-lg bg-white text-black font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-neutral-200 whitespace-nowrap"
              >
                <Wallet className="w-4 h-4" />
                <span>Isi Saldo Sekarang</span>
              </button>
            </div>
          </div>
        ) : (
          <MultimodalInputBar
            token={token}
            prompt={prompt}
            onPromptChange={setPrompt}
            attachments={attachments}
            onAttachmentsChange={setAttachments}
            location={location}
            onLocationChange={setLocation}
            selectedModelId={selectedModelId}
            onModelChange={setSelectedModelId}
            onSend={handleSend}
            sending={sending}
            showModelSelector={false}
            costLabel={`Tarif: Rp ${selectedModel.priceIdr}/request`}
            placeholder={`Kirim prompt ke ${selectedModel.name}...`}
          />
        )}
      </div>
    </div>
  );
};
