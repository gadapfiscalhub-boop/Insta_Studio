"use client";

import React from "react";
import { X, Clock, Trash2, FolderOpen } from "lucide-react";
import { SavedPostEntry } from "@/types/studio";

interface HistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  entries: SavedPostEntry[];
  onLoad: (entry: SavedPostEntry) => void;
  onDelete: (id: string) => void;
}

export function HistoryDrawer({
  isOpen,
  onClose,
  entries,
  onLoad,
  onDelete,
}: HistoryDrawerProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-md flex-col border-l border-zinc-800 bg-zinc-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
              <Clock className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                Histórico de Posts
              </h2>
              <p className="text-[11px] text-zinc-400">
                {entries.length} {entries.length === 1 ? "post salvo" : "posts salvos"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {entries.length === 0 ? (
            <div className="py-16 text-center text-xs text-zinc-500">
              Seus posts gerados com IA aparecerão aqui automaticamente para
              consulta rápida e controle de fotos já utilizadas.
            </div>
          ) : (
            entries.map((entry) => {
              const dateLabel = new Date(entry.createdAt).toLocaleString(
                "pt-BR",
                {
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                }
              );

              return (
                <div
                  key={entry.id}
                  className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                        {entry.post.detectedCategory}
                      </span>
                      <h3 className="mt-1 text-sm font-semibold text-zinc-100 leading-snug">
                        {entry.post.themeTitle}
                      </h3>
                    </div>
                    <span className="shrink-0 text-[10px] text-zinc-500">
                      {dateLabel}
                    </span>
                  </div>

                  <p className="line-clamp-2 text-xs text-zinc-400">
                    {entry.post.caption}
                  </p>

                  <div className="flex items-center justify-between pt-1 border-t border-zinc-800/80">
                    <span className="text-[11px] text-zinc-500">
                      {entry.post.slides.length}{" "}
                      {entry.post.slides.length === 1 ? "slide" : "slides"} •{" "}
                      {entry.photoCount}{" "}
                      {entry.photoCount === 1 ? "foto" : "fotos"}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onLoad(entry);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 px-2.5 py-1 text-[11px] font-medium text-zinc-100 hover:bg-amber-500 hover:text-zinc-950 transition"
                      >
                        <FolderOpen className="h-3 w-3" />
                        Abrir
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(entry.id)}
                        title="Remover do histórico"
                        className="rounded-lg p-1.5 text-zinc-500 hover:bg-red-500/15 hover:text-red-400 transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
