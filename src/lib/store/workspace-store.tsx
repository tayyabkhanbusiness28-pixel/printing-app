'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import type {
  PaymentTransaction,
  PriceQuoteResponse,
  PrintActivityItem,
  PrintSettingsState,
  ToastNotice,
  UploadedDocumentItem,
} from '@/types/smartprint';

export interface DraftPrintOrder {
  orderId: string;
  documents: UploadedDocumentItem[];
  settings: PrintSettingsState;
  quote: PriceQuoteResponse;
  createdAt: string;
}

interface UserProfileSettings {
  fullName: string;
  email: string;
  defaultColorMode: 'bw' | 'color';
  defaultPaperSize: 'A4' | 'A3' | 'Letter';
  defaultDuplex: 'single' | 'double';
  notifyOnSpoolerError: boolean;
}

interface WorkspaceContextValue {
  draftOrder: DraftPrintOrder | null;
  setDraftOrder: (order: DraftPrintOrder | null) => void;
  sessionOrders: PrintActivityItem[];
  addSessionOrder: (order: PrintActivityItem) => void;
  sessionTransactions: PaymentTransaction[];
  addSessionTransaction: (tx: PaymentTransaction) => void;
  userSettings: UserProfileSettings;
  updateUserSettings: (next: UserProfileSettings) => void;
  toasts: ToastNotice[];
  pushToast: (toast: Omit<ToastNotice, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const DEFAULT_SETTINGS: UserProfileSettings = {
  fullName: 'SmartPrint Operator',
  email: 'operator@smartprint.local',
  defaultColorMode: 'bw',
  defaultPaperSize: 'A4',
  defaultDuplex: 'single',
  notifyOnSpoolerError: true,
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [draftOrder, setDraftOrder] = useState<DraftPrintOrder | null>(null);
  const [sessionOrders, setSessionOrders] = useState<PrintActivityItem[]>([]);
  const [sessionTransactions, setSessionTransactions] = useState<PaymentTransaction[]>([]);
  const [userSettings, setUserSettings] = useState<UserProfileSettings>(DEFAULT_SETTINGS);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastNotice, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [{ id, ...toast }, ...prev].slice(0, 4));
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    [],
  );

  const addSessionOrder = useCallback((order: PrintActivityItem) => {
    setSessionOrders((prev) => [order, ...prev]);
  }, []);

  const addSessionTransaction = useCallback((tx: PaymentTransaction) => {
    setSessionTransactions((prev) => [tx, ...prev]);
  }, []);

  const updateUserSettings = useCallback((next: UserProfileSettings) => {
    setUserSettings(next);
  }, []);

  return (
    <WorkspaceContext.Provider
      value={{
        draftOrder,
        setDraftOrder,
        sessionOrders,
        addSessionOrder,
        sessionTransactions,
        addSessionTransaction,
        userSettings,
        updateUserSettings,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
