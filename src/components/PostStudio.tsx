"use client";

import React, { useEffect, useRef, useState } from "react";
import { toPng, toJpeg } from "html-to-image";
import JSZip from "jszip";
import {
  Sparkles,
  Palette,
  Download,
  Copy,
  Check,
  Layers,
  Columns2,
  Square,
  Smartphone,
  Wand2,
  ArrowLeftRight,
  Plus,
  Trash2,
  CalendarClock,
  AlertCircle,
  Loader2,
  Archive,
  Clock,
  MapPin,
  Phone,
  Instagram,
} from "lucide-react";
import {
  BrandKit,
  GeneratedPost,
  PostFormat,
  SavedPostEntry,
  SelectedPhoto,
  SlideContent,
  TemplateStyle,
  ToneOfVoice,
} from "@/types/studio";
import { InstagramProfile } from "@/lib/instagram";
import { DEFAULT_BRAND_KIT } from "@/lib/brand-presets";
import { BrandKitModal } from "@/components/BrandKitModal";
import { HistoryDrawer } from "@/components/HistoryDrawer";
import { InstagramPublishModal } from "@/components/InstagramPublishModal";
import { PwaInstallButton } from "@/components/PwaInstallButton";
import { PhotoSelector } from "@/components/PhotoSelector";
import { AspectRatio, SlideCanvas } from "@/components/SlideCanvas";

const BRAND_STORAGE_KEY = "insta_studio_brand_kit_v1";
const HISTORY_STORAGE_KEY = "insta_studio_history_v1";

const FORMAT_OPTIONS: Array<{
  id: PostFormat | "auto";
  label: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  {
    id: "auto",
    label: "Automático (IA)",
    desc: "IA escolhe o melhor",
    icon: <Wand2 className="h-4 w-4" />,
  },
  {
    id: "before_after",
    label: "Antes e Depois",
    desc: "Comparativo visual",
    icon: <Columns2 className="h-4 w-4" />,
  },
  {
    id: "carousel",
    label: "Carrossel",
    desc: "3 a 5 slides",
    icon: <Layers className="h-4 w-4" />,
  },
  {
    id: "single",
    label: "Post Único",
    desc: "Foto destaque 4:5",
    icon: <Square className="h-4 w-4" />,
  },
  {
    id: "story",
    label: "Story / Reels",
    desc: "Vertical 9:16",
    icon: <Smartphone className="h-4 w-4" />,
  },
];

