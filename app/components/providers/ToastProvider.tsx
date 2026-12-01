"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@rascal/theme/ui";
import { Toaster, showToast as libraryShowToast, type ToastType } from "@rascal/theme/ui/toast";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

export type { ToastType };

type ToastContextValue = {
  showToast: (message: string, type?: ToastType) => void;
  showConfirm: (message: string, onConfirm: () => void, onCancel?: () => void) => Promise<boolean>;
};

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

/**
 * Ilmoitukset ja vahvistukset. Ulkoasu tulee kirjastosta: ilmoitukset
 * ovat `@rascal/theme/ui/toast`:n Toaster, vahvistus kirjaston AlertDialog.
 * Tämä on vain ohut sovitin, jotta vanhat kutsut (`showToast`,
 * `showConfirm`) toimivat sellaisinaan.
 */
export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return context;
}

type PendingConfirm = {
  message: string;
  onConfirm: () => void;
  onCancel?: () => void;
  resolve: (confirmed: boolean) => void;
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  // Ref pitää kirjaa ratkaisemattomasta vahvistuksesta, jotta sama dialogi
  // ei ratkea kahdesti (painike + sulkeutuminen) ja uusi kysymys perii vanhan.
  const pendingRef = useRef<PendingConfirm | null>(null);

  const settle = useCallback((confirmed: boolean) => {
    const current = pendingRef.current;
    if (!current) return;
    pendingRef.current = null;
    setPending(null);
    if (confirmed) current.onConfirm();
    else current.onCancel?.();
    current.resolve(confirmed);
  }, []);

  const showToast = useCallback((message: string, type: ToastType = "info") => {
    libraryShowToast(message, type);
  }, []);

  const showConfirm = useCallback(
    (message: string, onConfirm: () => void, onCancel?: () => void) =>
      new Promise<boolean>((resolve) => {
        // Edellinen avoin kysymys perutaan, kun uusi korvaa sen.
        settle(false);
        const next = { message, onConfirm, onCancel, resolve };
        pendingRef.current = next;
        setPending(next);
      }),
    [settle],
  );

  const value = useMemo(() => ({ showToast, showConfirm }), [showToast, showConfirm]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <Toaster />
      <AlertDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) settle(false);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Vahvista toiminto</AlertDialogTitle>
            <AlertDialogDescription>{pending?.message}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Peruuta</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                settle(true);
              }}
            >
              Vahvista
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ToastContext.Provider>
  );
}
