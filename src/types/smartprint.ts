export type PrinterConnectionState = 'Ready' | 'Offline' | 'Error';

export type AllowedDocExt = 'PDF' | 'DOC' | 'DOCX' | 'JPG' | 'JPEG' | 'PNG';

export interface PrinterDevice {
  id: string;
  name: string;
  connectionType: 'USB' | 'Network';
  status: PrinterConnectionState;
  supportsColor: boolean;
  supportsDuplex: boolean;
  paperSizes: Array<'A4' | 'A3' | 'Letter'>;
  lastHeartbeatAt?: string;
}

export interface SystemStatusResponse {
  ok: boolean;
  checkedAt: string;
  printer: {
    connected: boolean;
    connectionLabel: string;
    status: PrinterConnectionState;
    agentOnline: boolean;
    detail: string;
    devices: PrinterDevice[];
  };
  payment: {
    providerName: string;
    connected: boolean;
    mode: 'Stripe Secure' | 'Adapter Ready' | 'Live';
    detail: string;
  };
  access: {
    level: 'Both';
    roles: Array<'User' | 'Admin'>;
  };
  os: {
    name: string;
    windowsCompatible: boolean;
    desktopWrapper: 'Browser' | 'Electron' | 'Tauri';
    detail: string;
  };
  database: {
    connected: boolean;
    provider: 'MongoDB' | 'Local Store';
    phase: string;
  };
}

export type PrintJobStatus =
  | 'Awaiting Payment'
  | 'Queued'
  | 'Downloading'
  | 'Submitted to Spooler'
  | 'Completed'
  | 'Failed'
  | 'Cancelled';

export type PaymentStatus = 'Pending' | 'Paid' | 'Failed' | 'Refunded';

export interface PrintActivityItem {
  id: string;
  orderId: string;
  documentId?: string;
  documentName: string;
  documentType: AllowedDocExt;
  printDate: string;
  printTime?: string;
  pages: number;
  copies: number;
  printType: 'Black & White' | 'Color';
  paperSize: 'A4' | 'A3' | 'Letter';
  totalPricePkr: number;
  paymentStatus: PaymentStatus;
  printStatus: PrintJobStatus;
  printerName: string;
  physicalVerified?: boolean;
  agentNote?: string;
  success: boolean;
}

export interface SubscriptionInfo {
  hasActiveSubscription: boolean;
  planName: string | null;
  status: 'Active' | 'Inactive' | 'Not Subscribed' | 'Past Due';
  paymentMethod: string | null;
  nextBillingDate: string | null;
  note: string;
}

export type ColorMode = 'bw' | 'color';
export type PaperSize = 'A4' | 'A3' | 'Letter';
export type Orientation = 'portrait' | 'landscape';
export type DuplexMode = 'single' | 'double';

export interface PrintSettingsState {
  colorMode: ColorMode;
  paperSize: PaperSize;
  orientation: Orientation;
  duplex: DuplexMode;
  copies: number;
  pageRange: string;
  printerId: string;
}

export interface UploadedDocumentItem {
  id: string;
  serverDocId?: string;
  name: string;
  ext: AllowedDocExt;
  sizeBytes: number;
  pages: number;
  progress: number;
  previewUrl: string | null;
  mimeType: string;
}

export interface PriceQuoteResponse {
  ok: boolean;
  currency: 'PKR';
  totalPages: number;
  copies: number;
  printingTypeLabel: string;
  paperSize: PaperSize;
  duplex: DuplexMode;
  costPerPagePkr: number;
  subtotalPkr: number;
  duplexDiscountPkr: number;
  totalPkr: number;
  rateSource: string;
}

export interface PlanOption {
  id: string;
  name: string;
  pricePkr: number;
  period: 'Pay-Per-Print' | 'Monthly';
  badge?: string;
  description: string;
  features: string[];
}

export interface PaymentTransaction {
  id: string;
  orderId: string;
  planOrDoc: string;
  amountPkr: number;
  provider: string;
  status: PaymentStatus;
  date: string;
  reference: string;
  signatureVerified?: boolean;
}

export interface ToastNotice {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'info' | 'warning' | 'error';
}
