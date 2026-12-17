"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  X,
  Send,
  CalendarClock,
  Settings2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Trash2,
  RefreshCw,
  LogOut,
  ExternalLink,
  Instagram,
} from "lucide-react";
import { GeneratedPost } from "@/types/studio";
import { InstagramProfile } from "@/lib/instagram";
import { ScheduledPostItem } from "@/lib/kv-storage";

interface InstagramPublishModalProps {
  isOpen: boolean;
  onClose: () => void;
  post: GeneratedPost | null;
  defaultPublishType: "feed" | "story";
  onRenderSlideJpegs: () => Promise<string[]>;
  profile: InstagramProfile | null;
  onProfileChange: (profile: InstagramProfile | null) => void;
}

export function InstagramPublishModal({
  isOpen,
  onClose,
  post,
  defaultPublishType,
  onRenderSlideJpegs,
  profile,
  onProfileChange,
}: InstagramPublishModalProps) {
  const [tab, setTab] = useState<"publish" | "queue" | "config">(
    profile ? "publish" : "config"
  );
  const [mode, setMode] = useState<"now" | "schedule">("now");
  const [publishType, setPublishType] = useState<"feed" | "story">(
    defaultPublishType
  );
  const [includeFirstComment, setIncludeFirstComment] = useState(true);
  const [scheduledDateTime, setScheduledDateTime] = useState(() => {
    const d = new Date(Date.now() + 2 * 60 * 60 * 1000);
    d.setMinutes(0, 0, 0);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  });

  // Meta credentials form
  const [igAccountId, setIgAccountId] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [savingCreds, setSavingCreds] = useState(false);

  // Publishing state
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Schedule queue
  const [queue, setQueue] = useState<ScheduledPostItem[]>([]);
  const [loadingQueue, setLoadingQueue] = useState(false);

  useEffect(() => {
    setPublishType(defaultPublishType);
  }, [defaultPublishType]);

  useEffect(() => {
    if (isOpen) {
      setStatusMessage(null);
      if (profile && tab === "config" && post) {
        setTab("publish");
      }
    }
  }, [isOpen, profile, post, tab]);

  const fetchQueue = useCallback(async (runDue = false) => {
    setLoadingQueue(true);
    try {
      const res = await fetch(
        `/api/instagram/schedule${runDue ? "?runDue=true" : ""}`
      );
      const data = await res.json();
      if (Array.isArray(data.items)) {
        setQueue(data.items);
      }
    } catch {
      // ignore
    } finally {
      setLoadingQueue(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchQueue(false);
    }
  }, [isOpen, fetchQueue]);

  if (!isOpen) return null;

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCreds(true);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/instagram/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ igAccountId, accessToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Falha ao conectar conta Instagram.");
      }
      onProfileChange(data.profile);
      setIgAccountId("");
      setAccessToken("");
      setStatusMessage({
        type: "success",
        text: `Conta @${data.profile.username} conectada com sucesso!`,
      });
      if (post) setTab("publish");
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Erro ao validar token.",
      });
    } finally {
      setSavingCreds(false);
    }
  };

  const handleDisconnect = async () => {
    await fetch("/api/instagram/status", { method: "DELETE" });
    onProfileChange(null);
    setStatusMessage(null);
  };

  const handlePublishOrSchedule = async () => {
    if (!post) return;
    setSubmitting(true);
    setStatusMessage(null);

    try {
      // 1. Render slides to JPEG and upload to Cloudflare KV public endpoint
      const jpegs = await onRenderSlideJpegs();
      if (!jpegs.length) {
        throw new Error("Não foi possível renderizar os slides em JPEG.");
      }

      const uploadRes = await fetch("/api/media/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ images: jpegs }),
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok || !uploadData.urls?.length) {
        throw new Error(uploadData.error || "Falha ao hospedar imagens.");
      }

      const fullCaption = `${post.caption}\n\n${post.hashtags.join(" ")}`.trim();
      const firstComment =
        includeFirstComment && publishType === "feed"
          ? post.firstComment
          : undefined;

      if (mode === "now") {
        const pubRes = await fetch("/api/instagram/publish", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageUrls: uploadData.urls,
            caption: fullCaption,
            publishType,
            firstComment,
          }),
        });
        const pubData = await pubRes.json();
        if (!pubRes.ok) {
          throw new Error(pubData.error || "Falha ao publicar no Instagram.");
        }

        setStatusMessage({
          type: "success",
          text: `Publicado no Instagram com sucesso! (ID da mídia: ${pubData.mediaId})`,
        });
      } else {
        const scheduledIso = new Date(scheduledDateTime).toISOString();
        const schedRes = await fetch("/api/instagram/schedule", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageUrls: uploadData.urls,
            caption: fullCaption,
            publishType,
            firstComment,
            scheduledAt: scheduledIso,
            themeTitle: post.themeTitle,
          }),
        });
        const schedData = await schedRes.json();
        if (!schedRes.ok) {
          throw new Error(schedData.error || "Erro ao salvar agendamento.");
        }
        setQueue(schedData.items || []);
        setStatusMessage({
          type: "success",
          text: "Post salvo na fila de agendamentos na nuvem!",
        });
        setTab("queue");
      }
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Erro ao processar envio.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteScheduled = async (id: string) => {
    const res = await fetch(
      `/api/instagram/schedule?id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    const data = await res.json();
    if (Array.isArray(data.items)) {
      setQueue(data.items);
    }
  };

  const handlePublishScheduledNow = async (item: ScheduledPostItem) => {
    setLoadingQueue(true);
    setStatusMessage(null);
    try {
      const pubRes = await fetch("/api/instagram/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageUrls: item.imageUrls,
          caption: item.caption,
          publishType: item.publishType,
          firstComment: item.firstComment,
        }),
      });
      const pubData = await pubRes.json();
      if (!pubRes.ok) {
        throw new Error(pubData.error || "Falha ao publicar.");
      }
      await handleDeleteScheduled(item.id);
      setStatusMessage({
        type: "success",
        text: `Post "${item.themeTitle}" publicado com sucesso! (ID: ${pubData.mediaId})`,
      });
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Erro ao publicar item.",
      });
    } finally {
      setLoadingQueue(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 border-b border-zinc-800 bg-zinc-900/95 px-6 pt-4 pb-3 backdrop-blur">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-amber-500 via-pink-500 to-purple-600 text-white">
                <Instagram className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-zinc-100">
                  Publicação & Agendamento no Instagram
                </h2>
                <p className="text-xs text-zinc-400">
                  {profile
                    ? `Conectado como @${profile.username}`
                    : "Conecte sua conta profissional via Meta Graph API"}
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

          <div className="mt-4 flex gap-1.5 rounded-xl bg-zinc-950 p-1">
            <button
              type="button"
              onClick={() => setTab("publish")}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                tab === "publish"
                  ? "bg-zinc-800 text-zinc-100"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Send className="h-3.5 w-3.5 text-pink-400" />
              Publicar / Agendar
            </button>
            <button
              type="button"
              onClick={() => setTab("queue")}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                tab === "queue"
                  ? "bg-zinc-800 text-zinc-100"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5 text-amber-400" />
              Fila ({queue.filter((q) => q.status === "scheduled").length})
            </button>
            <button
              type="button"
              onClick={() => setTab("config")}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                tab === "config"
                  ? "bg-zinc-800 text-zinc-100"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Settings2 className="h-3.5 w-3.5 text-zinc-300" />
              Conta Meta
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {statusMessage && (
            <div
              className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs ${
                statusMessage.type === "success"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                  : "border-red-500/30 bg-red-500/10 text-red-200"
              }`}
            >
              {statusMessage.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-400" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          {tab === "publish" && (
            <>
              {!post ? (
                <div className="py-10 text-center text-xs text-zinc-400">
                  Gere um post no estúdio primeiro para publicar ou agendar no
                  Instagram.
                </div>
              ) : !profile ? (
                <div className="rounded-xl border border-dashed border-zinc-700 bg-zinc-950/60 p-6 text-center space-y-3">
                  <p className="text-sm font-medium text-zinc-200">
                    Conecte sua conta profissional do Instagram primeiro
                  </p>
                  <p className="text-xs text-zinc-400">
                    Vá na aba <strong>Conta Meta</strong> para inserir seu ID da
                    Conta Instagram e Token de Acesso da Meta.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab("config")}
                    className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400 transition"
                  >
                    Configurar Conta Meta
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 flex items-center justify-between">
                    <div>
                      <span className="text-[11px] uppercase tracking-wider text-zinc-500">
                        Post pronto para envio
                      </span>
                      <h3 className="text-sm font-semibold text-zinc-100 mt-0.5">
                        {post.themeTitle}
                      </h3>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        {post.slides.length}{" "}
                        {post.slides.length === 1
                          ? "slide (imagem única)"
                          : `slides (carrossel)`}{" "}
                        • Destino: <strong>@{profile.username}</strong>
                      </p>
                    </div>
                  </div>

                  {/* Destination type */}
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Onde publicar?
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPublishType("feed")}
                        className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                          publishType === "feed"
                            ? "border-amber-500 bg-amber-500/15 text-amber-200"
                            : "border-zinc-800 bg-zinc-950 text-zinc-400"
                        }`}
                      >
                        Feed / Carrossel
                      </button>
                      <button
                        type="button"
                        onClick={() => setPublishType("story")}
                        className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                          publishType === "story"
                            ? "border-amber-500 bg-amber-500/15 text-amber-200"
                            : "border-zinc-800 bg-zinc-950 text-zinc-400"
                        }`}
                      >
                        Story (1º slide)
                      </button>
                    </div>
                  </div>

                  {/* Mode: Now vs Schedule */}
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Quando publicar?
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setMode("now")}
                        className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                          mode === "now"
                            ? "border-pink-500 bg-pink-500/15 text-pink-200"
                            : "border-zinc-800 bg-zinc-950 text-zinc-400"
                        }`}
                      >
                        Publicar Agora
                      </button>
                      <button
                        type="button"
                        onClick={() => setMode("schedule")}
                        className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                          mode === "schedule"
                            ? "border-amber-500 bg-amber-500/15 text-amber-200"
                            : "border-zinc-800 bg-zinc-950 text-zinc-400"
                        }`}
                      >
                        Agendar na Fila
                      </button>
                    </div>
                  </div>

                  {mode === "schedule" && (
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Data e horário desejados
                      </label>
                      <input
                        type="datetime-local"
                        value={scheduledDateTime}
                        onChange={(e) => setScheduledDateTime(e.target.value)}
                        className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                  )}

                  {publishType === "feed" && post.firstComment && (
                    <label className="flex items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeFirstComment}
                        onChange={(e) =>
                          setIncludeFirstComment(e.target.checked)
                        }
                        className="h-4 w-4 accent-amber-500"
                      />
                      <span className="text-xs text-zinc-300">
                        Publicar também o 1º comentário sugerido automaticamente
                      </span>
                    </label>
                  )}

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handlePublishOrSchedule}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-pink-500 to-purple-600 px-5 py-3 text-sm font-semibold text-white shadow-lg hover:opacity-95 disabled:opacity-50 transition"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {mode === "now"
                          ? "Renderizando e publicando no Instagram..."
                          : "Renderizando e salvando na fila..."}
                      </>
                    ) : mode === "now" ? (
                      <>
                        <Send className="h-4 w-4" />
                        Publicar Agora em @{profile.username}
                      </>
                    ) : (
                      <>
                        <CalendarClock className="h-4 w-4" />
                        Salvar na Fila de Agendamentos
                      </>
                    )}
                  </button>
                </div>
              )}
            </>
          )}

          {tab === "queue" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400">
                  Posts salvos no Cloudflare KV prontos para publicação
                </span>
                <button
                  type="button"
                  disabled={loadingQueue}
                  onClick={() => fetchQueue(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:bg-zinc-700 transition"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${loadingQueue ? "animate-spin" : ""}`}
                  />
                  Publicar Vencidos Agora
                </button>
              </div>

              {queue.length === 0 ? (
                <div className="py-12 text-center text-xs text-zinc-500">
                  Nenhum post agendado ainda.
                </div>
              ) : (
                <div className="space-y-3">
                  {queue.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3"
                    >
                      {item.imageUrls[0] && (
                        <img
                          src={item.imageUrls[0]}
                          alt={item.themeTitle || "Post"}
                          className="h-16 w-14 rounded-lg object-cover border border-zinc-800 shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                              item.status === "published"
                                ? "bg-emerald-500/15 text-emerald-300"
                                : item.status === "failed"
                                  ? "bg-red-500/15 text-red-300"
                                  : "bg-amber-500/15 text-amber-300"
                            }`}
                          >
                            {item.status === "published"
                              ? "Publicado"
                              : item.status === "failed"
                                ? "Erro"
                                : "Agendado"}
                          </span>
                          <span className="text-[11px] text-zinc-400">
                            {new Date(item.scheduledAt).toLocaleString("pt-BR", {
                              day: "2-digit",
                              month: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-xs font-semibold text-zinc-100">
                          {item.themeTitle} ({item.imageUrls.length}{" "}
                          {item.imageUrls.length === 1 ? "slide" : "slides"})
                        </p>
                        {item.errorMessage && (
                          <p className="mt-0.5 text-[11px] text-red-400 truncate">
                            {item.errorMessage}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.status !== "published" && profile && (
                          <button
                            type="button"
                            onClick={() => handlePublishScheduledNow(item)}
                            className="rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-950 hover:bg-amber-400 transition"
                          >
                            Postar já
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteScheduled(item.id)}
                          className="rounded-lg p-1.5 text-zinc-500 hover:bg-red-500/15 hover:text-red-400 transition"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "config" && (
            <div className="space-y-5">
              {profile ? (
                <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                  <div className="flex items-center gap-3">
                    {profile.profile_picture_url ? (
                      <img
                        src={profile.profile_picture_url}
                        alt={profile.username}
                        className="h-11 w-11 rounded-full object-cover border border-emerald-400/40"
                      />
                    ) : (
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
                        @
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-semibold text-zinc-100">
                        @{profile.username}
                      </p>
                      <p className="text-xs text-emerald-300">
                        Conectado via Meta Graph API
                        {typeof profile.followers_count === "number"
                          ? ` • ${profile.followers_count.toLocaleString("pt-BR")} seguidores`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleDisconnect}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-300 hover:text-red-400 transition"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Desconectar
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSaveCredentials} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      ID da Conta Instagram Profissional (`INSTAGRAM_ACCOUNT_ID`)
                    </label>
                    <input
                      type="text"
                      required
                      value={igAccountId}
                      onChange={(e) => setIgAccountId(e.target.value)}
                      placeholder="Ex: 17841400123456789"
                      className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Token de Acesso da Meta (`META_ACCESS_TOKEN`)
                    </label>
                    <input
                      type="password"
                      required
                      value={accessToken}
                      onChange={(e) => setAccessToken(e.target.value)}
                      placeholder="EAA..."
                      className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingCreds}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-50 transition"
                  >
                    {savingCreds ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Validando na Meta...
                      </>
                    ) : (
                      "Testar e Conectar Conta Instagram"
                    )}
                  </button>
                </form>
              )}

              {/* Built-in quick guide */}
              <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-2 text-xs text-zinc-400 leading-relaxed">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-zinc-200">
                    Como pegar seu ID e Token na Meta (3 passos)
                  </span>
                  <a
                    href="https://developers.facebook.com/tools/explorer/"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300"
                  >
                    Graph API Explorer
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <ol className="list-decimal list-inside space-y-1">
                  <li>
                    Certifique-se de que seu Instagram é{" "}
                    <strong className="text-zinc-200">Conta Profissional</strong>{" "}
                    vinculada a uma Página do Facebook.
                  </li>
                  <li>
                    No <strong>Graph API Explorer</strong>, selecione seu App
                    Meta, adicione as permissões{" "}
                    <code className="text-amber-300">instagram_basic</code>,{" "}
                    <code className="text-amber-300">
                      instagram_content_publish
                    </code>{" "}
                    e <code className="text-amber-300">pages_show_list</code> e
                    clique em <strong>Generate Access Token</strong>.
                  </li>
                  <li>
                    Consulte{" "}
                    <code className="text-amber-300">
                      me/accounts?fields=instagram_business_account
                    </code>{" "}
                    para copiar o ID da sua conta Instagram e cole acima.
                  </li>
                </ol>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
