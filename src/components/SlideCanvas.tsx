"use client";

import React from "react";
import { MapPin, Phone } from "lucide-react";
import { BrandKit, SelectedPhoto, SlideContent } from "@/types/studio";

export type AspectRatio = "4:5" | "1:1" | "9:16";

interface SlideCanvasProps {
  slide: SlideContent;
  brandKit: BrandKit;
  photos: SelectedPhoto[];
  aspectRatio: AspectRatio;
  slideIndex: number;
  totalSlides: number;
  canvasRef?: React.Ref<HTMLDivElement>;
}

function getHeadingFontClass(fontPair: BrandKit["fontPair"]) {
  if (fontPair === "editorial") return "font-serif";
  if (fontPair === "architect") return "font-display";
  return "font-sans";
}

function getAspectClass(aspectRatio: AspectRatio) {
  if (aspectRatio === "1:1") return "aspect-square";
  if (aspectRatio === "9:16") return "aspect-[9/16]";
  return "aspect-[4/5]";
}

export function SlideCanvas({
  slide,
  brandKit,
  photos,
  aspectRatio,
  slideIndex,
  totalSlides,
  canvasRef,
}: SlideCanvasProps) {
  const styleMode = brandKit.templateStyle || "editorial";
  const isImpact = styleMode === "impact";
  const isMinimal = styleMode === "minimal";

  const headingFont = isImpact
    ? "font-display uppercase tracking-tight"
    : getHeadingFontClass(brandKit.fontPair);
  const aspectClass = getAspectClass(aspectRatio);

  const primaryPhoto =
    photos.find((p) => p.id === slide.photoId) || photos[0] || null;
  const secondaryPhoto =
    photos.find((p) => p.id === slide.secondaryPhotoId) ||
    photos[1] ||
    primaryPhoto;

  const photoStyle: React.CSSProperties = {
    objectPosition: `50% ${slide.focalY ?? 50}%`,
    transform: slide.zoom && slide.zoom > 1 ? `scale(${slide.zoom})` : undefined,
  };

  const locationText = (
    slide.locationOverride !== undefined
      ? slide.locationOverride
      : brandKit.locationLabel
  )?.trim();

  const showLocation = Boolean(brandKit.showLocationBadge && locationText);
  const showWhatsapp = Boolean(
    brandKit.showWhatsappFooter && brandKit.whatsapp?.trim()
  );

  const isCarousel = totalSlides > 1;
  const slideCounter = `${String(slideIndex + 1).padStart(2, "0")} / ${String(
    totalSlides
  ).padStart(2, "0")}`;

  const BrandHeader = ({ lightOnPhoto = false }: { lightOnPhoto?: boolean }) => (
    <div className="flex items-center justify-between gap-2.5">
      <div className="flex items-center gap-2 min-w-0">
        {brandKit.logoDataUrl ? (
          <img
            src={brandKit.logoDataUrl}
            alt={brandKit.name}
            className="h-7 max-w-[110px] object-contain"
          />
        ) : (
          <span
            className={`text-xs font-bold uppercase tracking-[0.18em] truncate ${getHeadingFontClass(
              brandKit.fontPair
            )}`}
            style={{ color: lightOnPhoto ? "#FFFFFF" : brandKit.textColor }}
          >
            {brandKit.name}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {showLocation && (
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[9px] font-medium tracking-wide"
            style={{
              backgroundColor: lightOnPhoto
                ? "rgba(0,0,0,0.48)"
                : `${brandKit.textColor}12`,
              color: lightOnPhoto ? "#FFFFFF" : brandKit.textColor,
              border: lightOnPhoto
                ? "1px solid rgba(255,255,255,0.22)"
                : `1px solid ${brandKit.textColor}1F`,
            }}
          >
            <MapPin className="h-2.5 w-2.5 shrink-0" />
            <span className="max-w-[115px] truncate">{locationText}</span>
          </span>
        )}

        {slide.badge && (
          <span
            className={`shrink-0 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em] ${
              isImpact ? "rounded-md" : "rounded-full"
            }`}
            style={
              isMinimal
                ? {
                    backgroundColor: "transparent",
                    color: lightOnPhoto ? "#FFFFFF" : brandKit.accentColor,
                    border: `1px solid ${
                      lightOnPhoto ? "rgba(255,255,255,0.55)" : brandKit.accentColor
                    }`,
                  }
                : {
                    backgroundColor: brandKit.accentColor,
                    color: "#FFFFFF",
                  }
            }
          >
            {slide.badge}
          </span>
        )}
      </div>
    </div>
  );

  const FooterBar = ({ lightOnPhoto = false }: { lightOnPhoto?: boolean }) => (
    <div
      className="mt-3 pt-2.5 flex items-center justify-between gap-2 text-[10px] font-medium"
      style={{
        borderTop: lightOnPhoto
          ? "1px solid rgba(255,255,255,0.22)"
          : `1px solid ${brandKit.textColor}20`,
        color: lightOnPhoto ? "rgba(255,255,255,0.85)" : brandKit.textColor,
        opacity: lightOnPhoto ? 1 : 0.78,
      }}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="truncate font-semibold">{brandKit.handle}</span>
        {showWhatsapp && (
          <span className="inline-flex items-center gap-1 truncate opacity-90">
            <Phone className="h-2.5 w-2.5 shrink-0" />
            {brandKit.whatsapp}
          </span>
        )}
      </div>

      <span className="shrink-0 font-mono">
        {isCarousel ? `DESLIZE ${slideCounter} →` : brandKit.tagline}
      </span>
    </div>
  );

  // 1. BEFORE & AFTER TEMPLATE
  if (slide.type === "before_after") {
    const isHorizontal = slide.splitDirection === "horizontal";

    return (
      <div
        ref={canvasRef}
        className={`relative w-full overflow-hidden select-none flex flex-col ${aspectClass}`}
        style={{ backgroundColor: brandKit.bgColor, color: brandKit.textColor }}
      >
        <div className={isMinimal ? "px-7 pt-6 pb-3 shrink-0" : "px-6 pt-5 pb-3 shrink-0"}>
          <BrandHeader />
        </div>

        <div
          className={`relative flex-1 ${
            isMinimal ? "mx-7 rounded-xl" : isImpact ? "mx-3 rounded-lg" : "mx-5 rounded-2xl"
          } overflow-hidden grid ${
            isHorizontal ? "grid-rows-2" : "grid-cols-2"
          } gap-1.5`}
          style={{ backgroundColor: brandKit.bgColor }}
        >
          {/* BEFORE */}
          <div className="relative h-full w-full overflow-hidden bg-zinc-800">
            {primaryPhoto ? (
              <img
                src={primaryPhoto.previewUrl}
                alt="Antes"
                style={photoStyle}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs text-zinc-400">
                Foto ANTES
              </div>
            )}
            <span
              className={`absolute left-3 top-3 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] shadow-md ${
                isImpact ? "rounded-md" : "rounded-full"
              }`}
              style={{
                backgroundColor: "rgba(15, 15, 18, 0.85)",
                color: "#FFFFFF",
              }}
            >
              {slide.beforeLabel || "ANTES"}
            </span>
          </div>

          {/* AFTER */}
          <div className="relative h-full w-full overflow-hidden bg-zinc-800">
            {secondaryPhoto ? (
              <img
                src={secondaryPhoto.previewUrl}
                alt="Depois"
                style={photoStyle}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs text-zinc-400">
                Foto DEPOIS
              </div>
            )}
            <span
              className={`absolute right-3 top-3 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] shadow-md ${
                isImpact ? "rounded-md" : "rounded-full"
              }`}
              style={{
                backgroundColor: brandKit.accentColor,
                color: "#FFFFFF",
              }}
            >
              {slide.afterLabel || "DEPOIS"}
            </span>
          </div>
        </div>

        <div className={isMinimal ? "px-7 pt-4 pb-6 shrink-0" : "px-6 pt-4 pb-5 shrink-0"}>
          <h2
            className={`${
              isImpact ? "text-xl sm:text-2xl font-extrabold" : "text-lg sm:text-xl font-bold"
            } leading-tight ${headingFont}`}
            style={{ color: brandKit.textColor }}
          >
            {slide.headline}
          </h2>
          {slide.subheadline && (
            <p
              className="mt-1.5 text-xs sm:text-sm leading-relaxed opacity-80"
              style={{ color: brandKit.textColor }}
            >
              {slide.subheadline}
            </p>
          )}
          <FooterBar />
        </div>
      </div>
    );
  }

  // 2. GRID COMPARE TEMPLATE (2-4 angles mosaic)
  if (slide.type === "grid_compare") {
    const gridPhotos = photos.slice(0, 4);
    const gridCols =
      gridPhotos.length <= 2 ? "grid-cols-2" : "grid-cols-2 grid-rows-2";

    return (
      <div
        ref={canvasRef}
        className={`relative w-full overflow-hidden select-none flex flex-col ${aspectClass}`}
        style={{ backgroundColor: brandKit.bgColor, color: brandKit.textColor }}
      >
        <div className="px-6 pt-5 pb-3 shrink-0">
          <BrandHeader />
        </div>

        <div
          className={`flex-1 ${
            isMinimal ? "mx-7 rounded-xl" : "mx-5 rounded-2xl"
          } grid ${gridCols} gap-1.5 overflow-hidden`}
        >
          {gridPhotos.length > 0 ? (
            gridPhotos.map((p, idx) => (
              <div
                key={p.id}
                className={`relative h-full w-full overflow-hidden bg-zinc-800 ${
                  gridPhotos.length === 3 && idx === 0 ? "col-span-2" : ""
                }`}
              >
                <img
                  src={p.previewUrl}
                  alt={p.name}
                  style={photoStyle}
                  className="h-full w-full object-cover"
                />
              </div>
            ))
          ) : (
            <div className="col-span-2 flex items-center justify-center bg-zinc-800 text-xs text-zinc-400">
              Selecione 2 a 4 fotos
            </div>
          )}
        </div>

        <div className="px-6 pt-4 pb-5 shrink-0">
          <h2
            className={`${
              isImpact ? "text-xl sm:text-2xl font-extrabold" : "text-lg sm:text-xl font-bold"
            } leading-tight ${headingFont}`}
            style={{ color: brandKit.textColor }}
          >
            {slide.headline}
          </h2>
          {slide.subheadline && (
            <p
              className="mt-1.5 text-xs sm:text-sm leading-relaxed opacity-80"
              style={{ color: brandKit.textColor }}
            >
              {slide.subheadline}
            </p>
          )}
          <FooterBar />
        </div>
      </div>
    );
  }

  // 3. TIP CARD / TECHNICAL AUTHORITY TEMPLATE
  if (slide.type === "tip_card") {
    return (
      <div
        ref={canvasRef}
        className={`relative w-full overflow-hidden select-none flex flex-col justify-between p-6 ${aspectClass}`}
        style={{ backgroundColor: brandKit.bgColor, color: brandKit.textColor }}
      >
        <BrandHeader />

        <div className="my-4 flex-1 flex flex-col justify-center gap-4">
          {primaryPhoto && (
            <div
              className={`h-44 sm:h-48 w-full overflow-hidden ${
                isImpact ? "rounded-xl" : "rounded-2xl"
              } border border-black/10`}
            >
              <img
                src={primaryPhoto.previewUrl}
                alt={slide.headline}
                style={photoStyle}
                className="h-full w-full object-cover"
              />
            </div>
          )}

          <div>
            <div
              className="mb-2.5 h-1 rounded-full"
              style={{
                width: isImpact ? 56 : 36,
                backgroundColor: brandKit.accentColor,
              }}
            />
            <h2
              className={`${
                isImpact ? "text-xl sm:text-2xl font-extrabold" : "text-xl font-bold"
              } leading-snug ${headingFont}`}
              style={{ color: brandKit.textColor }}
            >
              {slide.headline}
            </h2>
            {slide.subheadline && (
              <p
                className="mt-2.5 text-xs sm:text-sm leading-relaxed opacity-85"
                style={{ color: brandKit.textColor }}
              >
                {slide.subheadline}
              </p>
            )}
          </div>
        </div>

        <FooterBar />
      </div>
    );
  }

  // 4. CTA SLIDE TEMPLATE (Carousel Closing)
  if (slide.type === "cta") {
    return (
      <div
        ref={canvasRef}
        className={`relative w-full overflow-hidden select-none flex flex-col justify-between p-7 ${aspectClass}`}
        style={{ backgroundColor: brandKit.bgColor, color: brandKit.textColor }}
      >
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full opacity-15 blur-2xl"
          style={{ backgroundColor: brandKit.accentColor }}
        />

        <BrandHeader />

        <div className="relative z-10 my-auto py-6">
          <div
            className="mb-4 h-1 rounded-full"
            style={{
              width: isImpact ? 64 : 44,
              backgroundColor: brandKit.accentColor,
            }}
          />
          <h2
            className={`text-2xl sm:text-3xl font-bold leading-tight ${headingFont}`}
            style={{ color: brandKit.textColor }}
          >
            {slide.headline}
          </h2>
          {slide.subheadline && (
            <p
              className="mt-3 text-sm sm:text-base leading-relaxed opacity-80"
              style={{ color: brandKit.textColor }}
            >
              {slide.subheadline}
            </p>
          )}

          <div
            className={`mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold tracking-wide shadow-sm ${
              isImpact ? "rounded-lg uppercase" : "rounded-full"
            }`}
            style={{
              backgroundColor: brandKit.accentColor,
              color: "#FFFFFF",
            }}
          >
            {brandKit.defaultCta}
          </div>
        </div>

        <FooterBar />
      </div>
    );
  }

  // 5. CONTENT SLIDE TEMPLATE (Carousel Middle)
  if (slide.type === "content") {
    return (
      <div
        ref={canvasRef}
        className={`relative w-full overflow-hidden select-none flex flex-col ${aspectClass}`}
        style={{ backgroundColor: brandKit.bgColor, color: brandKit.textColor }}
      >
        <div
          className={`relative ${
            isMinimal ? "h-[54%] mx-6 mt-6 rounded-xl" : "h-[58%] w-full"
          } overflow-hidden bg-zinc-800`}
        >
          {primaryPhoto ? (
            <img
              src={primaryPhoto.previewUrl}
              alt={slide.headline}
              style={photoStyle}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-zinc-400">
              Selecione uma foto
            </div>
          )}
          <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/60 to-transparent p-4">
            <BrandHeader lightOnPhoto />
          </div>
        </div>

        <div className="flex flex-1 flex-col justify-between p-6">
          <div>
            <h2
              className={`${
                isImpact ? "text-xl sm:text-2xl font-extrabold" : "text-lg sm:text-xl font-bold"
              } leading-snug ${headingFont}`}
              style={{ color: brandKit.textColor }}
            >
              {slide.headline}
            </h2>
            {slide.subheadline && (
              <p
                className="mt-2 text-xs sm:text-sm leading-relaxed opacity-80"
                style={{ color: brandKit.textColor }}
              >
                {slide.subheadline}
              </p>
            )}
          </div>

          <FooterBar />
        </div>
      </div>
    );
  }

  // 6. COVER / SINGLE / STORY TEMPLATE
  // Minimalista Clean uses a gallery frame around the photo
  if (isMinimal) {
    return (
      <div
        ref={canvasRef}
        className={`relative w-full overflow-hidden select-none flex flex-col p-6 ${aspectClass}`}
        style={{ backgroundColor: brandKit.bgColor, color: brandKit.textColor }}
      >
        <div className="mb-3.5 shrink-0">
          <BrandHeader />
        </div>

        <div className="relative flex-1 overflow-hidden rounded-xl bg-zinc-800">
          {primaryPhoto ? (
            <img
              src={primaryPhoto.previewUrl}
              alt={slide.headline}
              style={photoStyle}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-zinc-400">
              Selecione uma foto
            </div>
          )}
        </div>

        <div className="mt-4 shrink-0">
          <h1
            className={`text-xl sm:text-2xl font-bold leading-snug tracking-tight ${headingFont}`}
            style={{ color: brandKit.textColor }}
          >
            {slide.headline}
          </h1>
          {slide.subheadline && (
            <p
              className="mt-1.5 text-xs sm:text-sm leading-relaxed opacity-75"
              style={{ color: brandKit.textColor }}
            >
              {slide.subheadline}
            </p>
          )}
          <FooterBar />
        </div>
      </div>
    );
  }

  // Editorial Luxo & Alto Impacto full-bleed Hero
  return (
    <div
      ref={canvasRef}
      className={`relative w-full overflow-hidden select-none bg-zinc-900 ${aspectClass}`}
    >
      {primaryPhoto ? (
        <img
          src={primaryPhoto.previewUrl}
          alt={slide.headline}
          style={photoStyle}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-zinc-500">
          Selecione uma foto para visualizar
        </div>
      )}

      {/* Scrim tailored to style */}
      <div
        className={`absolute inset-0 ${
          isImpact
            ? "bg-gradient-to-b from-black/65 via-black/25 to-black/90"
            : "bg-gradient-to-b from-black/50 via-black/10 to-black/82"
        }`}
      />

      <div className="relative z-10 flex h-full flex-col justify-between p-6 sm:p-7 text-white">
        <BrandHeader lightOnPhoto />

        <div className="mt-auto">
          <div
            className="mb-3 h-1 rounded-full"
            style={{
              width: isImpact ? 64 : 40,
              backgroundColor: brandKit.accentColor,
            }}
          />
          <h1
            className={`${
              isImpact
                ? "text-2xl sm:text-3xl font-black leading-[1.1]"
                : "text-2xl sm:text-3xl font-bold leading-tight"
            } text-white drop-shadow-sm ${headingFont}`}
          >
            {slide.headline}
          </h1>
          {slide.subheadline && (
            <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-white/85 max-w-[92%]">
              {slide.subheadline}
            </p>
          )}

          <FooterBar lightOnPhoto />
        </div>
      </div>
    </div>
  );
}
