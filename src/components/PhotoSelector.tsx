"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Folder,
  HardDrive,
  Upload,
  Search,
  ChevronRight,
  Check,
  X,
  RefreshCw,
  LogOut,
  Image as ImageIcon,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import { DriveItem, SelectedPhoto } from "@/types/studio";

interface PhotoSelectorProps {
  selectedPhotos: SelectedPhoto[];
  onChange: (photos: SelectedPhoto[]) => void;
  driveConnected: boolean;
  onDriveStatusChange: (connected: boolean) => void;
  usedDriveFileIds?: Set<string>;
}

interface Breadcrumb {
  id: string;
  name: string;
}

export function PhotoSelector({
  selectedPhotos,
  onChange,
  driveConnected,
  onDriveStatusChange,
  usedDriveFileIds,
}: PhotoSelectorProps) {
  const [sourceTab, setSourceTab] = useState<"drive" | "local">("drive");
  const [driveItems, setDriveItems] = useState<DriveItem[]>([]);
  const [breadcrumbs, setBreadcrumbs] = useState<Breadcrumb[]>([
    { id: "root", name: "Meu Drive" },
  ]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingDrive, setLoadingDrive] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);

  const currentFolderId = breadcrumbs[breadcrumbs.length - 1]?.id || "root";

  const fetchDriveFiles = useCallback(
    async (folderId: string, query: string) => {
      if (!driveConnected) return;
      setLoadingDrive(true);
      setDriveError(null);
      try {
        const params = new URLSearchParams();
        if (query.trim()) {
          params.set("q", query.trim());
        } else {
          params.set("folderId", folderId);
        }
        const res = await fetch(`/api/drive/files?${params.toString()}`);
        if (res.status === 401) {
          onDriveStatusChange(false);
          return;
        }
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Erro ao listar Google Drive.");
        }
        setDriveItems(data.items || []);
      } catch (err) {
        setDriveError(
          err instanceof Error ? err.message : "Erro ao carregar pastas."
        );
      } finally {
        setLoadingDrive(false);
      }
    },
    [driveConnected, onDriveStatusChange]
  );

  useEffect(() => {
    if (driveConnected && sourceTab === "drive") {
      fetchDriveFiles(currentFolderId, "");
    }
  }, [driveConnected, sourceTab, currentFolderId, fetchDriveFiles]);

  const handleDisconnectDrive = async () => {
    await fetch("/api/auth/google/status", { method: "DELETE" });
    onDriveStatusChange(false);
    setDriveItems([]);
    setBreadcrumbs([{ id: "root", name: "Meu Drive" }]);
  };

  const toggleDriveImage = (item: DriveItem) => {
    const existing = selectedPhotos.find((p) => p.id === `drive-${item.id}`);
    if (existing) {
      onChange(selectedPhotos.filter((p) => p.id !== existing.id));
    } else {
      if (selectedPhotos.length >= 6) return;
      onChange([
        ...selectedPhotos,
        {
          id: `drive-${item.id}`,
          name: item.name,
          source: "drive",
          previewUrl: `/api/drive/image?id=${encodeURIComponent(item.id)}`,
          mimeType: item.mimeType || "image/jpeg",
          driveFileId: item.id,
        },
      ]);
    }
  };

  const handleLocalUpload = (files: FileList | null) => {
    if (!files) return;
    const remaining = Math.max(0, 6 - selectedPhotos.length);
    const list = Array.from(files).slice(0, remaining);

    list.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        onChange([
          ...selectedPhotos,
          {
            id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            name: file.name,
            source: "local",
            previewUrl: dataUrl,
            mimeType: file.type || "image/jpeg",
          },
        ]);
      };
      reader.readAsDataURL(file);
    });
  };

  // Multi-file safe upload helper
  const handleLocalFilesBatch = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = Math.max(0, 6 - selectedPhotos.length);
    const list = Array.from(files).slice(0, remaining);

    const loaded = await Promise.all(
      list.map(
        (file) =>
          new Promise<SelectedPhoto>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              resolve({
                id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                name: file.name,
                source: "local",
                previewUrl: reader.result as string,
                mimeType: file.type || "image/jpeg",
              });
            };
            reader.readAsDataURL(file);
          })
      )
    );

    onChange([...selectedPhotos, ...loaded]);
  };

  const movePhoto = (index: number, direction: -1 | 1) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= selectedPhotos.length) return;
    const copy = [...selectedPhotos];
    const [removed] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, removed);
    onChange(copy);
  };

  const removePhoto = (id: string) => {
    onChange(selectedPhotos.filter((p) => p.id !== id));
  };

  // Keep reference to single-file handler unused warning clean
  void handleLocalUpload;

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 overflow-hidden">
      {/* Header tabs */}
      <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
        <div className="flex items-center gap-1 rounded-xl bg-zinc-950 p-1">
          <button
            type="button"
            onClick={() => setSourceTab("drive")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              sourceTab === "drive"
                ? "bg-zinc-800 text-zinc-100 shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <HardDrive className="h-3.5 w-3.5 text-amber-400" />
            Google Drive
          </button>
          <button
            type="button"
            onClick={() => setSourceTab("local")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              sourceTab === "local"
                ? "bg-zinc-800 text-zinc-100 shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Upload className="h-3.5 w-3.5 text-amber-400" />
            Upload do Computador
          </button>
        </div>

        <span className="text-xs text-zinc-400">
          {selectedPhotos.length}/6 selecionadas
        </span>
      </div>

      {/* Body */}
      <div className="p-4">
        {sourceTab === "drive" ? (
          !driveConnected ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-700 bg-zinc-950/60 px-6 py-10 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
                <HardDrive className="h-6 w-6" />
              </div>
              <h3 className="text-sm font-semibold text-zinc-100">
                Conecte seu Google Drive
              </h3>
              <p className="mt-1 max-w-sm text-xs text-zinc-400 leading-relaxed">
                Navegue pelas pastas de obras, reformas e piscinas diretamente no
                seu Drive (acesso somente leitura).
              </p>
              <a
                href="/api/auth/google"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-amber-400 transition shadow-lg shadow-amber-500/15"
              >
                <HardDrive className="h-4 w-4" />
                Conectar Google Drive
              </a>
              <button
                type="button"
                onClick={() => setSourceTab("local")}
                className="mt-3 text-xs text-zinc-400 underline underline-offset-4 hover:text-zinc-200"
              >
                Ou testar agora enviando fotos do computador
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Search & Controls */}
              <div className="flex items-center gap-2">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    fetchDriveFiles(currentFolderId, searchQuery);
                  }}
                  className="relative flex-1"
                >
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar pasta ou foto no Drive..."
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 pl-8 pr-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
                  />
                </form>
                <button
                  type="button"
                  onClick={() => fetchDriveFiles(currentFolderId, searchQuery)}
                  title="Atualizar"
                  className="rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-400 hover:text-zinc-100 transition"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${loadingDrive ? "animate-spin" : ""}`}
                  />
                </button>
                <button
                  type="button"
                  onClick={handleDisconnectDrive}
                  title="Desconectar Google Drive"
                  className="rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-400 hover:text-red-400 transition"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Breadcrumbs */}
              <div className="flex items-center gap-1 overflow-x-auto text-xs text-zinc-400 pb-1">
                {breadcrumbs.map((crumb, idx) => (
                  <React.Fragment key={crumb.id}>
                    {idx > 0 && <ChevronRight className="h-3 w-3 shrink-0 text-zinc-600" />}
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setBreadcrumbs(breadcrumbs.slice(0, idx + 1));
                      }}
                      className={`shrink-0 rounded px-1.5 py-0.5 transition ${
                        idx === breadcrumbs.length - 1
                          ? "font-medium text-amber-400 bg-amber-500/10"
                          : "hover:text-zinc-200"
                      }`}
                    >
                      {crumb.name}
                    </button>
                  </React.Fragment>
                ))}
              </div>

              {driveError && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {driveError}
                </div>
              )}

              {/* Grid */}
              <div className="max-h-72 overflow-y-auto pr-1">
                {loadingDrive ? (
                  <div className="grid grid-cols-3 gap-2.5">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div
                        key={i}
                        className="aspect-square animate-pulse rounded-xl bg-zinc-800/70"
                      />
                    ))}
                  </div>
                ) : driveItems.length === 0 ? (
                  <div className="py-10 text-center text-xs text-zinc-500">
                    Nenhuma pasta ou imagem encontrada aqui.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {driveItems.map((item) => {
                      if (item.isFolder) {
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setSearchQuery("");
                              setBreadcrumbs([
                                ...breadcrumbs,
                                { id: item.id, name: item.name },
                              ]);
                            }}
                            className="flex flex-col items-start justify-between rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 text-left hover:border-amber-500/50 hover:bg-zinc-900 transition"
                          >
                            <Folder className="h-5 w-5 text-amber-400 mb-2" />
                            <span className="line-clamp-2 text-xs font-medium text-zinc-200">
                              {item.name}
                            </span>
                          </button>
                        );
                      }

                      const selectedIndex = selectedPhotos.findIndex(
                        (p) => p.id === `drive-${item.id}`
                      );
                      const isSelected = selectedIndex !== -1;
                      const wasUsedBefore = usedDriveFileIds?.has(item.id);

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleDriveImage(item)}
                          className={`group relative aspect-square overflow-hidden rounded-xl border transition ${
                            isSelected
                              ? "border-amber-500 ring-2 ring-amber-500/40"
                              : "border-zinc-800 hover:border-zinc-600"
                          }`}
                        >
                          <img
                            src={item.thumbnailUrl}
                            alt={item.name}
                            loading="lazy"
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          />
                          {wasUsedBefore && !isSelected && (
                            <span className="absolute left-2 top-2 rounded-full bg-zinc-950/85 border border-zinc-700 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-zinc-300">
                              Já usada
                            </span>
                          )}
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-2">
                            <p className="truncate text-[11px] text-zinc-100">
                              {item.name}
                            </p>
                          </div>
                          {isSelected && (
                            <div className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-xs font-bold text-zinc-950 shadow">
                              {selectedIndex + 1}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )
        ) : (
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-zinc-700 bg-zinc-950/60 px-6 py-10 text-center hover:border-amber-500/60 hover:bg-zinc-950 transition">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
              <ImageIcon className="h-6 w-6" />
            </div>
            <span className="text-sm font-semibold text-zinc-100">
              Clique para escolher fotos do computador
            </span>
            <span className="mt-1 text-xs text-zinc-400">
              JPG, PNG ou WEBP — selecione até 6 fotos (ex.: 2 para Antes e Depois ou 3+ para Carrossel)
            </span>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => {
                handleLocalFilesBatch(e.target.files);
                e.target.value = "";
              }}
              className="hidden"
            />
          </label>
        )}

        {/* Selected photos tray */}
        {selectedPhotos.length > 0 && (
          <div className="mt-4 border-t border-zinc-800 pt-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-zinc-300">
                Fotos selecionadas (ordem de uso)
              </span>
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-xs text-zinc-500 hover:text-red-400 transition"
              >
                Limpar todas
              </button>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {selectedPhotos.map((photo, idx) => (
                <div
                  key={photo.id}
                  className="relative shrink-0 w-20 rounded-xl border border-zinc-800 bg-zinc-950 p-1"
                >
                  <div className="relative aspect-square overflow-hidden rounded-lg">
                    <img
                      src={photo.previewUrl}
                      alt={photo.name}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute left-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-zinc-950">
                      {idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removePhoto(photo.id)}
                      className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-zinc-200 hover:bg-red-500 transition"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                  <div className="mt-1 flex items-center justify-between px-0.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => movePhoto(idx, -1)}
                      className="text-zinc-500 hover:text-zinc-200 disabled:opacity-30"
                      title="Mover para esquerda"
                    >
                      <ArrowLeft className="h-3 w-3" />
                    </button>
                    <Check className="h-3 w-3 text-emerald-400" />
                    <button
                      type="button"
                      disabled={idx === selectedPhotos.length - 1}
                      onClick={() => movePhoto(idx, 1)}
                      className="text-zinc-500 hover:text-zinc-200 disabled:opacity-30"
                      title="Mover para direita"
                    >
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
