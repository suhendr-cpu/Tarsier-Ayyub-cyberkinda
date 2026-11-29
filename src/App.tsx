import React, { useCallback, useEffect, useState } from 'react';
import {
  Terminal,
  Sparkles,
  Wallet,
  Cpu,
  Info,
  Bell,
  LogOut,
  X,
  Plus,
} from 'lucide-react';
import {
  AppNotification,
  ChatMessage,
  PublicSettings,
  UserProfile,
} from './types';
import { CyberClowneLogo } from './components/CyberClowneLogo';
import { SplashScreen } from './components/SplashScreen';
import { AuthGate } from './components/AuthGate';
import { LegalGateModal } from './components/LegalGateModal';
import { WhatsAppFab } from './components/WhatsAppFab';
import { TesterView } from './components/TesterView';
import { PlaygroundView } from './components/PlaygroundView';
import { TopUpView } from './components/TopUpView';
import { ModelsAndKeysView } from './components/ModelsAndKeysView';
import { AboutSettingsView } from './components/AboutSettingsView';

type NavTab = 'tester' | 'playground' | 'topup' | 'models' | 'about';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('tester');

  // Lifted chat conversations so switching tabs never loses messages
  const [testerMessages, setTesterMessages] = useState<ChatMessage[]>([]);
  const [playgroundMessages, setPlaygroundMessages] = useState<ChatMessage[]>([]);

  const [settings, setSettings] = useState<PublicSettings>({
    whatsappNumber: '6285776540859',
    whatsappMessage:
      'Halo Customer Service CYBER CLOWNE, saya membutuhkan bantuan terkait akun/saldo saya.',
    autoPaymentEnabled: false,
  });

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [toast, setToast] = useState<AppNotification | null>(null);
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);

  // Load public WhatsApp CS settings
  useEffect(() => {
    fetch('/api/settings/public')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.whatsappNumber) {
          setSettings(data);
        }
      })
      .catch(() => undefined);
  }, []);

  const pushNotification = useCallback(
    (
      title: string,
      message: string,
      level: 'info' | 'warning' | 'success' | 'alert' = 'info'
    ) => {
      const entry: AppNotification = {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        message,
        level,
        read: false,
        createdAt: new Date().toISOString(),
      };
      setNotifications((prev) => [entry, ...prev].slice(0, 20));
      setToast(entry);

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(`CYBER CLOWNE — ${title}`, { body: message });
        } catch {
          // Ignore environments blocking constructor
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleAuthenticated = (newToken: string, authedUser: UserProfile) => {
    setToken(newToken);
    setUser(authedUser);
    setActiveTab('tester');
    if (authedUser.legalAccepted) {
      pushNotification(
        'Sesi Terenkripsi Aktif',
        `Selamat datang kembali, ${authedUser.name}.`,
        'info'
      );
    }
  };

  const handleLegalAccepted = (updatedUser: UserProfile) => {
    setUser(updatedUser);
    pushNotification(
      'Akses CYBER CLOWNE Terbuka',
      `Anda memiliki ${updatedUser.testerLimit - updatedUser.testerUsed} pesan gratis di AI Tester.`,
      'success'
    );
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setTesterMessages([]);
    setPlaygroundMessages([]);
    setNotifications([]);
    setNotifDrawerOpen(false);
    setActiveTab('tester');
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  const openNotifDrawer = () => {
    setNotifDrawerOpen((prev) => !prev);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const navItems: Array<{
    id: NavTab;
    label: string;
    mobileLabel: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'tester',
      label: 'AI Tester',
      mobileLabel: 'Tester',
      icon: <Terminal className="w-5 h-5" />,
    },
    {
      id: 'playground',
      label: 'Playground',
      mobileLabel: 'Playground',
      icon: <Sparkles className="w-5 h-5" />,
    },
    {
      id: 'topup',
      label: 'Isi Ulang Saldo',
      mobileLabel: 'Top-Up',
      icon: <Wallet className="w-5 h-5" />,
    },
    {
      id: 'models',
      label: 'Model & API Key',
      mobileLabel: 'API/Model',
      icon: <Cpu className="w-5 h-5" />,
    },
    {
      id: 'about',
      label: 'Tentang & CS',
      mobileLabel: 'Tentang',
      icon: <Info className="w-5 h-5" />,
    },
  ];

  // Gate 0: Splash Screen
  if (showSplash) {
    return <SplashScreen onFinish={() => setShowSplash(false)} />;
  }

  // Gate 1: Total Lock Before Login
  if (!token || !user) {
    return (
      <>
        <AuthGate onAuthenticated={handleAuthenticated} />
        <WhatsAppFab settings={settings} />
      </>
    );
  }

  // Gate 2: Mandatory Legal Gate (Terms of Service & Privacy Policy)
  if (!user.legalAccepted) {
    return (
      <>
        <LegalGateModal
          token={token}
          user={user}
          onAccepted={handleLegalAccepted}
          onLogout={handleLogout}
        />
        <WhatsAppFab settings={settings} />
      </>
    );
  }

  // Main Cross-Platform Native Shell
  return (
    <div className="h-screen w-screen overflow-hidden bg-[#050505] text-white flex flex-col md:flex-row">
      {/* Desktop Native Sidebar (Windows / macOS) */}
      <aside className="hidden md:flex md:w-64 shrink-0 flex-col justify-between border-r border-neutral-800 bg-[#080808]">
        <div>
          {/* Sidebar Brand Lockup */}
          <div className="h-16 px-5 border-b border-neutral-800 flex items-center gap-3">
            <CyberClowneLogo size={34} />
            <span className="text-base font-extrabold tracking-[0.14em] text-white whitespace-nowrap">
              CYBER CLOWNE
            </span>
          </div>

          {/* Primary Sidebar Navigation */}
          <nav className="p-3 space-y-1" aria-label="Navigasi Utama">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[44px] px-3.5 rounded-lg flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-black font-semibold'
                      : 'text-neutral-400 hover:text-white hover:bg-neutral-900'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Account Footer */}
        <div className="p-4 border-t border-neutral-800 space-y-3">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-white truncate">{user.name}</div>
            <div className="text-[11px] text-neutral-500 truncate">{user.email}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full min-h-[40px] px-3 rounded-lg border border-neutral-800 bg-[#050505] text-xs font-medium text-neutral-300 hover:text-white hover:border-neutral-600 flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar Sesi</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top App Bar (Mobile & Desktop) */}
        <header className="h-14 md:h-16 shrink-0 border-b border-neutral-800 bg-[#080808]/95 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4 z-20">
          {/* Mobile Brand Mark / Desktop Page Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="md:hidden">
              <CyberClowneLogo size={30} />
            </div>
            <span className="md:hidden text-sm font-extrabold tracking-[0.12em] text-white whitespace-nowrap truncate">
              CYBER CLOWNE
            </span>
            <span className="hidden md:inline text-sm font-semibold text-neutral-300 whitespace-nowrap">
              {navItems.find((n) => n.id === activeTab)?.label}
            </span>
          </div>

          {/* Right Zone: Credit Balance Indicator + Notification + TopUp */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('topup')}
              className="min-h-[38px] px-3 rounded-lg border border-neutral-700 bg-[#101010] hover:border-white transition-colors flex items-center gap-2 whitespace-nowrap"
              title="Saldo Kredit CYBER CLOWNE"
            >
              <span className="text-[11px] text-neutral-400 hidden sm:inline">Saldo Kredit</span>
              <span className="text-xs sm:text-sm font-bold font-mono tabular-nums text-white">
                Rp {user.balanceIdr.toLocaleString('id-ID')}
              </span>
              <Plus className="w-3.5 h-3.5 text-neutral-300" />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={openNotifDrawer}
                aria-label="Notifikasi Aplikasi"
                className="min-h-[38px] min-w-[38px] rounded-lg border border-neutral-800 bg-[#101010] hover:border-neutral-600 flex items-center justify-center text-neutral-300 hover:text-white transition-colors relative"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-white text-black text-[10px] font-bold font-mono flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifDrawerOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl border border-neutral-800 bg-[#0d0d0d] shadow-2xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-neutral-800 flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">Notifikasi</span>
                    <button
                      type="button"
                      onClick={() => setNotifDrawerOpen(false)}
                      className="text-neutral-400 hover:text-white"
                      aria-label="Tutup notifikasi"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-neutral-800/80">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-xs text-neutral-500">
                        Belum ada notifikasi baru.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className="p-3.5 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-white">
                              {n.title}
                            </span>
                            <span className="text-[10px] font-mono text-neutral-500">
                              {new Date(n.createdAt).toLocaleTimeString('id-ID', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-400 leading-relaxed">
                            {n.message}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Keluar Sesi"
              className="md:hidden min-h-[38px] min-w-[38px] rounded-lg border border-neutral-800 bg-[#101010] flex items-center justify-center text-neutral-300 hover:text-white"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Active View Viewport (padded at bottom on mobile for bottom nav bar) */}
        <main className="flex-1 min-h-0 flex flex-col overflow-hidden pb-16 md:pb-0">
          {activeTab === 'tester' && (
            <TesterView
              token={token}
              user={user}
              messages={testerMessages}
              onMessagesChange={setTesterMessages}
              onUserUpdate={setUser}
              onNotify={pushNotification}
              onNavigateTopUp={() => setActiveTab('topup')}
            />
          )}
          {activeTab === 'playground' && (
            <PlaygroundView
              token={token}
              user={user}
              messages={playgroundMessages}
              onMessagesChange={setPlaygroundMessages}
              onUserUpdate={setUser}
              onNotify={pushNotification}
              onNavigateTopUp={() => setActiveTab('topup')}
              onNavigateTester={() => setActiveTab('tester')}
            />
          )}
          {activeTab === 'topup' && (
            <div className="flex-1 overflow-y-auto">
              <TopUpView
                token={token}
                user={user}
                settings={settings}
                onUserUpdate={setUser}
                onNotify={pushNotification}
                onReturnToTester={() => setActiveTab('tester')}
              />
            </div>
          )}
          {activeTab === 'models' && (
            <div className="flex-1 overflow-y-auto">
              <ModelsAndKeysView
                token={token}
                user={user}
                onNavigateTopUp={() => setActiveTab('topup')}
              />
            </div>
          )}
          {activeTab === 'about' && (
            <div className="flex-1 overflow-y-auto">
              <AboutSettingsView
                token={token}
                user={user}
                settings={settings}
                onSettingsUpdate={setSettings}
                onNotify={pushNotification}
              />
            </div>
          )}
        </main>
      </div>

      {/* Mobile Native Bottom Navigation Bar (Android Feel) */}
      <nav
        aria-label="Navigasi Bawah"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 pb-safe border-t border-neutral-800 bg-[#080808]/95 backdrop-blur-md grid grid-cols-5 items-center"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
                active ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'
              }`}
            >
              {item.icon}
              <span className="text-[10px] font-medium tracking-tight truncate max-w-[68px]">
                {item.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* In-App Toast Alert */}
      {toast && (
        <div
          role="status"
          className="fixed top-16 md:top-20 right-4 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-neutral-700 bg-[#111111] p-4 shadow-2xl space-y-1"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-white">{toast.title}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-neutral-400 hover:text-white"
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs text-neutral-300 leading-relaxed">{toast.message}</p>
        </div>
      )}

      {/* Persistent Floating WhatsApp Customer Service Button */}
      <WhatsAppFab settings={settings} />
    </div>
  );
}
