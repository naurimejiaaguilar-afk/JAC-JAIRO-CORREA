"use client";

import { useEffect, type ReactNode } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  tone?: "blue" | "navy" | "red";
  children: ReactNode;
};

/** Ventana emergente accesible (Esc para cerrar, bloquea el scroll). */
export function Modal({ open, onClose, title, subtitle, icon, tone = "blue", children }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button
        type="button"
        aria-label="Cerrar ventana"
        onClick={onClose}
        className="modal-backdrop absolute inset-0 bg-slate-950/65 backdrop-blur-sm"
      />
      <div className="modal-panel relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <div
          className={`sticky top-0 z-10 flex items-center gap-3 px-5 py-4 text-white ${
            tone === "navy" ? "bg-gradient-to-r from-slate-900 to-jac-blue-dark" : tone === "red" ? "bg-gradient-to-r from-red-700 to-rose-900" : "bg-gradient-to-r from-jac-blue to-jac-blue-dark"
          }`}
        >
          {icon ? <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/95">{icon}</span> : null}
          <div className="min-w-0">
            <p className="text-lg font-black leading-tight">{title}</p>
            {subtitle ? <p className="text-xs text-blue-100">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="ml-auto rounded-xl p-2 text-white/80 transition hover:bg-white/15 hover:text-white"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="p-5 sm:p-6">{children}</div>
      </div>
    </div>
  );
}
