"use client";

import React, { useState } from "react";
import {
  X,
  Upload,
  Plus,
  Trash2,
  Palette,
  Check,
  Building2,
  MapPin,
  Phone,
} from "lucide-react";
import { BrandKit } from "@/types/studio";
import { BRAND_PRESETS } from "@/lib/brand-presets";

interface BrandKitModalProps {
  isOpen: boolean;
  onClose: () => void;
  brandKit: BrandKit;
  onChange: (next: BrandKit) => void;
}

export function BrandKitModal({
  isOpen,
  onClose,
  brandKit,
  onChange,
}: BrandKitModalProps) {
  const [activeTab, setActiveTab] = useState<"visual" | "company">("visual");
  const [newCategory, setNewCategory] = useState("");

  if (!isOpen) return null;

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onChange({ ...brandKit, logoDataUrl: reader.result as string });
    };
    reader.readAsDataURL(file);
  };

  const applyPreset = (presetId: BrandKit["presetId"]) => {
    const preset = BRAND_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    onChange({
      ...brandKit,
      presetId: preset.id,
      primaryColor: preset.primaryColor,
      accentColor: preset.accentColor,
      bgColor: preset.bgColor,
      textColor: preset.textColor,
      fontPair: preset.fontPair,
    });
  };

  const addCategory = () => {
    const trimmed = newCategory.trim();
    if (!trimmed || brandKit.categories.includes(trimmed)) return;
    onChange({
      ...brandKit,
      categories: [...brandKit.categories, trimmed],
    });
    setNewCategory("");
  };

  const removeCategory = (cat: string) => {
    onChange({
      ...brandKit,
      categories: brandKit.categories.filter((c) => c !== cat),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl">
        {/* Sticky Header + Tabs */}
        <div className="sticky top-0 z-10 border-b border-zinc-800 bg-zinc-900/95 px-6 pt-4 pb-3 backdrop-blur">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                <Palette className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-zinc-100">
                  Kit de Marca & Perfil da IA
                </h2>
                <p className="text-xs text-zinc-400">
                  Configure o visual dos posts e como a IA fala sobre sua empresa.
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
              onClick={() => setActiveTab("visual")}
              className={`flex-1 inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                activeTab === "visual"
                  ? "bg-zinc-800 text-zinc-100 shadow-sm"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Palette className="h-3.5 w-3.5 text-amber-400" />
              Identidade Visual & Templates
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("company")}
              className={`flex-1 inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                activeTab === "company"
                  ? "bg-zinc-800 text-zinc-100 shadow-sm"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Building2 className="h-3.5 w-3.5 text-amber-400" />
              Perfil da Empresa & IA
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-6 p-6">
          {activeTab === "visual" ? (
            <>
              {/* Presets */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3">
                  Paleta Visual (Presets Prontos)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {BRAND_PRESETS.map((preset) => {
                    const active = brandKit.presetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset.id)}
                        className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                          active
                            ? "border-amber-500 bg-amber-500/10"
                            : "border-zinc-800 bg-zinc-950/60 hover:border-zinc-700"
                        }`}
                      >
                        <div className="flex flex-col gap-1 pt-0.5 shrink-0">
                          <span
                            className="h-4 w-4 rounded-full border border-white/20"
                            style={{ backgroundColor: preset.bgColor }}
                          />
                          <span
                            className="h-4 w-4 rounded-full border border-white/20"
                            style={{ backgroundColor: preset.accentColor }}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-zinc-100">
                              {preset.label}
                            </span>
                            {active && (
                              <Check className="h-4 w-4 text-amber-400 shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                            {preset.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dados básicos */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Nome da Marca / Empresa
                  </label>
                  <input
                    type="text"
                    value={brandKit.name}
                    onChange={(e) =>
                      onChange({ ...brandKit, name: e.target.value })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
                    placeholder="Ex: Studio Revest"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    @ do Instagram
                  </label>
                  <input
                    type="text"
                    value={brandKit.handle}
                    onChange={(e) =>
                      onChange({ ...brandKit, handle: e.target.value })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
                    placeholder="@suamarca"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Especialidade / Subtítulo
                  </label>
                  <input
                    type="text"
                    value={brandKit.tagline}
                    onChange={(e) =>
                      onChange({ ...brandKit, tagline: e.target.value })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
                    placeholder="Ex: Revestimentos Monolíticos, Reformas & Piscinas"
                  />
                </div>
              </div>

              {/* Logo + Tipografia */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Logo (opcional — PNG transparente)
                  </label>
                  <div className="flex items-center gap-3">
                    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-zinc-700 bg-zinc-950 px-3.5 py-2 text-xs text-zinc-300 hover:border-amber-500 hover:text-amber-300 transition">
                      <Upload className="h-4 w-4" />
                      Enviar Logo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="hidden"
                      />
                    </label>
                    {brandKit.logoDataUrl && (
                      <div className="flex items-center gap-2">
                        <img
                          src={brandKit.logoDataUrl}
                          alt="Logo"
                          className="h-9 max-w-[100px] object-contain rounded bg-zinc-800 p-1"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onChange({ ...brandKit, logoDataUrl: null })
                          }
                          className="text-xs text-red-400 hover:text-red-300"
                        >
                          Remover
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Tipografia
                  </label>
                  <select
                    value={brandKit.fontPair}
                    onChange={(e) =>
                      onChange({
                        ...brandKit,
                        fontPair: e.target.value as BrandKit["fontPair"],
                      })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
                  >
                    <option value="editorial">Editorial (Playfair + Inter)</option>
                    <option value="architect">
                      Arquitetura (Space Grotesk + Inter)
                    </option>
                    <option value="modern">Moderna Clean (Inter)</option>
                  </select>
                </div>
              </div>

              {/* Cores */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { key: "bgColor", label: "Fundo" },
                  { key: "textColor", label: "Texto" },
                  { key: "accentColor", label: "Destaque" },
                  { key: "primaryColor", label: "Primária" },
                ].map(({ key, label }) => (
                  <div key={key}>
                    <label className="block text-xs text-zinc-400 mb-1">
                      {label}
                    </label>
                    <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5">
                      <input
                        type="color"
                        value={brandKit[key as keyof BrandKit] as string}
                        onChange={(e) =>
                          onChange({ ...brandKit, [key]: e.target.value })
                        }
                        className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                      <span className="text-xs font-mono text-zinc-300">
                        {brandKit[key as keyof BrandKit] as string}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Elementos extras nos templates */}
              <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 space-y-3">
                <span className="block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Elementos Extras nas Artes
                </span>
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div className="flex items-center gap-2.5">
                    <MapPin className="h-4 w-4 text-amber-400" />
                    <div>
                      <span className="block text-xs font-medium text-zinc-200">
                        Exibir selo de localização / obra
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        Mostra a cidade ou nome do bairro/obra de forma elegante no post
                      </span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={brandKit.showLocationBadge}
                    onChange={(e) =>
                      onChange({
                        ...brandKit,
                        showLocationBadge: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-amber-500"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div className="flex items-center gap-2.5">
                    <Phone className="h-4 w-4 text-amber-400" />
                    <div>
                      <span className="block text-xs font-medium text-zinc-200">
                        Exibir WhatsApp discreto no rodapé
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        Facilita o contato direto em prints e compartilhamentos
                      </span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={brandKit.showWhatsappFooter}
                    onChange={(e) =>
                      onChange({
                        ...brandKit,
                        showWhatsappFooter: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-amber-500"
                  />
                </label>
              </div>
            </>
          ) : (
            <>
              {/* Aba Perfil da Empresa & IA */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Cidade / Região de Atendimento
                  </label>
                  <input
                    type="text"
                    value={brandKit.locationLabel}
                    onChange={(e) =>
                      onChange({ ...brandKit, locationLabel: e.target.value })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
                    placeholder="Ex: Rio de Janeiro • RJ ou Alphaville • SP"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    WhatsApp Comercial
                  </label>
                  <input
                    type="text"
                    value={brandKit.whatsapp}
                    onChange={(e) =>
                      onChange({ ...brandKit, whatsapp: e.target.value })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
                    placeholder="Ex: (21) 99999-9999"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Chamada para Ação (CTA padrão)
                  </label>
                  <input
                    type="text"
                    value={brandKit.defaultCta}
                    onChange={(e) =>
                      onChange({ ...brandKit, defaultCta: e.target.value })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
                    placeholder="Ex: Solicite um orçamento pelo WhatsApp ou Direct"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Principais Diferenciais da Empresa
                </label>
                <textarea
                  rows={3}
                  value={brandKit.differentials}
                  onChange={(e) =>
                    onChange({ ...brandKit, differentials: e.target.value })
                  }
                  placeholder="Ex: Revestimento monolítico sem rejuntes, aplicação sobre piso existente sem quebra-quebra, garantia de 5 anos, equipe própria..."
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Público-Alvo
                </label>
                <input
                  type="text"
                  value={brandKit.targetAudience}
                  onChange={(e) =>
                    onChange({ ...brandKit, targetAudience: e.target.value })
                  }
                  placeholder="Ex: Arquitetos, construtoras e clientes de reformas residenciais de alto padrão"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Regras & Estilo das Legendas (Instruções para a IA)
                </label>
                <textarea
                  rows={3}
                  value={brandKit.aiRules}
                  onChange={(e) =>
                    onChange({ ...brandKit, aiRules: e.target.value })
                  }
                  placeholder="Ex: Nunca usar excesso de emojis, sempre incluir hashtags locais da nossa cidade, destacar durabilidade e estética..."
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
                />
              </div>

              {/* Categorias para a IA */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                  Serviços / Contextos que a IA deve identificar
                </label>
                <div className="flex flex-wrap gap-2 mb-3">
                  {brandKit.categories.map((cat) => (
                    <span
                      key={cat}
                      className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-800/80 px-3 py-1 text-xs text-zinc-200"
                    >
                      {cat}
                      <button
                        type="button"
                        onClick={() => removeCategory(cat)}
                        className="text-zinc-400 hover:text-red-400 transition"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCategory();
                      }
                    }}
                    placeholder="Adicionar novo contexto (ex: Pisos Epóxi, Fachadas...)"
                    className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={addCategory}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 px-3.5 py-2 text-sm font-medium text-zinc-100 hover:bg-zinc-700 transition"
                  >
                    <Plus className="h-4 w-4" />
                    Adicionar
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="sticky bottom-0 flex justify-end border-t border-zinc-800 bg-zinc-900/95 px-6 py-3.5 backdrop-blur">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-zinc-950 hover:bg-amber-400 transition"
          >
            Salvar e Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
