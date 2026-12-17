import { BrandKit, PresetId } from "@/types/studio";

export interface BrandPreset {
  id: PresetId;
  label: string;
  description: string;
  primaryColor: string;
  accentColor: string;
  bgColor: string;
  textColor: string;
  fontPair: BrandKit["fontPair"];
}

export const BRAND_PRESETS: BrandPreset[] = [
  {
    id: "minimal-light",
    label: "Arquitetura Minimalista",
    description: "Limpo, claro e sofisticado — ideal para obras e revestimentos.",
    primaryColor: "#18181B",
    accentColor: "#B45309",
    bgColor: "#FAF9F6",
    textColor: "#18181B",
    fontPair: "editorial",
  },
  {
    id: "premium-dark",
    label: "Obra Premium Escuro",
    description: "Contraste alto com destaque dourado/âmbar para alto padrão.",
    primaryColor: "#F4F4F5",
    accentColor: "#D97706",
    bgColor: "#111113",
    textColor: "#FAFAFA",
    fontPair: "modern",
  },
  {
    id: "editorial-sand",
    label: "Areia & Pedra",
    description: "Tons quentes naturais — combina muito com piscinas e áreas externas.",
    primaryColor: "#292524",
    accentColor: "#0F766E",
    bgColor: "#F5F0E6",
    textColor: "#1C1917",
    fontPair: "editorial",
  },
  {
    id: "architect-slate",
    label: "Técnico Contemporâneo",
    description: "Visual geométrico e direto para autoridade técnica e reformas.",
    primaryColor: "#0F172A",
    accentColor: "#2563EB",
    bgColor: "#F8FAFC",
    textColor: "#0F172A",
    fontPair: "architect",
  },
];

export const DEFAULT_CATEGORIES = [
  "Revestimento Monolítico",
  "Reformas",
  "Piscinas",
  "Áreas Externas e Gourmet",
  "Cozinhas e Banheiros",
  "Acabamentos de Alto Padrão",
];

export const DEFAULT_BRAND_KIT: BrandKit = {
  name: "Studio Revest",
  handle: "@studiorevest",
  tagline: "Revestimentos Monolíticos & Reformas",
  defaultCta: "Solicite um orçamento no Direct ou pelo link na bio",
  logoDataUrl: null,
  presetId: "minimal-light",
  primaryColor: "#18181B",
  accentColor: "#B45309",
  bgColor: "#FAF9F6",
  textColor: "#18181B",
  fontPair: "editorial",
  categories: DEFAULT_CATEGORIES,
  templateStyle: "editorial",
  locationLabel: "São Paulo • SP",
  whatsapp: "(11) 99999-9999",
  showLocationBadge: true,
  showWhatsappFooter: true,
  differentials:
    "Acabamento contínuo sem rejuntes, alta resistência à água e desgaste, obra limpa com execução rápida e padrão arquitetônico.",
  targetAudience:
    "Proprietários exigentes, arquitetos, designers de interiores e construtoras.",
  aiRules:
    "Escreva de forma natural, segura e sem clichês exagerados. Valorize o acabamento técnico, a durabilidade e a transformação estética do espaço.",
};
