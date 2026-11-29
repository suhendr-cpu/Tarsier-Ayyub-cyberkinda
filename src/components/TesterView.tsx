import React, { useEffect, useRef, useState } from 'react';
import { Lock, Wallet, MapPin, FileText } from 'lucide-react';
import {
  ChatAttachment,
  ChatMessage,
  CYBER_MODELS,
  GeoLocationData,
  ModelId,
  UserProfile,
} from '../types';
import { CyberClowneLogo } from './CyberClowneLogo';
import { MultimodalInputBar } from './MultimodalInputBar';

interface TesterViewProps {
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
}

export const TesterView: React.FC<TesterViewProps> = ({
  token,
  user,
  messages,
  onMessagesChange,
  onUserUpdate,
  onNotify,
  onNavigateTopUp,
}) => {
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const [prompt, setPrompt] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [location, setLocation] = useState<GeoLocationData | null>(null);
  const [selectedModelId, setSelectedModelId] = useState<ModelId>('clowne-core-v1');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedModel =
    CYBER_MODELS.find((m) => m.id === selectedModelId) || CYBER_MODELS[1];

  const isFreeMode = !user.hasToppedUp;
  const freeRemaining = Math.max(0, user.testerLimit - user.testerUsed);
  const isTesterExhausted = isFreeMode && freeRemaining <= 0;
  const isBalanceInsufficient =
    user.hasToppedUp && user.balanceIdr < selectedModel.priceIdr;
  const isLocked = isTesterExhausted || isBalanceInsufficient;

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  const handleSend = async () => {
    if (isLocked || sending) return;
    if (!prompt.trim() && attachments.length === 0) return;

    setError(null);
    const currentPrompt = prompt.trim();
    const currentAttachments = [...attachments];
    const currentLocation = location;

    const optimisticId = `msg-${Date.now()}-u`;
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

    const historyPayload = messages.slice(-10).map((m) => ({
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
          mode: 'tester',
          modelId: isFreeMode ? 'clowne-core-v1' : selectedModelId,
          prompt: currentPrompt,
          history: historyPayload,
          attachments: currentAttachments,
          location: currentLocation,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        onMessagesChange((prev) => prev.filter((m) => m.id !== optimisticId));
        setPrompt(currentPrompt);
        setAttachments(currentAttachments);
        setError(data.error || 'Gagal memproses permintaan AI Tester.');
        return;
      }

      const assistantMsg: ChatMessage = {
        id: `msg-${Date.now()}-a`,
        role: 'assistant',
        content: data.reply,
        modelId: data.modelId,
        modelName: data.modelName,
        costIdr: data.costIdr,
        isFreeTester: data.isFreeTester,
        createdAt: new Date().toISOString(),
      };

      onMessagesChange((prev) => [...prev, assistantMsg]);

      if (data.user) {
        const updatedUser = data.user as UserProfile;
        onUserUpdate(updatedUser);

        // Trigger notifications on near-exhaustion or low balance
        if (!updatedUser.hasToppedUp) {
          const left = updatedUser.testerLimit - updatedUser.testerUsed;
          if (left === 1) {
            onNotify(
              'Kuota Tester Hampir Habis',
              'Tersisa 1 kesempatan pesan gratis di AI Tester. Isi saldo kapan saja untuk membuka akses tanpa batas.',
              'warning'
            );
          } else if (left === 0) {
            onNotify(
              'Kuota Tester Habis',
              'Jatah 3 pesan gratis telah habis. Isi saldo untuk langsung melanjutkan percakapan ini.',
              'alert'
            );
          }
        } else if (updatedUser.balanceIdr < 500) {
          onNotify(
            'Saldo Kredit Menipis',
            `Sisa saldo Anda Rp ${updatedUser.balanceIdr.toLocaleString('id-ID')}. Segera isi ulang agar percakapan tidak terhenti.`,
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
        setError('Gagal terhubung ke server CYBER CLOWNE.');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 max-w-5xl mx-auto w-full">
      {/* Contextual Status Strip */}
      <div className="shrink-0 border-b border-neutral-800 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 bg-[#080808]">
        <div className="space-y-0.5">
          <h2 className="text-base sm:text-lg font-bold text-white">AI Tester</h2>
          <p className="text-xs text-neutral-400">
            {isFreeMode
              ? 'Uji coba gratis 3 pesan (maksimal 150 kata/balasan) · Lanjut otomatis setelah isi saldo'
              : 'Mode Lanjutan Aktif · Percakapan berlanjut tanpa batas tester dengan tarif per permintaan'}
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
          {isFreeMode ? (
            <span
              className={`px-3 py-1.5 rounded-lg border ${
                freeRemaining === 0
                  ? 'border-red-500/50 bg-red-950/30 text-red-200'
                  : freeRemaining === 1
                  ? 'border-amber-500/50 bg-amber-950/30 text-amber-200'
                  : 'border-neutral-700 bg-[#121212] text-white'
              }`}
            >
              Kuota Gratis: {freeRemaining}/{user.testerLimit}
            </span>
          ) : (
            <span className="px-3 py-1.5 rounded-lg border border-neutral-700 bg-[#121212] text-white">
              Mode Pay-As-You-Go Aktif
            </span>
          )}
        </div>
      </div>

      {/* Chat Thread Viewport */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-6 space-y-5">
        {messages.length === 0 ? (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center max-w-lg mx-auto space-y-4">
            <CyberClowneLogo size={64} />
            <div className="space-y-1.5">
              <h3 className="text-lg font-semibold text-white">
                Selamat Datang di AI Tester CYBER CLOWNE
              </h3>
              <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">
                Anda memiliki jatah 3 pesan gratis untuk menguji kecerdasan CYBER CLOWNE
                lengkap dengan Kamera, File/PDF, Mikrofon, dan Lokasi GPS.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full pt-2">
              {[
                'Siapa pencipta dan pengembang CYBER CLOWNE?',
                'Buatkan strategi keamanan API modern secara singkat.',
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setPrompt(sample)}
                  className="text-left rounded-lg border border-neutral-800 bg-[#0d0d0d] px-3.5 py-2.5 text-xs text-neutral-300 hover:border-neutral-600 hover:text-white transition-colors"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[88%] sm:max-w-[78%] rounded-xl px-4 py-3 space-y-2 ${
                  msg.role === 'user'
                    ? 'bg-white text-black'
                    : 'border border-neutral-800 bg-[#0e0e0e] text-neutral-100'
                }`}
              >
                {msg.role === 'assistant' && (
                  <div className="flex items-center justify-between gap-3 text-[11px] text-neutral-400 border-b border-neutral-800/80 pb-1.5">
                    <span className="font-semibold text-white">
                      {msg.modelName || 'CYBER CLOWNE'}
                    </span>
                    <span className="font-mono tabular-nums">
                      {msg.isFreeTester
                        ? 'Tester Gratis (≤150 kata)'
                        : `Rp ${(msg.costIdr || 0).toLocaleString('id-ID')}`}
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
              CYBER CLOWNE sedang memproses jawaban...
            </div>
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Bottom Input OR Seamless Lock CTA */}
      <div className="shrink-0 border-t border-neutral-800 bg-[#070707] p-4 sm:p-5">
        {error && (
          <div className="mb-3 rounded-lg border border-red-500/40 bg-red-950/30 px-3.5 py-2 text-xs text-red-200">
            {error}
          </div>
        )}

        {isTesterExhausted ? (
          <div className="rounded-xl border border-neutral-700 bg-[#0f0f0f] p-5 pr-16 md:pr-20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-lg border border-neutral-700 bg-black flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5 text-white" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-white">
                  Jatah 3x AI Tester Gratis Telah Habis
                </h3>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  Riwayat percakapan Anda tetap tersimpan di ruang ini. Isi saldo sekarang
                  untuk membuka kunci otomatis dan melanjutkan obrolan tanpa batas tester.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onNavigateTopUp}
              className="min-h-[46px] px-5 rounded-lg bg-white text-black font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-neutral-200 transition-colors whitespace-nowrap shrink-0"
            >
              <Wallet className="w-4 h-4" />
              <span>Kuota Tester Habis — Isi Saldo untuk Melanjutkan</span>
            </button>
          </div>
        ) : isBalanceInsufficient ? (
          <div className="rounded-xl border border-neutral-700 bg-[#0f0f0f] p-5 pr-16 md:pr-20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-white">
                Saldo Tidak Mencukupi untuk {selectedModel.name}
              </h3>
              <p className="text-xs text-neutral-400">
                Tarif model ini Rp {selectedModel.priceIdr.toLocaleString('id-ID')},
                sedangkan saldo Anda Rp {user.balanceIdr.toLocaleString('id-ID')}.
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateTopUp}
              className="min-h-[44px] px-5 rounded-lg bg-white text-black font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-neutral-200 whitespace-nowrap shrink-0"
            >
              <Wallet className="w-4 h-4" />
              <span>Isi Saldo Sekarang</span>
            </button>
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
            showModelSelector={!isFreeMode}
            costLabel={
              isFreeMode
                ? `Gratis (${freeRemaining} tersisa)`
                : `Rp ${selectedModel.priceIdr}/req`
            }
            placeholder={
              isFreeMode
                ? 'Uji CYBER CLOWNE gratis (maks 150 kata per balasan)...'
                : 'Lanjutkan percakapan Anda tanpa batas tester...'
            }
          />
        )}
      </div>
    </div>
  );
};
