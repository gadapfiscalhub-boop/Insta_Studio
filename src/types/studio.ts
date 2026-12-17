export type PostFormat = "before_after" | "carousel" | "single" | "story";

export type ToneOfVoice = "authority" | "inspirational" | "sales";

export type PresetId =
  | "minimal-light"
  | "premium-dark"
  | "editorial-sand"
  | "architect-slate";

export type FontPair = "modern" | "editorial" | "architect";

export type TemplateStyle = "editorial" | "impact" | "minimal";

export interface BrandKit {
  name: string;
  handle: string;
  tagline: string;
  defaultCta: string;
  logoDataUrl: string | null;
  presetId: PresetId;
  primaryColor: string;
  accentColor: string;
  bgColor: string;
  textColor: string;
  fontPair: FontPair;
  categories: string[];
  // Etapa 1 + 2: Perfil da Empresa & IA + Elementos extras
  templateStyle: TemplateStyle;
  locationLabel: string;
  whatsapp: string;
  showLocationBadge: boolean;
  showWhatsappFooter: boolean;
  differentials: string;
  targetAudience: string;
  aiRules: string;
}

export interface SelectedPhoto {
  id: string;
  name: string;
  source: "drive" | "local";
  previewUrl: string;
  mimeType: string;
  driveFileId?: string;
}

export interface DriveItem {
  id: string;
  name: string;
  mimeType: string;
  isFolder: boolean;
  modifiedTime?: string;
  size?: string;
  thumbnailUrl?: string;
}

export type SlideType =
  | "cover"
  | "content"
  | "before_after"
  | "grid_compare"
  | "tip_card"
  | "cta";

export interface SlideContent {
  id: string;
  type: SlideType;
  badge: string;
  headline: string;
  subheadline: string;
  photoId?: string;
  secondaryPhotoId?: string;
  beforeLabel?: string;
  afterLabel?: string;
  splitDirection?: "vertical" | "horizontal";
  focalY?: number; // 0 to 100 (default 50)
  zoom?: number; // 1 to 1.4 (default 1)
  locationOverride?: string;
}

export interface GeneratedPost {
  detectedCategory: string;
  visualSummary: string;
  recommendedFormat: PostFormat;
  themeTitle: string;
  slides: SlideContent[];
  caption: string;
  hashtags: string[];
  firstComment: string;
}

export interface SavedPostEntry {
  id: string;
  createdAt: string;
  post: GeneratedPost;
  usedDriveFileIds: string[];
  photoCount: number;
}