export function PostStudio() {
  const [brandKit, setBrandKit] = useState<BrandKit>(DEFAULT_BRAND_KIT);
  const [brandModalOpen, setBrandModalOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyEntries, setHistoryEntries] = useState<SavedPostEntry[]>([]);
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [igProfile, setIgProfile] = useState<InstagramProfile | null>(null);

  const [driveConnected, setDriveConnected] = useState(false);
  const [driveNotice, setDriveNotice] = useState<string | null>(null);
  const [selectedPhotos, setSelectedPhotos] = useState<SelectedPhoto[]>([]);

  const [requestedFormat, setRequestedFormat] = useState<PostFormat | "auto">("auto");
  const [tone, setTone] = useState<ToneOfVoice>("authority");
  const [extraNotes, setExtraNotes] = useState("");

  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  const [post, setPost] = useState<GeneratedPost | null>(null);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("4:5");

  const [exporting, setExporting] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [copiedComment, setCopiedComment] = useState(false);

  const previewRef = useRef<HTMLDivElement>(null);
  const exportRefs = useRef<Array<HTMLDivElement | null>>([]);

  // Load saved Brand Kit & History from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(BRAND_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<BrandKit>;
        setBrandKit({ ...DEFAULT_BRAND_KIT, ...parsed });
      }
      const savedHistory = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (savedHistory) {
        const parsedHistory = JSON.parse(savedHistory) as SavedPostEntry[];
        if (Array.isArray(parsedHistory)) {
          setHistoryEntries(parsedHistory);
        }
      }
    } catch {
      // Ignore malformed local storage
    }
  }, []);

  const persistHistory = (next: SavedPostEntry[]) => {
    setHistoryEntries(next);
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next.slice(0, 30)));
    } catch {
      // Ignore quota errors
    }
  };

  const usedDriveFileIds = new Set(
    historyEntries.flatMap((entry) => entry.usedDriveFileIds || [])
  );

  // Persist Brand Kit
  const updateBrandKit = (next: BrandKit) => {
    setBrandKit(next);
    try {
      localStorage.setItem(BRAND_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  };

  // Check Google Drive connection status + URL query params
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const driveParam = params.get("drive");
    if (driveParam === "connected") {
      setDriveNotice("Google Drive conectado com sucesso!");
      window.history.replaceState({}, "", "/");
    } else if (driveParam === "error") {
      const reason = params.get("reason") || "falha na autorização";
      setDriveNotice(`Não foi possível conectar ao Google Drive (${reason}).`);
      window.history.replaceState({}, "", "/");
    }

    fetch("/api/auth/google/status")
      .then((r) => r.json())
      .then((data) => {
        if (data?.connected) setDriveConnected(true);
      })
      .catch(() => {});

    fetch("/api/instagram/status")
      .then((r) => r.json())
      .then((data) => {
        if (data?.connected && data?.profile) {
          setIgProfile(data.profile);
        }
      })
      .catch(() => {});
  }, []);

  // Helper to compress local/drive image slightly before sending to Gemini if needed
  const handleAnalyzeWithAI = async () => {
    if (selectedPhotos.length === 0) return;
    setAnalyzing(true);
    setAnalyzeError(null);

    try {
      const payloadPhotos = selectedPhotos.map((p) => ({
        id: p.id,
        name: p.name,
        mimeType: p.mimeType,
        base64: p.source === "local" ? p.previewUrl : undefined,
        driveFileId: p.driveFileId,
      }));

      const res = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          photos: payloadPhotos,
          brandKit,
          requestedFormat,
          tone,
          extraNotes,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao analisar fotos com a IA.");
      }

      const generated = data as GeneratedPost;
      setPost(generated);
      setActiveSlideIdx(0);
      if (generated.recommendedFormat === "story") {
        setAspectRatio("9:16");
      } else {
        setAspectRatio("4:5");
      }

      // Save to local history & record used Drive file IDs
      const usedIds = selectedPhotos
        .map((p) => p.driveFileId)
        .filter((id): id is string => Boolean(id));
      const newEntry: SavedPostEntry = {
        id: `post-${Date.now()}`,
        createdAt: new Date().toISOString(),
        post: generated,
        usedDriveFileIds: usedIds,
        photoCount: selectedPhotos.length,
      };
      persistHistory([newEntry, ...historyEntries]);
    } catch (err) {
      setAnalyzeError(
        err instanceof Error ? err.message : "Erro ao gerar conteúdo."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const activeSlide: SlideContent | null = post?.slides[activeSlideIdx] || null;

  const updateActiveSlide = (patch: Partial<SlideContent>) => {
    if (!post) return;
    const nextSlides = post.slides.map((s, idx) =>
      idx === activeSlideIdx ? { ...s, ...patch } : s
    );
    setPost({ ...post, slides: nextSlides });
  };

  const addSlide = () => {
    if (!post) return;
    const nextSlide: SlideContent = {
      id: `slide-${Date.now()}`,
      type: "content",
      badge: post.detectedCategory.toUpperCase(),
      headline: "Novo Destaque do Projeto",
      subheadline: "Descreva um diferencial técnico ou benefício do resultado.",
      photoId: selectedPhotos[0]?.id,
    };
    const nextSlides = [...post.slides, nextSlide];
    setPost({ ...post, slides: nextSlides });
    setActiveSlideIdx(nextSlides.length - 1);
  };

  const removeActiveSlide = () => {
    if (!post || post.slides.length <= 1) return;
    const nextSlides = post.slides.filter((_, idx) => idx !== activeSlideIdx);
    setPost({ ...post, slides: nextSlides });
    setActiveSlideIdx(Math.max(0, activeSlideIdx - 1));
  };

  const exportSinglePng = async () => {
    const node = exportRefs.current[activeSlideIdx] || previewRef.current;
    if (!node) return;
    setExporting(true);
    try {
      const dataUrl = await toPng(node, {
        pixelRatio: 2,
        cacheBust: true,
      });
      const link = document.createElement("a");
      link.download = `insta-studio-slide-${activeSlideIdx + 1}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error("Erro ao exportar PNG:", err);
      alert("Não foi possível exportar a imagem. Tente novamente.");
    } finally {
      setExporting(false);
    }
  };

  const exportAllZip = async () => {
    if (!post) return;
    setExporting(true);
    try {
      const zip = new JSZip();

      for (let i = 0; i < post.slides.length; i++) {
        const node = exportRefs.current[i];
        if (!node) continue;
        const dataUrl = await toPng(node, {
          pixelRatio: 2,
          cacheBust: true,
        });
        const base64 = dataUrl.split(",")[1];
        zip.file(`slide-${String(i + 1).padStart(2, "0")}.png`, base64, {
          base64: true,
        });
      }

      const fullCaption = `${post.caption}\n\n${post.hashtags.join(" ")}\n\n---\nSugestão de primeiro comentário:\n${post.firstComment}`;
      zip.file("legenda-instagram.txt", fullCaption);

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.download = `insta-studio-${post.recommendedFormat}.zip`;
      link.href = url;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Erro ao gerar ZIP:", err);
      alert("Erro ao gerar o pacote ZIP.");
    } finally {
      setExporting(false);
    }
  };

  const renderSlidesAsJpeg = async (): Promise<string[]> => {
    if (!post) return [];
    const results: string[] = [];
    for (let i = 0; i < post.slides.length; i++) {
      const node = exportRefs.current[i];
      if (!node) continue;
      const dataUrl = await toJpeg(node, {
        pixelRatio: 2,
        quality: 0.94,
        cacheBust: true,
        backgroundColor: brandKit.bgColor,
      });
      results.push(dataUrl);
    }
    return results;
  };

  const copyFullCaption = async () => {
    if (!post) return;
    const text = `${post.caption}\n\n${post.hashtags.join(" ")}`;
    await navigator.clipboard.writeText(text);
    setCopiedCaption(true);
    setTimeout(() => setCopiedCaption(false), 2000);
  };

  const copyFirstComment = async () => {
    if (!post) return;
    await navigator.clipboard.writeText(post.firstComment);
    setCopiedComment(true);
    setTimeout(() => setCopiedComment(false), 2000);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-zinc-950 shadow-lg shadow-amber-500/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-zinc-100">
                Insta Studio
              </h1>
              <p className="text-[11px] text-zinc-400">
                Google Drive + IA para Posts de Obras & Arquitetura
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs ${
                driveConnected
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-zinc-800 bg-zinc-900 text-zinc-400"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  driveConnected ? "bg-emerald-400" : "bg-zinc-600"
                }`}
              />
              {driveConnected ? "Drive Conectado" : "Drive Desconectado"}
            </span>

            <PwaInstallButton />

            <button
              type="button"
              onClick={() => setPublishModalOpen(true)}
              className={`hidden md:inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                igProfile
                  ? "border-pink-500/40 bg-pink-500/10 text-pink-200 hover:bg-pink-500/20"
                  : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-pink-500/40 hover:text-pink-200"
              }`}
            >
              <Instagram className="h-3.5 w-3.5 text-pink-400" />
              {igProfile ? `@${igProfile.username}` : "Instagram"}
            </button>

            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-700 hover:bg-zinc-800 transition"
            >
              <Clock className="h-3.5 w-3.5 text-amber-400" />
              Histórico
              {historyEntries.length > 0 && (
                <span className="rounded-full bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300">
                  {historyEntries.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setBrandModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-100 hover:border-amber-500/60 hover:bg-zinc-800 transition"
            >
              <Palette className="h-4 w-4 text-amber-400" />
              Kit de Marca
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6">
        {driveNotice && (
          <div className="mb-5 flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            <span>{driveNotice}</span>
            <button
              type="button"
              onClick={() => setDriveNotice(null)}
              className="text-amber-300 hover:text-amber-100"
            >
              Fechar
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: Source Photos + AI Controls */}
          <div className="lg:col-span-5 space-y-5">
            {/* Step 1: Photos */}
            <section>
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  1. Escolher Fotos
                </h2>
                <span className="text-[11px] text-zinc-500">
                  Até 6 fotos por post
                </span>
              </div>
              <PhotoSelector
                selectedPhotos={selectedPhotos}
                onChange={setSelectedPhotos}
                driveConnected={driveConnected}
                onDriveStatusChange={setDriveConnected}
                usedDriveFileIds={usedDriveFileIds}
              />
            </section>

            {/* Step 2: AI Generation Config */}
            <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  2. Formato & Inteligência Artificial
                </h2>
              </div>

              {/* Format Selector */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {FORMAT_OPTIONS.map((opt) => {
                  const active = requestedFormat === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRequestedFormat(opt.id)}
                      className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
                        active
                          ? "border-amber-500 bg-amber-500/10 text-amber-200"
                          : "border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-700"
                      }`}
                    >
                      <div className="mb-1.5 text-amber-400">{opt.icon}</div>
                      <span className="text-xs font-semibold leading-tight">
                        {opt.label}
                      </span>
                      <span className="mt-0.5 text-[10px] text-zinc-400">
                        {opt.desc}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Tone of voice */}
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Tom de voz da legenda e dos slides
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "authority", label: "Técnico / Autoridade" },
                    { id: "inspirational", label: "Inspiracional" },
                    { id: "sales", label: "Direto p/ Vendas" },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTone(t.id as ToneOfVoice)}
                      className={`rounded-lg border px-2.5 py-2 text-[11px] font-medium transition ${
                        tone === t.id
                          ? "border-amber-500 bg-amber-500/15 text-amber-200"
                          : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional context notes */}
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Detalhes extras da obra (opcional)
                </label>
                <textarea
                  rows={2}
                  value={extraNotes}
                  onChange={(e) => setExtraNotes(e.target.value)}
                  placeholder="Ex: Revestimento monolítico sem rejuntes em área de piscina, 85m², executado em 4 dias..."
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
                />
              </div>

              {analyzeError && (
                <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-xs text-red-300">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{analyzeError}</span>
                </div>
              )}

              <button
                type="button"
                disabled={selectedPhotos.length === 0 || analyzing}
                onClick={handleAnalyzeWithAI}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-semibold text-zinc-950 shadow-lg shadow-amber-500/15 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40 transition"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analisando fotos com Gemini...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Analisar Fotos e Montar Post com IA
                  </>
                )}
              </button>
            </section>
          </div>

          {/* RIGHT COLUMN: Studio Preview, Inline Editor & Caption */}
          <div className="lg:col-span-7 space-y-5">
            {!post ? (
              <div className="flex min-h-[540px] flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 p-8 text-center">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-zinc-900 border border-zinc-800 text-amber-400">
                  <Sparkles className="h-8 w-8" />
                </div>
                <h3 className="text-lg font-semibold text-zinc-100">
                  Seu estúdio de posts está pronto
                </h3>
                <p className="mt-2 max-w-md text-sm text-zinc-400 leading-relaxed">
                  Selecione 1 ou mais fotos no Google Drive (ou do computador) e
                  clique em{" "}
                  <strong className="text-zinc-200">
                    Analisar Fotos e Montar Post com IA
                  </strong>
                  . A IA vai identificar o contexto (Revestimento Monolítico,
                  Reformas, Piscinas...) e gerar os slides, artes e legenda.
                </p>
              </div>
            ) : (
              <>
                {/* AI Context Insight Bar */}
                <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                        {post.detectedCategory}
                      </span>
                      <span className="text-sm font-semibold text-zinc-100">
                        {post.themeTitle}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 rounded-lg bg-zinc-900 p-1">
                      {(["4:5", "1:1", "9:16"] as AspectRatio[]).map((ratio) => (
                        <button
                          key={ratio}
                          type="button"
                          onClick={() => setAspectRatio(ratio)}
                          className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                            aspectRatio === ratio
                              ? "bg-amber-500 text-zinc-950"
                              : "text-zinc-400 hover:text-zinc-200"
                          }`}
                        >
                          {ratio}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-zinc-400 leading-relaxed">
                    {post.visualSummary}
                  </p>

                  {/* 3-Style Switcher + Quick Toggles */}
                  <div className="mt-3 pt-3 border-t border-amber-500/15 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1 rounded-lg bg-zinc-950/90 p-1 border border-zinc-800">
                      {(
                        [
                          { id: "editorial", label: "Editorial Luxo" },
                          { id: "impact", label: "Alto Impacto" },
                          { id: "minimal", label: "Minimalista" },
                        ] as Array<{ id: TemplateStyle; label: string }>
                      ).map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() =>
                            updateBrandKit({ ...brandKit, templateStyle: st.id })
                          }
                          className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                            brandKit.templateStyle === st.id
                              ? "bg-amber-500 text-zinc-950 font-semibold"
                              : "text-zinc-400 hover:text-zinc-100"
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateBrandKit({
                            ...brandKit,
                            showLocationBadge: !brandKit.showLocationBadge,
                          })
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                          brandKit.showLocationBadge
                            ? "border-amber-500/50 bg-amber-500/15 text-amber-200"
                            : "border-zinc-800 bg-zinc-950 text-zinc-500 hover:text-zinc-300"
                        }`}
                      >
                        <MapPin className="h-3 w-3" />
                        Local
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateBrandKit({
                            ...brandKit,
                            showWhatsappFooter: !brandKit.showWhatsappFooter,
                          })
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                          brandKit.showWhatsappFooter
                            ? "border-amber-500/50 bg-amber-500/15 text-amber-200"
                            : "border-zinc-800 bg-zinc-950 text-zinc-500 hover:text-zinc-300"
                        }`}
                      >
                        <Phone className="h-3 w-3" />
                        WhatsApp
                      </button>
                    </div>
                  </div>
                </div>

                {/* Preview + Quick Slide Editor */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                  {/* Live Canvas */}
                  <div className="md:col-span-7 space-y-3">
                    <div className="mx-auto max-w-[420px] overflow-hidden rounded-2xl border border-zinc-800 shadow-2xl">
                      {activeSlide && (
                        <SlideCanvas
                          canvasRef={previewRef}
                          slide={activeSlide}
                          brandKit={brandKit}
                          photos={selectedPhotos}
                          aspectRatio={aspectRatio}
                          slideIndex={activeSlideIdx}
                          totalSlides={post.slides.length}
                        />
                      )}
                    </div>

                    {/* Slide Switcher */}
                    <div className="flex items-center justify-center gap-1.5 flex-wrap">
                      {post.slides.map((s, idx) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setActiveSlideIdx(idx)}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                            idx === activeSlideIdx
                              ? "border-amber-500 bg-amber-500/15 text-amber-200"
                              : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
                          }`}
                        >
                          Slide {idx + 1}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={addSlide}
                        title="Adicionar slide"
                        className="inline-flex items-center gap-1 rounded-lg border border-dashed border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-400 hover:border-amber-500 hover:text-amber-300 transition"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      {post.slides.length > 1 && (
                        <button
                          type="button"
                          onClick={removeActiveSlide}
                          title="Remover slide atual"
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-500 hover:border-red-500/40 hover:text-red-400 transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Slide Controls */}
                  {activeSlide && (
                    <div className="md:col-span-5 space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                        Editar Slide {activeSlideIdx + 1}
                      </h3>

                      <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">
                          Layout do Slide
                        </label>
                        <select
                          value={activeSlide.type}
                          onChange={(e) =>
                            updateActiveSlide({
                              type: e.target.value as SlideContent["type"],
                            })
                          }
                          className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
                        >
                          <option value="cover">Capa / Destaque Full</option>
                          <option value="before_after">Antes e Depois</option>
                          <option value="content">Conteúdo (Foto + Texto)</option>
                          <option value="grid_compare">Grade de Projeto (2–4 fotos)</option>
                          <option value="tip_card">Dica Técnica / Autoridade</option>
                          <option value="cta">Fechamento / CTA</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">
                          Selo / Categoria
                        </label>
                        <input
                          type="text"
                          value={activeSlide.badge}
                          onChange={(e) =>
                            updateActiveSlide({ badge: e.target.value })
                          }
                          className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
                        />
                      </div>

                      {brandKit.showLocationBadge && (
                        <div>
                          <label className="block text-[11px] text-zinc-400 mb-1">
                            Localização desta obra
                          </label>
                          <input
                            type="text"
                            value={
                              activeSlide.locationOverride ??
                              brandKit.locationLabel
                            }
                            onChange={(e) =>
                              updateActiveSlide({
                                locationOverride: e.target.value,
                              })
                            }
                            placeholder="Ex: Barra da Tijuca • RJ"
                            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
                          />
                        </div>
                      )}

                      <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">
                          Título Principal
                        </label>
                        <input
                          type="text"
                          value={activeSlide.headline}
                          onChange={(e) =>
                            updateActiveSlide({ headline: e.target.value })
                          }
                          className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">
                          Subtítulo
                        </label>
                        <textarea
                          rows={2}
                          value={activeSlide.subheadline}
                          onChange={(e) =>
                            updateActiveSlide({ subheadline: e.target.value })
                          }
                          className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
                        />
                      </div>

                      {activeSlide.type === "before_after" ? (
                        <div className="space-y-2 pt-1">
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateActiveSlide({
                                  photoId: activeSlide.secondaryPhotoId,
                                  secondaryPhotoId: activeSlide.photoId,
                                })
                              }
                              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 hover:bg-zinc-700 transition"
                            >
                              <ArrowLeftRight className="h-3.5 w-3.5" />
                              Inverter Antes/Depois
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateActiveSlide({
                                  splitDirection:
                                    activeSlide.splitDirection === "horizontal"
                                      ? "vertical"
                                      : "horizontal",
                                })
                              }
                              className="rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 hover:bg-zinc-700 transition"
                            >
                              {activeSlide.splitDirection === "horizontal"
                                ? "Lado a Lado"
                                : "Cima / Baixo"}
                            </button>
                          </div>
                        </div>
                      ) : (
                        activeSlide.type !== "cta" &&
                        selectedPhotos.length > 1 && (
                          <div>
                            <label className="block text-[11px] text-zinc-400 mb-1">
                              Foto deste slide
                            </label>
                            <select
                              value={activeSlide.photoId || ""}
                              onChange={(e) =>
                                updateActiveSlide({ photoId: e.target.value })
                              }
                              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
                            >
                              {selectedPhotos.map((p, i) => (
                                <option key={p.id} value={p.id}>
                                  Foto {i + 1} — {p.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        )
                      )}

                      {activeSlide.type !== "cta" && (
                        <div className="grid grid-cols-2 gap-2.5 pt-1">
                          <div>
                            <div className="flex items-center justify-between text-[10px] text-zinc-400 mb-1">
                              <span>Enquadramento</span>
                              <span>{activeSlide.focalY ?? 50}%</span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={activeSlide.focalY ?? 50}
                              onChange={(e) =>
                                updateActiveSlide({
                                  focalY: Number(e.target.value),
                                })
                              }
                              className="w-full accent-amber-500"
                            />
                          </div>
                          <div>
                            <div className="flex items-center justify-between text-[10px] text-zinc-400 mb-1">
                              <span>Zoom</span>
                              <span>{(activeSlide.zoom ?? 1).toFixed(2)}x</span>
                            </div>
                            <input
                              type="range"
                              min={1}
                              max={1.35}
                              step={0.05}
                              value={activeSlide.zoom ?? 1}
                              onChange={(e) =>
                                updateActiveSlide({
                                  zoom: Number(e.target.value),
                                })
                              }
                              className="w-full accent-amber-500"
                            />
                          </div>
                        </div>
                      )}

                      {/* Export buttons */}
                      <div className="space-y-2 border-t border-zinc-800 pt-3">
                        <button
                          type="button"
                          disabled={exporting}
                          onClick={exportSinglePng}
                          className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-50 transition"
                        >
                          {exporting ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Download className="h-4 w-4" />
                          )}
                          Baixar Slide Atual (PNG)
                        </button>

                        {post.slides.length > 1 && (
                          <button
                            type="button"
                            disabled={exporting}
                            onClick={exportAllZip}
                            className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-semibold text-zinc-100 hover:bg-zinc-700 disabled:opacity-50 transition"
                          >
                            <Archive className="h-4 w-4 text-amber-400" />
                            Baixar Carrossel Completo + Legenda (ZIP)
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setPublishModalOpen(true)}
                          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-pink-500 to-purple-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md hover:opacity-95 transition"
                        >
                          <CalendarClock className="h-4 w-4" />
                          Publicar / Agendar no Instagram
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Caption & Hashtags */}
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                      Legenda & Hashtags Prontas
                    </h3>
                    <button
                      type="button"
                      onClick={copyFullCaption}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:bg-zinc-700 transition"
                    >
                      {copiedCaption ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          Copiado!
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-amber-400" />
                          Copiar Legenda + Hashtags
                        </>
                      )}
                    </button>
                  </div>

                  <textarea
                    rows={6}
                    value={post.caption}
                    onChange={(e) => setPost({ ...post, caption: e.target.value })}
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-sm text-zinc-100 leading-relaxed focus:border-amber-500 focus:outline-none"
                  />

                  <div className="flex flex-wrap gap-1.5">
                    {post.hashtags.map((tag, i) => (
                      <span
                        key={`${tag}-${i}`}
                        className="rounded-full border border-zinc-800 bg-zinc-950 px-2.5 py-0.5 text-xs text-amber-300/90"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  {post.firstComment && (
                    <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                          Sugestão de 1º Comentário
                        </span>
                        <button
                          type="button"
                          onClick={copyFirstComment}
                          className="text-[11px] text-amber-400 hover:text-amber-300"
                        >
                          {copiedComment ? "Copiado!" : "Copiar"}
                        </button>
                      </div>
                      <p className="text-xs text-zinc-300">{post.firstComment}</p>
                    </div>
                  )}
                </div>

                {/* Hidden high-resolution export staging nodes (540px * pixelRatio 2 = 1080px wide) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none fixed -left-[9999px] top-0 flex flex-col gap-4"
                >
                  {post.slides.map((slide, idx) => (
                    <div key={`export-${slide.id}`} style={{ width: 540 }}>
                      <SlideCanvas
                        canvasRef={(el) => {
                          exportRefs.current[idx] = el;
                        }}
                        slide={slide}
                        brandKit={brandKit}
                        photos={selectedPhotos}
                        aspectRatio={aspectRatio}
                        slideIndex={idx}
                        totalSlides={post.slides.length}
                      />
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </main>

      <BrandKitModal
        isOpen={brandModalOpen}
        onClose={() => setBrandModalOpen(false)}
        brandKit={brandKit}
        onChange={updateBrandKit}
      />

      <HistoryDrawer
        isOpen={historyOpen}
        onClose={() => setHistoryOpen(false)}
        entries={historyEntries}
        onLoad={(entry) => {
          setPost(entry.post);
          setActiveSlideIdx(0);
          setAspectRatio(
            entry.post.recommendedFormat === "story" ? "9:16" : "4:5"
          );
        }}
        onDelete={(id) =>
          persistHistory(historyEntries.filter((e) => e.id !== id))
        }
      />

      <InstagramPublishModal
        isOpen={publishModalOpen}
        onClose={() => setPublishModalOpen(false)}
        post={post}
        defaultPublishType={aspectRatio === "9:16" ? "story" : "feed"}
        onRenderSlideJpegs={renderSlidesAsJpeg}
        profile={igProfile}
        onProfileChange={setIgProfile}
      />
    </div>
  );
}
