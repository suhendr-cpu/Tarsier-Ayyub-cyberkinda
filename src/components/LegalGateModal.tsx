import React, { useRef, useState } from 'react';
import { ShieldAlert, Check, ScrollText } from 'lucide-react';
import { CyberClowneLogo } from './CyberClowneLogo';
import type { UserProfile } from '../types';

interface LegalGateModalProps {
  token: string;
  user: UserProfile;
  onAccepted: (updatedUser: UserProfile) => void;
  onLogout: () => void;
}

export const LegalGateModal: React.FC<LegalGateModalProps> = ({
  token,
  user,
  onAccepted,
  onLogout,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [hasScrolledToBottom, setHasScrolledToBottom] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [agreedCheckbox, setAgreedCheckbox] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 0) {
      setScrollProgress(100);
      setHasScrolledToBottom(true);
      return;
    }
    const pct = Math.min(100, Math.round((el.scrollTop / maxScroll) * 100));
    setScrollProgress(pct);
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 16) {
      setHasScrolledToBottom(true);
    }
  };

  const handleConfirm = async () => {
    if (!hasScrolledToBottom || !agreedCheckbox || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/accept-legal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          scrolledToBottom: true,
          agreedCheckbox: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal mencatat persetujuan hukum.');
        setSubmitting(false);
        return;
      }
      onAccepted(data.user);
    } catch {
      setError('Gagal menghubungi server CYBER CLOWNE.');
      setSubmitting(false);
    }
  };

  const canEnter = hasScrolledToBottom && agreedCheckbox && !submitting;

  return (
    <div className="fixed inset-0 z-30 bg-[#050505] text-white flex flex-col">
      {/* Header */}
      <header className="border-b border-neutral-800 bg-[#0a0a0a] px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <CyberClowneLogo size={36} />
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold tracking-wider truncate">
              CYBER CLOWNE — Gerbang Persetujuan Hukum
            </h1>
            <p className="text-xs text-neutral-400 truncate">
              Akun: {user.email}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="min-h-[40px] px-3.5 rounded-lg border border-neutral-700 text-xs font-medium text-neutral-300 hover:text-white hover:border-white transition-colors whitespace-nowrap shrink-0"
        >
          Keluar
        </button>
      </header>

      {/* Scrollable Legal Document */}
      <main className="flex-1 overflow-hidden flex flex-col max-w-4xl w-full mx-auto px-4 sm:px-8 py-5 pb-24 md:pb-6 gap-4">
        <div className="flex items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 text-neutral-300">
            <ScrollText className="w-4 h-4 shrink-0" />
            <span>
              {hasScrolledToBottom
                ? 'Dokumen telah dibaca hingga baris akhir.'
                : 'Gulir dokumen hingga baris paling bawah untuk membuka tombol persetujuan.'}
            </span>
          </div>
          <span className="font-mono tabular-nums text-neutral-400 shrink-0">
            {scrollProgress}%
          </span>
        </div>

        <div className="w-full h-1 bg-neutral-900 rounded-full overflow-hidden">
          <div
            className="h-full bg-white transition-all duration-150"
            style={{ width: `${scrollProgress}%` }}
          />
        </div>

        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto rounded-xl border border-neutral-800 bg-[#0b0b0b] p-5 sm:p-8 space-y-6 text-sm text-neutral-300 leading-relaxed"
        >
          <div className="space-y-2 border-b border-neutral-800 pb-4">
            <h2 className="text-lg sm:text-xl font-bold text-white">
              Syarat Layanan (Terms of Service) & Kebijakan Privasi (Privacy Policy) CYBER CLOWNE
            </h2>
            <p className="text-xs text-neutral-400">
              Berlaku Efektif: 2026 · Pengelola Resmi: AYYUB KENDA PRATAMA bersama CYBER CLOWNE SKULL & TARSIER DECK
            </p>
          </div>

          <section className="space-y-2">
            <h3 className="text-base font-semibold text-white">
              1. Definisi Platform & Hak Kekayaan Intelektual
            </h3>
            <p>
              CYBER CLOWNE adalah platform layanan kecerdasan buatan dan antarmuka API
              lintas platform yang dirancang, dibangun, dan dikelola secara eksklusif oleh{' '}
              <strong className="text-white">AYYUB KENDA PRATAMA</strong> bersama tim dan
              komunitas <strong className="text-white">CYBER CLOWNE SKULL</strong> serta{' '}
              <strong className="text-white">TARSIER DECK</strong>. Seluruh merek dagang,
              identitas model (Clowne-Fast, Clowne-Core v1, Clowne-Code Pro), logo
              tengkorak sirkuit, kode sumber antarmuka, dan dokumentasi API dilindungi oleh
              hukum hak cipta yang berlaku.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="text-base font-semibold text-white">
              2. Larangan Penyalahgunaan Layanan (Acceptable Use Policy)
            </h3>
            <p>
              Pengguna dilarang keras memanfaatkan layanan AI Tester, Playground, maupun API
              eksternal CYBER CLOWNE untuk aktivitas ilegal atau merugikan pihak lain,
              termasuk namun tidak terbatas pada:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-neutral-400">
              <li>Pembuatan perangkat lunak berbahaya (malware, ransomware, exploit kit) atau serangan siber.</li>
              <li>Penipuan daring (phishing), rekayasa sosial ilegal, spam otomatis, atau disinformasi terstruktur.</li>
              <li>Konten eksploitasi, kekerasan ekstrem, pelanggaran privasi pihak ketiga, atau pelanggaran hak cipta.</li>
              <li>Automasi beban berlebih yang mengganggu stabilitas server CYBER CLOWNE.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="text-base font-semibold text-white">
              3. Larangan Reverse-Engineering, Scraping, & Bypass Sistem
            </h3>
            <p>
              Pengguna dilarang keras melakukan rekayasa balik (reverse-engineering),
              dekompilasi, pembongkaran sistem token sesi terenkripsi, manipulasi payload
              transaksi, pemalsuan kuota AI Tester gratis, atau upaya menerobos pembatasan
              kecepatan permintaan (rate-limiting) dan gerbang keamanan API Key. Setiap
              indikasi bypass sistem akan mengakibatkan pembekuan akun serta pencabutan
              seluruh kunci API aktif secara permanen tanpa kompensasi.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="text-base font-semibold text-white">
              4. Kebijakan Saldo Kredit, Tarif Model, & Non-Refundable
            </h3>
            <p>
              Sistem pembayaran CYBER CLOWNE menggunakan mekanisme prabayar murni
              (Pay-As-You-Go) dalam mata uang Rupiah (IDR) tanpa ikatan langganan bulanan.
              Pengguna baru memperoleh 3 kali jatah pesan AI Tester gratis (maksimal 150
              kata per balasan). Setelah saldo diisi melalui QRIS, GoPay, DANA, Saldo
              Google Play, atau PayPal:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-neutral-400">
              <li>Seluruh saldo kredit yang telah dibayarkan maupun saldo bonus bersifat <strong className="text-white">FINAL dan NON-REFUNDABLE</strong> (tidak dapat diuangkan kembali atau dipindahtangankan ke akun lain).</li>
              <li>Pemotongan saldo berlaku otomatis per permintaan AI yang berhasil diproses: Clowne-Fast (Rp 25), Clowne-Core v1 (Rp 50), dan Clowne-Code Pro (Rp 150).</li>
              <li>Pemilik API Key bertanggung jawab penuh atas kerahasiaan kunci <code className="font-mono text-white">sk-cc-live-...</code> yang diterbitkan satu kali.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="text-base font-semibold text-white">
              5. Kebijakan Privasi & Izin Perangkat Native
            </h3>
            <p>
              CYBER CLOWNE menerapkan enkripsi sesi terautentikasi (AES-256-GCM) dan
              hashing kata sandi kriptografis (scrypt). Akses perangkat native seperti
              Kamera, Mikrofon, File/Dokumen, Lokasi GPS, dan Notifikasi hanya dipicu
              ketika Anda secara sadar menekan tombol fitur terkait dan hanya digunakan
              untuk memproses permintaan AI yang Anda kirimkan. Kami tidak menjual data
              pribadi, koordinat lokasi, maupun berkas unggahan Anda kepada pihak ketiga.
            </p>
          </section>

          <section className="space-y-2 pt-2 border-t border-neutral-800">
            <h3 className="text-base font-semibold text-white">
              6. Pernyataan Persetujuan Akhir
            </h3>
            <p className="text-neutral-300">
              Dengan menggulir hingga akhir dokumen ini dan mencentang kotak persetujuan di
              bawah, Anda menyatakan tunduk secara sah pada seluruh Syarat Layanan dan
              Kebijakan Privasi CYBER CLOWNE.
            </p>
            <p className="text-xs font-mono text-neutral-500 pt-2">
              --- AKHIR DOKUMEN HUKUM CYBER CLOWNE ---
            </p>
          </section>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-950/30 px-4 py-2.5 text-xs text-red-200 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Agreement Controls */}
        <div className="rounded-xl border border-neutral-800 bg-[#0d0d0d] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={agreedCheckbox}
              onChange={(e) => setAgreedCheckbox(e.target.checked)}
              className="mt-0.5 h-5 w-5 rounded border-neutral-600 bg-black accent-white cursor-pointer shrink-0"
            />
            <span className="text-xs sm:text-sm text-neutral-200 leading-snug">
              Saya telah membaca hingga baris paling bawah, memahami, dan menyetujui
              Syarat Layanan serta Kebijakan Privasi CYBER CLOWNE.
            </span>
          </label>

          <button
            type="button"
            disabled={!canEnter}
            onClick={handleConfirm}
            className="min-h-[46px] px-6 rounded-lg bg-white text-black font-semibold text-sm flex items-center justify-center gap-2 transition-opacity hover:bg-neutral-200 disabled:opacity-30 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
          >
            <Check className="w-4 h-4" />
            <span>{submitting ? 'Memproses...' : 'Setuju & Masuk'}</span>
          </button>
        </div>
      </main>
    </div>
  );
};
