export type ModelId = 'clowne-fast' | 'clowne-core-v1' | 'clowne-code-pro';

export interface CyberModelInfo {
  id: ModelId;
  name: string;
  tagline: string;
  priceIdr: number;
  contextWindow: string;
  capabilities: string[];
  latencyLabel: string;
}

export const CYBER_MODELS: CyberModelInfo[] = [
  {
    id: 'clowne-fast',
    name: 'Clowne-Fast',
    tagline: 'Respons instan latensi ultra-rendah untuk percakapan cepat dan ringkasan harian.',
    priceIdr: 25,
    contextWindow: '128K Token',
    capabilities: ['Teks Cepat', 'Multimodal Foto', 'Efisiensi Biaya'],
    latencyLabel: 'Ultra Cepat',
  },
  {
    id: 'clowne-core-v1',
    name: 'Clowne-Core v1',
    tagline: 'Model inti serbaguna dengan penalaran seimbang, analisis dokumen PDF, dan konteks lokasi.',
    priceIdr: 50,
    contextWindow: '1M Token',
    capabilities: ['Multimodal Lengkap', 'Pencarian Konteks GPS', 'Analisis Dokumen'],
    latencyLabel: 'Seimbang',
  },
  {
    id: 'clowne-code-pro',
    name: 'Clowne-Code Pro',
    tagline: 'Mesin penalaran tingkat tinggi untuk arsitektur kode, debugging mendalam, dan audit sistem.',
    priceIdr: 150,
    contextWindow: '1M Token',
    capabilities: ['Penalaran Mendalam', 'Arsitektur & Kode', 'Audit Teknis'],
    latencyLabel: 'Presisi Tinggi',
  },
];

export type PaymentMethodId = 'qris' | 'gopay' | 'dana' | 'google_play' | 'paypal';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  legalAccepted: boolean;
  legalAcceptedAt: string | null;
  balanceIdr: number;
  testerUsed: number;
  testerLimit: number;
  hasToppedUp: boolean;
  createdAt: string;
}

export interface ApiKeySummary {
  id: string;
  name: string;
  maskedKey: string;
  createdAt: string;
  lastUsedAt: string | null;
  requestCount: number;
  revoked: boolean;
}

export interface TransactionRecord {
  id: string;
  type: 'TOPUP' | 'USAGE';
  amountIdr: number;
  bonusIdr: number;
  method?: PaymentMethodId | 'voucher';
  modelName?: string;
  description: string;
  createdAt: string;
}

export interface VoucherRecord {
  id: string;
  code: string;
  amountIdr: number;
  bonusIdr: number;
  used: boolean;
  usedByEmail: string | null;
  usedAt: string | null;
  createdAt: string;
}

export interface ChatAttachment {
  id: string;
  kind: 'image' | 'document';
  name: string;
  mimeType: string;
  base64Data?: string;
  textContent?: string;
  sizeBytes: number;
}

export interface GeoLocationData {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  modelId?: ModelId;
  modelName?: string;
  costIdr?: number;
  isFreeTester?: boolean;
  attachments?: Array<{
    name: string;
    kind: 'image' | 'document';
    previewUrl?: string;
  }>;
  location?: GeoLocationData | null;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  level: 'info' | 'warning' | 'success' | 'alert';
  read: boolean;
  createdAt: string;
}

export interface PublicSettings {
  whatsappNumber: string;
  whatsappMessage: string;
  autoPaymentEnabled: boolean;
}
