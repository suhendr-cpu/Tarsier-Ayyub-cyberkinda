import React, { useState } from 'react';
import {
  Bell,
  Save,
  CheckCircle2,
  Smartphone,
  Monitor,
  Shield,
  Lock,
  Unlock,
  Ticket,
  Copy,
  Check,
  ToggleLeft,
  ToggleRight,
  KeyRound,
} from 'lucide-react';
import { CyberClowneLogo } from './CyberClowneLogo';
import type { PublicSettings, UserProfile, VoucherRecord } from '../types';

interface AboutSettingsViewProps {
  token: string;
  user: UserProfile;
  settings: PublicSettings;
  onSettingsUpdate: (settings: PublicSettings) => void;
  onNotify: (
    title: string,
    message: string,
    level: 'info' | 'warning' | 'success' | 'alert'
  ) => void;
}

export const AboutSettingsView: React.FC<AboutSettingsViewProps> = ({
  token,
  user,
  settings,
  onSettingsUpdate,
  onNotify,
}) => {
  const [waNumber, setWaNumber] = useState(settings.whatsappNumber);
  const [waMessage, setWaMessage] = useState(settings.whatsappMessage);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [notifStatus, setNotifStatus] = useState<string>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission;
  });

  // Secret Developer / Admin Panel States
  const [adminDrawerOpen, setAdminDrawerOpen] = useState(false);
  const [pinConfigured, setPinConfigured] = useState<boolean | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminAuthLoading, setAdminAuthLoading] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);

  // Admin Voucher Generator & Payment Switch States
  const [vouchers, setVouchers] = useState<VoucherRecord[]>([]);
  const [voucherAmountStr, setVoucherAmountStr] = useState('15000');
  const [includeBonus, setIncludeBonus] = useState(true);
  const [generatingVoucher, setGeneratingVoucher] = useState(false);
  const [latestVoucher, setLatestVoucher] = useState<VoucherRecord | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [togglingPayment, setTogglingPayment] = useState(false);

  const handleSaveWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(null);
    setSaving(true);
    try {
      const res = await fetch('/api/settings/whatsapp', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          whatsappNumber: waNumber,
          whatsappMessage: waMessage,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal menyimpan nomor WhatsApp.');
        setSaving(false);
        return;
      }
      onSettingsUpdate(data);
      setWaNumber(data.whatsappNumber);
      setWaMessage(data.whatsappMessage);
      setSavedNotice('Pengaturan WhatsApp Customer Service berhasil diperbarui.');
      onNotify(
        'Pengaturan Disimpan',
        `Nomor CS WhatsApp aktif kini mengarah ke +${data.whatsappNumber}.`,
        'success'
      );
    } catch {
      setError('Gagal menghubungi server CYBER CLOWNE.');
    } finally {
      setSaving(false);
    }
  };

  const requestSystemNotifications = async () => {
    if (!('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setNotifStatus(perm);
    if (perm === 'granted') {
      onNotify(
        'Notifikasi Aktif',
        'Anda akan menerima pemberitahuan saat saldo menipis, kuota tester hampir habis, dan top-up berhasil.',
        'success'
      );
    }
  };

  const openAdminGate = async () => {
    const nextState = !adminDrawerOpen;
    setAdminDrawerOpen(nextState);
    if (!nextState || pinConfigured !== null) return;
    try {
      const res = await fetch('/api/admin/status', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setPinConfigured(Boolean(data.pinConfigured));
      }
    } catch {
      setAdminError('Gagal memeriksa status PIN Admin.');
    }
  };

  const loadAdminVouchers = async (aToken: string) => {
    const res = await fetch('/api/admin/vouchers', {
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Admin-Token': aToken,
      },
    });
    if (res.ok) {
      const data = await res.json();
      setVouchers(data.vouchers || []);
      onSettingsUpdate({
        ...settings,
        autoPaymentEnabled: Boolean(data.autoPaymentEnabled),
      });
    }
  };

  const handleAdminPinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim() || adminAuthLoading) return;
    setAdminError(null);
    setAdminAuthLoading(true);
    try {
      const endpoint = pinConfigured ? '/api/admin/verify' : '/api/admin/claim-pin';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ pin: pinInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminError(data.error || 'Gagal memverifikasi PIN Admin.');
        setAdminAuthLoading(false);
        return;
      }

      setAdminToken(data.adminToken);
      setPinConfigured(true);
      setPinInput('');
      await loadAdminVouchers(data.adminToken);
    } catch {
      setAdminError('Gagal menghubungi server verifikasi Admin.');
    } finally {
      setAdminAuthLoading(false);
    }
  };

  const handleGenerateVoucher = async (presetAmount?: number) => {
    if (!adminToken || generatingVoucher) return;
    const amountIdr =
      presetAmount ?? Math.floor(Number(voucherAmountStr.replace(/\D/g, '')));
    if (!Number.isFinite(amountIdr) || amountIdr < 10_000) {
      setAdminError('Nominal voucher minimal Rp 10.000.');
      return;
    }
    setAdminError(null);
    setGeneratingVoucher(true);
    try {
      const res = await fetch('/api/admin/vouchers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Admin-Token': adminToken,
        },
        body: JSON.stringify({ amountIdr, includeBonus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminError(data.error || 'Gagal membuat kode voucher.');
        setGeneratingVoucher(false);
        return;
      }
      setLatestVoucher(data.voucher);
      setVouchers((prev) => [data.voucher, ...prev]);
    } catch {
      setAdminError('Gagal membuat voucher baru.');
    } finally {
      setGeneratingVoucher(false);
    }
  };

  const handleTogglePaymentMode = async () => {
    if (!adminToken || togglingPayment) return;
    const nextValue = !settings.autoPaymentEnabled;
    setTogglingPayment(true);
    setAdminError(null);
    try {
      const res = await fetch('/api/admin/payment-mode', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Admin-Token': adminToken,
        },
        body: JSON.stringify({ autoPaymentEnabled: nextValue }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminError(data.error || 'Gagal mengganti mode pembayaran.');
        setTogglingPayment(false);
        return;
      }
      onSettingsUpdate(data.settings);
      onNotify(
        'Mode Pembayaran Diperbarui',
        nextValue
          ? 'Payment Gateway Otomatis kini AKTIF di halaman Top-Up.'
          : 'Sistem dialihkan ke mode Voucher Manual WA (Payment Gateway dalam Pemeliharaan).',
        'info'
      );
    } catch {
      setAdminError('Koneksi gagal saat mengubah sakelar mode pembayaran.');
    } finally {
      setTogglingPayment(false);
    }
  };

  const copyVoucherCode = async (v: VoucherRecord, withMessage = false) => {
    const total = v.amountIdr + v.bonusIdr;
    const text = withMessage
      ? `Berikut Kode Voucher CYBER CLOWNE Anda senilai Rp ${total.toLocaleString('id-ID')}:\n\nKode: ${v.code}\n\nSilakan masukkan kode di menu Isi Ulang Saldo (Top-Up) -> Klaim Saldo (Redeem). Kode berlaku 1x pakai.`
      : v.code;
    await navigator.clipboard.writeText(text);
    setCopiedCode(`${v.id}-${withMessage ? 'msg' : 'code'}`);
    window.setTimeout(() => setCopiedCode(null), 1800);
  };

  return (
    <div className="max-w-5xl mx-auto w-full p-4 sm:p-6 lg:p-8 space-y-8">
      {/* About Identity Hero */}
      <section className="rounded-xl border border-neutral-800 bg-[#0b0b0b] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-6">
          <CyberClowneLogo size={88} />
          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-wide text-white">
              CYBER CLOWNE
            </h2>
            <p className="text-sm text-neutral-300 leading-relaxed max-w-2xl">
              Aplikasi dan kecerdasan buatan 100% orisinal yang diciptakan dan dikembangkan oleh{' '}
              <strong className="text-white">AYYUB KENDA PRATAMA</strong> bersama tim dan
              komunitas <strong className="text-white">CYBER CLOWNE SKULL</strong> dan{' '}
              <strong className="text-white">TARSIER DECK</strong>.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-neutral-800">
          <div className="space-y-1">
            <span className="text-xs text-neutral-500 block">Pengembang Utama</span>
            <span className="text-sm font-semibold text-white">AYYUB KENDA PRATAMA</span>
          </div>
          <div className="space-y-1">
            <span className="text-xs text-neutral-500 block">Tim & Komunitas Inti</span>
            <span className="text-sm font-semibold text-white">
              CYBER CLOWNE SKULL · TARSIER DECK
            </span>
          </div>
          <div className="space-y-1">
            <span className="text-xs text-neutral-500 block">Akun Aktif</span>
            <span className="text-sm font-mono text-white truncate block">{user.email}</span>
          </div>
        </div>
      </section>

      {/* Cross-Platform Readiness */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-neutral-800 bg-[#0b0b0b] p-5 space-y-2">
          <div className="flex items-center gap-2 text-white font-semibold text-sm">
            <Smartphone className="w-4 h-4" />
            <span>Android (APK via Capacitor)</span>
          </div>
          <p className="text-xs text-neutral-400 leading-relaxed">
            Konfigurasi <code className="font-mono text-neutral-200">capacitor.config.ts</code> siap untuk sinkronisasi proyek Android Studio dan izin Kamera, Mikrofon, serta GPS.
          </p>
        </div>

        <div className="rounded-xl border border-neutral-800 bg-[#0b0b0b] p-5 space-y-2">
          <div className="flex items-center gap-2 text-white font-semibold text-sm">
            <Monitor className="w-4 h-4" />
            <span>Windows & macOS (EXE / DMG)</span>
          </div>
          <p className="text-xs text-neutral-400 leading-relaxed">
            Konfigurasi <code className="font-mono text-neutral-200">src-tauri/tauri.conf.json</code> siap dikompilasi menjadi paket installer NSIS/MSI (Windows) dan DMG (macOS).
          </p>
        </div>

        <div className="rounded-xl border border-neutral-800 bg-[#0b0b0b] p-5 space-y-2">
          <div className="flex items-center gap-2 text-white font-semibold text-sm">
            <Shield className="w-4 h-4" />
            <span>Proteksi & Enkripsi Sesi</span>
          </div>
          <p className="text-xs text-neutral-400 leading-relaxed">
            Menggunakan AES-256-GCM session token, hashing scrypt, pembatasan kecepatan permintaan, dan validasi saldo di server.
          </p>
        </div>
      </section>

      {/* Developer WhatsApp CS Settings */}
      <section className="rounded-xl border border-neutral-800 bg-[#0b0b0b] p-6 space-y-5">
        <div className="space-y-1 border-b border-neutral-800 pb-4">
          <h3 className="text-base font-bold text-white">
            Pengaturan Customer Service WhatsApp (Developer)
          </h3>
          <p className="text-xs text-neutral-400">
            Ubah nomor tujuan dan pesan pembuka otomatis untuk tombol WhatsApp melayang dan pemesanan voucher di halaman Top-Up.
          </p>
        </div>

        <form onSubmit={handleSaveWhatsApp} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="wa-number-input"
                className="block text-xs font-medium text-neutral-300"
              >
                Nomor WhatsApp (Format Internasional tanpa +)
              </label>
              <input
                id="wa-number-input"
                type="text"
                value={waNumber}
                onChange={(e) => setWaNumber(e.target.value)}
                placeholder="6285776540859"
                required
                className="w-full min-h-[44px] rounded-lg border border-neutral-800 bg-[#050505] px-3.5 text-sm font-mono text-white focus:border-white focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="wa-msg-input"
                className="block text-xs font-medium text-neutral-300"
              >
                Pesan Pembuka Otomatis
              </label>
              <input
                id="wa-msg-input"
                type="text"
                value={waMessage}
                onChange={(e) => setWaMessage(e.target.value)}
                placeholder="Halo Customer Service CYBER CLOWNE..."
                required
                className="w-full min-h-[44px] rounded-lg border border-neutral-800 bg-[#050505] px-3.5 text-sm text-white focus:border-white focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-950/30 px-3.5 py-2 text-xs text-red-200">
              {error}
            </div>
          )}

          {savedNotice && (
            <div className="rounded-lg border border-white/30 bg-[#141414] px-3.5 py-2 text-xs text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs font-mono text-neutral-500">
              Tautan aktif: https://wa.me/{waNumber.replace(/\D/g, '')}
            </span>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 rounded-lg bg-white text-black font-semibold text-xs flex items-center gap-2 hover:bg-neutral-200 disabled:opacity-40"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Nomor WhatsApp'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Push Notification Controls */}
      <section className="rounded-xl border border-neutral-800 bg-[#0b0b0b] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Bell className="w-4 h-4" />
            <span>Izin Notifikasi Perangkat (Push Alert)</span>
          </h3>
          <p className="text-xs text-neutral-400">
            Status saat ini:{' '}
            <span className="font-mono text-white">
              {notifStatus === 'granted'
                ? 'Diizinkan'
                : notifStatus === 'denied'
                ? 'Diblokir oleh Browser/Perangkat'
                : notifStatus === 'unsupported'
                ? 'Tidak Didukung'
                : 'Belum Diaktifkan'}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={requestSystemNotifications}
          className="min-h-[44px] px-5 rounded-lg border border-neutral-700 bg-[#050505] text-xs font-semibold text-white hover:border-white transition-colors whitespace-nowrap shrink-0"
        >
          {notifStatus === 'granted' ? 'Kirim Notifikasi Uji' : 'Aktifkan Notifikasi Push'}
        </button>
      </section>

      {/* Secret Developer / Admin Panel Trigger (Discreet Footer Control) */}
      <section className="pt-2 space-y-4">
        <div className="flex items-center justify-between border-t border-neutral-900 pt-4">
          <span className="text-xs text-neutral-600">
            CYBER CLOWNE · AYYUB KENDA PRATAMA
          </span>
          <button
            type="button"
            onClick={openAdminGate}
            className="min-h-[38px] px-3.5 rounded-lg border border-neutral-800 bg-[#080808] text-xs text-neutral-400 hover:text-white hover:border-neutral-600 flex items-center gap-2 transition-colors"
          >
            {adminToken ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            <span>Panel Rahasia Developer / Admin</span>
          </button>
        </div>

        {adminDrawerOpen && (
          <div className="rounded-xl border border-neutral-700 bg-[#0b0b0b] p-5 sm:p-6 space-y-6">
            {!adminToken ? (
              <form onSubmit={handleAdminPinSubmit} className="space-y-4 max-w-md">
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <KeyRound className="w-4 h-4" />
                    <span>
                      {pinConfigured === false
                        ? 'Tetapkan PIN Admin Pertama Kali'
                        : 'Otorisasi Panel Rahasia Admin'}
                    </span>
                  </h3>
                  <p className="text-xs text-neutral-400 leading-relaxed">
                    {pinConfigured === false
                      ? 'Belum ada PIN Admin yang dikunci. Tetapkan PIN rahasia Anda (misalnya 6 digit seperti 202699) untuk mengaktifkan Generator Voucher dan Sakelar Payment Gateway.'
                      : 'Masukkan PIN Admin rahasia untuk membuka Generator Kode Voucher dan Sakelar Mode Pembayaran.'}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="password"
                    value={pinInput}
                    onChange={(e) => {
                      setPinInput(e.target.value);
                      setAdminError(null);
                    }}
                    placeholder={
                      pinConfigured === false
                        ? 'Buat PIN Admin baru (min 4 karakter)'
                        : 'Masukkan PIN Admin'
                    }
                    required
                    className="flex-1 min-h-[44px] rounded-lg border border-neutral-700 bg-[#050505] px-3.5 text-sm font-mono text-white focus:border-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={adminAuthLoading || pinInput.trim().length < 4}
                    className="min-h-[44px] px-5 rounded-lg bg-white text-black font-semibold text-xs hover:bg-neutral-200 disabled:opacity-35 whitespace-nowrap shrink-0"
                  >
                    {adminAuthLoading
                      ? 'Memproses...'
                      : pinConfigured === false
                      ? 'Kunci & Buka Panel'
                      : 'Buka Panel Admin'}
                  </button>
                </div>

                {adminError && (
                  <div className="rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-xs text-red-200">
                    {adminError}
                  </div>
                )}
              </form>
            ) : (
              <div className="space-y-8">
                {/* Admin Panel Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800 pb-4">
                  <div className="space-y-0.5">
                    <h3 className="text-base font-bold text-white">
                      Panel Rahasia Developer — Ayyub Kenda Pratama
                    </h3>
                    <p className="text-xs text-neutral-400">
                      Kelola kode voucher sekali pakai dan sakelar aktivasi Payment Gateway otomatis.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAdminToken(null)}
                    className="min-h-[38px] px-3.5 rounded-lg border border-neutral-700 text-xs text-neutral-300 hover:text-white"
                  >
                    Kunci Panel
                  </button>
                </div>

                {adminError && (
                  <div className="rounded-lg border border-red-500/40 bg-red-950/30 px-3.5 py-2 text-xs text-red-200">
                    {adminError}
                  </div>
                )}

                {/* 1. Payment Mode Switch (Voucher Manual WA <-> Payment Gateway Otomatis) */}
                <div className="rounded-xl border border-neutral-800 bg-[#070707] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-sm font-bold text-white">
                      Sakelar Mode Pembayaran Top-Up
                    </div>
                    <p className="text-xs text-neutral-400 leading-relaxed">
                      Mode aktif saat ini:{' '}
                      <span className="font-semibold text-white">
                        {settings.autoPaymentEnabled
                          ? 'Payment Gateway Otomatis (AKTIF)'
                          : 'Voucher Manual WA (Payment Gateway: Pemeliharaan)'}
                      </span>
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={togglingPayment}
                    onClick={handleTogglePaymentMode}
                    className={`min-h-[46px] px-5 rounded-lg border text-xs font-bold flex items-center gap-2.5 transition-colors whitespace-nowrap shrink-0 ${
                      settings.autoPaymentEnabled
                        ? 'border-white bg-white text-black'
                        : 'border-neutral-600 bg-[#121212] text-white hover:border-white'
                    }`}
                  >
                    {settings.autoPaymentEnabled ? (
                      <>
                        <ToggleRight className="w-5 h-5" />
                        <span>Gateway Otomatis: ON</span>
                      </>
                    ) : (
                      <>
                        <ToggleLeft className="w-5 h-5" />
                        <span>Voucher Manual WA: ON</span>
                      </>
                    )}
                  </button>
                </div>

                {/* 2. Single-Use Voucher Generator */}
                <div className="space-y-4">
                  <div className="space-y-1">
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <Ticket className="w-4 h-4" />
                      <span>Generator Kode Voucher Sekali Pakai</span>
                    </h4>
                    <p className="text-xs text-neutral-400">
                      Buat kode unik satu klik untuk dikirim ke pembeli di WhatsApp. Setiap kode langsung hangus begitu diklaim satu kali.
                    </p>
                  </div>

                  {/* Quick 1-Click Presets */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {[15_000, 50_000, 100_000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        disabled={generatingVoucher}
                        onClick={() => handleGenerateVoucher(amt)}
                        className="min-h-[48px] rounded-lg border border-neutral-700 bg-[#121212] px-4 py-2.5 text-left hover:border-white transition-colors disabled:opacity-40"
                      >
                        <span className="block text-[11px] text-neutral-400">
                          Buat Voucher 1-Klik
                        </span>
                        <span className="text-sm font-bold font-mono tabular-nums text-white">
                          Rp {amt.toLocaleString('id-ID')}
                        </span>
                      </button>
                    ))}
                  </div>

                  {/* Custom Nominal Generator */}
                  <div className="rounded-xl border border-neutral-800 bg-[#070707] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono text-neutral-400">Rp</span>
                        <input
                          type="number"
                          min={10000}
                          step={1000}
                          value={voucherAmountStr}
                          onChange={(e) => setVoucherAmountStr(e.target.value)}
                          aria-label="Nominal voucher bebas admin"
                          className="w-36 min-h-[42px] rounded-lg border border-neutral-700 bg-[#050505] px-3 text-sm font-mono tabular-nums text-white focus:border-white focus:outline-none"
                        />
                      </div>

                      <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={includeBonus}
                          onChange={(e) => setIncludeBonus(e.target.checked)}
                          className="h-4 w-4 accent-white"
                        />
                        <span>Ikutkan Bonus Paket (+2K / +10K)</span>
                      </label>
                    </div>

                    <button
                      type="button"
                      disabled={generatingVoucher}
                      onClick={() => handleGenerateVoucher()}
                      className="min-h-[44px] px-5 rounded-lg bg-white text-black font-semibold text-xs hover:bg-neutral-200 disabled:opacity-40 whitespace-nowrap shrink-0"
                    >
                      {generatingVoucher ? 'Membuat...' : 'Buat Voucher Nominal Bebas'}
                    </button>
                  </div>

                  {/* Newly Generated Voucher Highlight */}
                  {latestVoucher && (
                    <div className="rounded-xl border border-white/50 bg-[#141414] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white">
                          Voucher Baru Siap Dikirim ke Pembeli
                        </span>
                        <span className="text-xs font-mono tabular-nums text-neutral-300">
                          Total Nilai: Rp{' '}
                          {(latestVoucher.amountIdr + latestVoucher.bonusIdr).toLocaleString(
                            'id-ID'
                          )}
                        </span>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <code className="flex-1 rounded-lg border border-neutral-700 bg-black px-3.5 py-2.5 font-mono text-sm text-white tracking-wider">
                          {latestVoucher.code}
                        </code>
                        <button
                          type="button"
                          onClick={() => copyVoucherCode(latestVoucher, false)}
                          className="min-h-[42px] px-4 rounded-lg border border-neutral-700 text-xs text-white hover:border-white flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          {copiedCode === `${latestVoucher.id}-code` ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Kode Disalin</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Salin Kode</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => copyVoucherCode(latestVoucher, true)}
                          className="min-h-[42px] px-4 rounded-lg bg-white text-black font-semibold text-xs hover:bg-neutral-200 flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          {copiedCode === `${latestVoucher.id}-msg` ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Format WA Disalin</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Salin Pesan WA</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Voucher Ledger */}
                  <div className="rounded-xl border border-neutral-800 bg-[#070707] overflow-hidden">
                    {vouchers.length === 0 ? (
                      <div className="p-5 text-xs text-neutral-500">
                        Belum ada kode voucher yang dibuat.
                      </div>
                    ) : (
                      <div className="overflow-x-auto max-h-72">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-neutral-800 bg-[#0a0a0a] text-neutral-400">
                            <tr>
                              <th className="py-2.5 px-4 font-medium">Kode</th>
                              <th className="py-2.5 px-4 font-medium text-right">Nilai Total</th>
                              <th className="py-2.5 px-4 font-medium">Status</th>
                              <th className="py-2.5 px-4 font-medium text-right">Aksi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-800/70">
                            {vouchers.map((v) => (
                              <tr key={v.id} className="hover:bg-[#111111]">
                                <td className="py-2.5 px-4 font-mono text-white whitespace-nowrap">
                                  {v.code}
                                </td>
                                <td className="py-2.5 px-4 font-mono tabular-nums text-right text-neutral-200 whitespace-nowrap">
                                  Rp {(v.amountIdr + v.bonusIdr).toLocaleString('id-ID')}
                                </td>
                                <td className="py-2.5 px-4">
                                  {v.used ? (
                                    <span className="text-neutral-500">
                                      Hangus · {v.usedByEmail || 'Terpakai'}
                                    </span>
                                  ) : (
                                    <span className="text-white">Aktif (1x Pakai)</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-4 text-right">
                                  {!v.used && (
                                    <button
                                      type="button"
                                      onClick={() => copyVoucherCode(v, true)}
                                      className="text-neutral-300 hover:text-white inline-flex items-center gap-1"
                                    >
                                      {copiedCode === `${v.id}-msg` ? (
                                        <Check className="w-3.5 h-3.5" />
                                      ) : (
                                        <Copy className="w-3.5 h-3.5" />
                                      )}
                                      <span>Salin WA</span>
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
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
