import React, { useEffect, useState } from 'react';
import {
  KeyRound,
  Lock,
  Plus,
  Copy,
  Check,
  Trash2,
  Wallet,
  AlertTriangle,
  Code2,
} from 'lucide-react';
import { CYBER_MODELS } from '../types';
import type { ApiKeySummary, UserProfile } from '../types';

interface ModelsAndKeysViewProps {
  token: string;
  user: UserProfile;
  onNavigateTopUp: () => void;
}

type DocTab = 'curl' | 'node' | 'python' | 'n8n' | 'build';

export const ModelsAndKeysView: React.FC<ModelsAndKeysViewProps> = ({
  token,
  user,
  onNavigateTopUp,
}) => {
  const [keys, setKeys] = useState<ApiKeySummary[]>([]);
  const [loadingKeys, setLoadingKeys] = useState(true);
  const [newKeyName, setNewKeyName] = useState('');
  const [creating, setCreating] = useState(false);
  const [oneTimeKey, setOneTimeKey] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [keyError, setKeyError] = useState<string | null>(null);
  const [docTab, setDocTab] = useState<DocTab>('n8n');

  const apiEndpoint =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/v1/chat/completions`
      : 'https://your-cyber-clowne-domain/api/v1/chat/completions';

  const loadKeys = async () => {
    setLoadingKeys(true);
    try {
      const res = await fetch('/api/keys', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setKeys(data.keys || []);
      }
    } finally {
      setLoadingKeys(false);
    }
  };

  useEffect(() => {
    if (user.hasToppedUp) {
      loadKeys();
    } else {
      setLoadingKeys(false);
    }
  }, [token, user.hasToppedUp]);

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim() || creating) return;
    setKeyError(null);
    setCreating(true);
    try {
      const res = await fetch('/api/keys', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: newKeyName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setKeyError(data.error || 'Gagal membuat API Key.');
        setCreating(false);
        return;
      }
      setOneTimeKey(data.oneTimeFullKey);
      setKeys((prev) => [data.key, ...prev]);
      setNewKeyName('');
    } catch {
      setKeyError('Koneksi ke server terputus.');
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (id: string) => {
    const res = await fetch(`/api/keys/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setKeys((prev) =>
        prev.map((k) => (k.id === id ? { ...k, revoked: true } : k))
      );
    }
  };

  const copyText = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const docSnippets: Record<DocTab, { title: string; code: string }> = {
    n8n: {
      title: 'Integrasi Workflow n8n (HTTP Request Node)',
      code: `// Pengaturan Node HTTP Request di n8n:
// Method: POST
// URL: ${apiEndpoint}
// Authentication: Generic Credential Type -> Header Auth
//   Name: Authorization
//   Value: Bearer sk-cc-live-xxxxxxxxxxxxxxxxxxxxxxxx

// Body Content Type: JSON (Specify Body -> Using JSON)
{
  "model": "clowne-core-v1",
  "messages": [
    {
      "role": "user",
      "content": "{{ $json.chatInput }}"
    }
  ]
}`,
    },
    curl: {
      title: 'cURL REST Request',
      code: `curl -X POST "${apiEndpoint}" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer sk-cc-live-xxxxxxxxxxxxxxxxxxxxxxxx" \\
  -d '{
    "model": "clowne-core-v1",
    "messages": [
      { "role": "user", "content": "Ringkas log server hari ini secara padat." }
    ]
  }'`,
    },
    node: {
      title: 'Node.js / TypeScript (Fetch)',
      code: `const response = await fetch("${apiEndpoint}", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Authorization": "Bearer sk-cc-live-xxxxxxxxxxxxxxxxxxxxxxxx"
  },
  body: JSON.stringify({
    model: "clowne-code-pro",
    messages: [
      { role: "user", content: "Audit skema otentikasi JWT di Express." }
    ]
  })
});

const result = await response.json();
console.log(result.choices[0].message.content);
console.log("Sisa Saldo:", result.billing.remaining_balance_idr);`,
    },
    python: {
      title: 'Python (requests)',
      code: `import requests

res = requests.post(
    "${apiEndpoint}",
    headers={
        "Content-Type": "application/json",
        "Authorization": "Bearer sk-cc-live-xxxxxxxxxxxxxxxxxxxxxxxx",
    },
    json={
        "model": "clowne-fast",
        "messages": [
            {"role": "user", "content": "Halo CYBER CLOWNE, siapa penciptamu?"}
        ],
    },
    timeout=30,
)

data = res.json()
print(data["choices"][0]["message"]["content"])`,
    },
    build: {
      title: 'Kompilasi APK (Capacitor) & EXE/DMG (Tauri)',
      code: `# 1. Bangun bundel SPA produksi
npm run build

# 2. Android APK (Capacitor)
npx cap add android
npx cap sync android
npx cap open android   # Build -> Generate Signed APK di Android Studio

# 3. Windows (.exe/.msi) & macOS (.dmg/.app) via Tauri v2
npm install -D @tauri-apps/cli
npx tauri build        # Menghasilkan installer EXE/MSI (Windows) & DMG (macOS)`,
    },
  };

  return (
    <div className="max-w-6xl mx-auto w-full p-4 sm:p-6 lg:p-8 space-y-10">
      {/* Section 1: Original Model Catalog */}
      <section className="space-y-4">
        <div className="border-b border-neutral-800 pb-4">
          <h2 className="text-2xl font-bold text-white">Katalog Model CYBER CLOWNE</h2>
          <p className="text-xs sm:text-sm text-neutral-400 mt-1">
            Daftar model kecerdasan buatan orisinal CYBER CLOWNE beserta tarif Pay-As-You-Go dan kapasitas konteksnya.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {CYBER_MODELS.map((model) => (
            <div
              key={model.id}
              className="rounded-xl border border-neutral-800 bg-[#0c0c0c] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-white">{model.name}</h3>
                    <span className="text-[11px] font-mono text-neutral-500">
                      ID: {model.id}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-base font-bold font-mono tabular-nums text-white">
                      Rp {model.priceIdr}
                    </span>
                    <span className="block text-[10px] text-neutral-500">/ request</span>
                  </div>
                </div>
                <p className="text-xs text-neutral-400 leading-relaxed">{model.tagline}</p>
              </div>

              <div className="border-t border-neutral-800/80 pt-3 space-y-2 text-xs">
                <div className="flex justify-between text-neutral-300">
                  <span className="text-neutral-500">Kapasitas Konteks</span>
                  <span className="font-mono tabular-nums text-white">
                    {model.contextWindow}
                  </span>
                </div>
                <div className="flex justify-between text-neutral-300">
                  <span className="text-neutral-500">Karakteristik</span>
                  <span className="text-white">{model.latencyLabel}</span>
                </div>
                <div className="text-[11px] text-neutral-400 pt-1">
                  {model.capabilities.join(' · ')}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 2: Protected API Key Management */}
      <section className="space-y-4">
        <div className="border-b border-neutral-800 pb-4">
          <h2 className="text-xl font-bold text-white">Manajemen API Key Terproteksi</h2>
          <p className="text-xs sm:text-sm text-neutral-400 mt-1">
            Kunci API berformat <code className="font-mono text-white">sk-cc-live-...</code> ditampilkan penuh satu kali saat dibuat, lalu disensor permanen.
          </p>
        </div>

        {!user.hasToppedUp ? (
          <div className="rounded-xl border border-neutral-700 bg-[#0d0d0d] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="h-11 w-11 rounded-lg border border-neutral-700 bg-black flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5 text-white" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-white">
                  Pembuat API Key Terkunci
                </h3>
                <p className="text-xs text-neutral-400 max-w-xl leading-relaxed">
                  Demi keamanan sistem dan pencegahan penyalahgunaan otomatis, fitur penerbitan API Key eksternal terbuka setelah Anda melakukan pengisian saldo pertama kali.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onNavigateTopUp}
              className="min-h-[44px] px-5 rounded-lg bg-white text-black font-semibold text-xs flex items-center justify-center gap-2 hover:bg-neutral-200 whitespace-nowrap shrink-0"
            >
              <Wallet className="w-4 h-4" />
              <span>Isi Saldo Pertama</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* One-Time Key Reveal Modal/Banner */}
            {oneTimeKey && (
              <div className="rounded-xl border border-white bg-[#141414] p-5 space-y-3">
                <div className="flex items-start gap-2.5 text-amber-300 text-xs">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Simpan API Key ini sekarang! Kunci penuh hanya ditampilkan{' '}
                    <strong className="text-white">SATU KALI</strong> dan tidak dapat dilihat kembali setelah Anda menutup pemberitahuan ini.
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <code className="flex-1 rounded-lg border border-neutral-700 bg-black px-3.5 py-2.5 font-mono text-xs sm:text-sm text-white break-all">
                    {oneTimeKey}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText(oneTimeKey, 'one-time')}
                    className="min-h-[42px] px-4 rounded-lg bg-white text-black font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-neutral-200 shrink-0"
                  >
                    {copiedId === 'one-time' ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Disalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Salin Kunci</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOneTimeKey(null)}
                    className="min-h-[42px] px-3.5 rounded-lg border border-neutral-700 text-xs text-neutral-300 hover:text-white shrink-0"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            )}

            {/* Create Key Form */}
            <form
              onSubmit={handleCreateKey}
              className="rounded-xl border border-neutral-800 bg-[#0b0b0b] p-4 flex flex-col sm:flex-row gap-3"
            >
              <input
                type="text"
                value={newKeyName}
                onChange={(e) => setNewKeyName(e.target.value)}
                placeholder="Nama kunci (contoh: n8n Production Workflow)"
                required
                className="flex-1 min-h-[44px] rounded-lg border border-neutral-800 bg-[#050505] px-3.5 text-sm text-white placeholder:text-neutral-600 focus:border-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={creating || newKeyName.trim().length < 2}
                className="min-h-[44px] px-5 rounded-lg bg-white text-black font-semibold text-xs flex items-center justify-center gap-2 hover:bg-neutral-200 disabled:opacity-35 whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>{creating ? 'Menerbitkan...' : 'Buat API Key Baru'}</span>
              </button>
            </form>

            {keyError && (
              <div className="rounded-lg border border-red-500/40 bg-red-950/30 px-3.5 py-2 text-xs text-red-200">
                {keyError}
              </div>
            )}

            {/* Key Table */}
            <div className="rounded-xl border border-neutral-800 bg-[#0b0b0b] overflow-hidden">
              {loadingKeys ? (
                <div className="p-6 text-xs text-neutral-500">Memuat daftar API Key...</div>
              ) : keys.length === 0 ? (
                <div className="p-6 text-xs text-neutral-400">
                  Belum ada API Key. Buat kunci pertama Anda untuk integrasi eksternal.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-neutral-800 bg-[#080808] text-neutral-400">
                      <tr>
                        <th className="py-3 px-4 font-medium">Nama</th>
                        <th className="py-3 px-4 font-medium">Kunci (Disensor)</th>
                        <th className="py-3 px-4 font-medium text-right">Permintaan</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-800/70">
                      {keys.map((k) => (
                        <tr key={k.id} className="hover:bg-[#111111]">
                          <td className="py-3 px-4 font-medium text-white">{k.name}</td>
                          <td className="py-3 px-4 font-mono text-neutral-300">
                            <span className="inline-flex items-center gap-1.5">
                              <KeyRound className="w-3.5 h-3.5 text-neutral-500" />
                              {k.maskedKey}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums text-right text-neutral-300">
                            {k.requestCount}
                          </td>
                          <td className="py-3 px-4">
                            <span className={k.revoked ? 'text-red-400' : 'text-white'}>
                              {k.revoked ? 'Dicabut' : 'Aktif'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            {!k.revoked && (
                              <button
                                type="button"
                                onClick={() => handleRevoke(k.id)}
                                className="inline-flex items-center gap-1 text-neutral-400 hover:text-red-400 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Cabut</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Section 3: Integration Documentation */}
      <section className="space-y-4">
        <div className="border-b border-neutral-800 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Code2 className="w-5 h-5" />
              <span>Dokumentasi Integrasi API & Build Native</span>
            </h2>
            <p className="text-xs sm:text-sm text-neutral-400 mt-1">
              Contoh siap salin untuk menyambungkan API CYBER CLOWNE ke aplikasi eksternal, n8n, serta build Android/Desktop.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 p-1 rounded-lg bg-[#0b0b0b] border border-neutral-800 w-fit">
          {(
            [
              { id: 'n8n', label: 'n8n Node' },
              { id: 'curl', label: 'cURL' },
              { id: 'node', label: 'Node.js' },
              { id: 'python', label: 'Python' },
              { id: 'build', label: 'APK / EXE / DMG' },
            ] as Array<{ id: DocTab; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setDocTab(tab.id)}
              className={`min-h-[38px] px-3.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                docTab === tab.id
                  ? 'bg-white text-black'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="rounded-xl border border-neutral-800 bg-[#0a0a0a] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-800 bg-[#0e0e0e]">
            <span className="text-xs font-semibold text-white">
              {docSnippets[docTab].title}
            </span>
            <button
              type="button"
              onClick={() => copyText(docSnippets[docTab].code, `doc-${docTab}`)}
              className="min-h-[34px] px-3 rounded-md border border-neutral-700 text-xs text-neutral-200 hover:border-white flex items-center gap-1.5 whitespace-nowrap"
            >
              {copiedId === `doc-${docTab}` ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Disalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Salin Kode</span>
                </>
              )}
            </button>
          </div>
          <pre className="p-4 sm:p-5 overflow-x-auto text-xs font-mono text-neutral-200 leading-relaxed">
            <code>{docSnippets[docTab].code}</code>
          </pre>
        </div>
      </section>
    </div>
  );
};
