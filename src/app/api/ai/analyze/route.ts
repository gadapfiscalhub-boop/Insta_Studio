import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { getValidDriveAccessToken } from "@/lib/google-drive";
import {
  BrandKit,
  GeneratedPost,
  PostFormat,
  SlideContent,
  ToneOfVoice,
} from "@/types/studio";

interface IncomingPhoto {
  id: string;
  name: string;
  mimeType: string;
  base64?: string;
  driveFileId?: string;
}

interface AnalyzeRequest {
  photos: IncomingPhoto[];
  brandKit: BrandKit;
  requestedFormat: PostFormat | "auto";
  tone: ToneOfVoice;
  extraNotes?: string;
}

const TONE_LABELS: Record<ToneOfVoice, string> = {
  authority:
    "Técnico e de Autoridade (transmite domínio em engenharia, materiais, durabilidade e acabamento de alto padrão)",
  inspirational:
    "Inspiracional e Editorial (foco em estética, transformação do ambiente, bem-estar e sofisticação)",
  sales:
    "Direto para Vendas e Orçamentos (destaca dor do cliente, transformação rápida/limpa e chamada forte para ação)",
};

function extractJson(text: string): Record<string, unknown> {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error("A IA não retornou um JSON válido.");
  }
  return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
}

async function resolvePhotoBase64(
  photo: IncomingPhoto,
  driveToken: string | null
): Promise<{ data: string; mimeType: string }> {
  if (photo.base64) {
    const clean = photo.base64.includes(",")
      ? photo.base64.split(",")[1]
      : photo.base64;
    return { data: clean, mimeType: photo.mimeType || "image/jpeg" };
  }

  if (photo.driveFileId && driveToken) {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(photo.driveFileId)}?alt=media&supportsAllDrives=true`,
      {
        headers: { Authorization: `Bearer ${driveToken}` },
      }
    );
    if (!res.ok) {
      throw new Error(`Não foi possível baixar a foto "${photo.name}" do Drive.`);
    }
    const arrayBuffer = await res.arrayBuffer();
    const mimeType =
      res.headers.get("content-type") || photo.mimeType || "image/jpeg";
    return {
      data: Buffer.from(arrayBuffer).toString("base64"),
      mimeType,
    };
  }

  throw new Error(`Foto "${photo.name}" sem conteúdo para análise.`);
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY não configurada no arquivo .env.local." },
      { status: 500 }
    );
  }

  try {
    const body = (await request.json()) as AnalyzeRequest;
    const { photos, brandKit, requestedFormat, tone, extraNotes } = body;

    if (!photos || photos.length === 0) {
      return NextResponse.json(
        { error: "Selecione pelo menos uma foto para analisar." },
        { status: 400 }
      );
    }

    const needsDrive = photos.some((p) => !p.base64 && p.driveFileId);
    const driveToken = needsDrive ? await getValidDriveAccessToken() : null;

    const resolvedPhotos = await Promise.all(
      photos.slice(0, 6).map(async (photo) => {
        const resolved = await resolvePhotoBase64(photo, driveToken);
        return { ...photo, ...resolved };
      })
    );

    const photoManifest = resolvedPhotos
      .map((p, idx) => `- Foto ${idx + 1}: id="${p.id}", arquivo="${p.name}"`)
      .join("\n");

    const formatInstruction =
      requestedFormat === "auto"
        ? "Escolha o melhor formato entre: before_after (se houver 2 fotos que mostram transformação/obra antes e depois), carousel (se houver 2 ou mais fotos ou se o tema render ótima sequência educativa/obra), single (1 foto de impacto) ou story."
        : `O usuário escolheu o formato: "${requestedFormat}". Gere os slides exatamente para esse formato.`;

    const promptText = `Você é um estrategista de conteúdo e diretor de criação para Instagram especializado em arquitetura, construção civil, revestimentos monolíticos, reformas e piscinas no Brasil.

DADOS DA MARCA E PERFIL DA EMPRESA:
- Nome: ${brandKit.name}
- Instagram: ${brandKit.handle}
- Especialidade: ${brandKit.tagline}
- Cidade / Região de atendimento: ${brandKit.locationLabel || "Brasil"}
- WhatsApp comercial: ${brandKit.whatsapp || "não informado"}
- CTA padrão: ${brandKit.defaultCta}
- Diferenciais da empresa: ${brandKit.differentials || "Qualidade técnica e acabamento de alto padrão"}
- Público-alvo: ${brandKit.targetAudience || "Proprietários, arquitetos e construtoras"}
- Regras editoriais da marca: ${brandKit.aiRules || "Linguagem profissional, clara e natural"}
- Categorias de serviço da empresa: ${brandKit.categories.join(", ")}
- Tom de voz desejado: ${TONE_LABELS[tone]}
${extraNotes ? `- Observações extras desta obra: ${extraNotes}` : ""}

FOTOS ENVIADAS (na mesma ordem das imagens anexadas):
${photoManifest}

INSTRUÇÕES:
1. Analise visualmente as imagens com atenção (materiais, acabamento, texturas, estágio da obra, iluminação, ambiente).
2. Classifique o contexto principal escolhendo a categoria mais adequada da lista da empresa (ou proponha uma categoria curta se nenhuma se aplicar).
3. ${formatInstruction}
4. Regras de slides por formato:
   - Se "before_after": crie 1 slide com type="before_after", colocando em "photoId" o id da foto de ANTES e em "secondaryPhotoId" o id da foto de DEPOIS (se houver apenas 1 foto, use o mesmo id), com beforeLabel="ANTES" e afterLabel="DEPOIS".
   - Se "carousel": crie de 3 a 5 slides: 1 slide type="cover" (gancho forte), 1 a 3 slides type="content" (contexto, diferencial técnico ou detalhes distribuindo os ids das fotos enviadas) e 1 slide final type="cta".
   - Se "single": crie 1 slide com type="cover" usando a melhor foto.
   - Se "story": crie 1 slide com type="cover" otimizado para leitura rápida vertical (9:16).
5. Mantenha textos das artes CURTOS e limpos (design editorial):
   - badge: 1 a 3 palavras em maiúsculas (ex: "REVESTIMENTO MONOLÍTICO", "ANTES & DEPOIS", "DETALHE TÉCNICO").
   - headline: no máximo 55 caracteres, frase de alto impacto.
   - subheadline: no máximo 110 caracteres, complemento claro.
6. Escreva uma legenda completa em português do Brasil pronta para publicar no Instagram (com quebra de linhas, gancho forte na primeira linha, valor técnico/estético incorporando os diferenciais da empresa, seguindo rigorosamente as regras editoriais da marca, e finalizando com CTA mencionando Direct/WhatsApp quando informado) + 10 hashtags relevantes (misturando nicho técnico + região/cidade de atendimento) + sugestão de primeiro comentário.

RESPONDA APENAS COM UM OBJETO JSON VÁLIDO seguindo exatamente esta estrutura:
{
  "detectedCategory": "string",
  "visualSummary": "string (1-2 frases descrevendo o que a IA identificou nas fotos)",
  "recommendedFormat": "before_after | carousel | single | story",
  "themeTitle": "string (nome curto do tema do post)",
  "slides": [
    {
      "id": "slide-1",
      "type": "cover | content | before_after | cta",
      "badge": "string",
      "headline": "string",
      "subheadline": "string",
      "photoId": "id de uma das fotos enviadas",
      "secondaryPhotoId": "opcional: id da segunda foto para before_after",
      "beforeLabel": "ANTES",
      "afterLabel": "DEPOIS",
      "splitDirection": "vertical"
    }
  ],
  "caption": "string",
  "hashtags": ["#exemplo1", "#exemplo2"],
  "firstComment": "string"
}`;

    const client = new GoogleGenAI({ apiKey });

    const inputParts: Array<
      | { type: "text"; text: string }
      | { type: "image"; data: string; mime_type: string }
    > = [{ type: "text", text: promptText }];

    for (const photo of resolvedPhotos) {
      inputParts.push({
        type: "image",
        data: photo.data,
        mime_type: photo.mimeType,
      });
    }

    const interaction = await client.interactions.create({
      model: "gemini-4-hydrogen",
      input: inputParts,
      store: false,
    });

    const rawText = interaction.output_text;
    if (!rawText) {
      throw new Error("A IA retornou uma resposta vazia.");
    }

    const parsed = extractJson(rawText);

    const validIds = new Set(resolvedPhotos.map((p) => p.id));
    const fallbackPhotoId = resolvedPhotos[0]?.id;
    const secondPhotoId = resolvedPhotos[1]?.id || fallbackPhotoId;

    const rawSlides = Array.isArray(parsed.slides) ? parsed.slides : [];
    const slides: SlideContent[] = rawSlides.map((s, index) => {
      const item = s as Record<string, unknown>;
      const type =
        item.type === "before_after" ||
        item.type === "content" ||
        item.type === "cta" ||
        item.type === "cover"
          ? item.type
          : "cover";

      const photoId =
        typeof item.photoId === "string" && validIds.has(item.photoId)
          ? item.photoId
          : resolvedPhotos[index % resolvedPhotos.length]?.id || fallbackPhotoId;

      const secondaryPhotoId =
        type === "before_after"
          ? typeof item.secondaryPhotoId === "string" &&
            validIds.has(item.secondaryPhotoId)
            ? item.secondaryPhotoId
            : secondPhotoId
          : undefined;

      return {
        id: typeof item.id === "string" ? item.id : `slide-${index + 1}`,
        type,
        badge:
          typeof item.badge === "string"
            ? item.badge
            : brandKit.categories[0] || "DESTAQUE",
        headline:
          typeof item.headline === "string"
            ? item.headline
            : "Transformação de Alto Padrão",
        subheadline:
          typeof item.subheadline === "string" ? item.subheadline : "",
        photoId,
        secondaryPhotoId,
        beforeLabel:
          typeof item.beforeLabel === "string" ? item.beforeLabel : "ANTES",
        afterLabel:
          typeof item.afterLabel === "string" ? item.afterLabel : "DEPOIS",
        splitDirection:
          item.splitDirection === "horizontal" ? "horizontal" : "vertical",
      };
    });

    const recommendedFormat: PostFormat =
      parsed.recommendedFormat === "before_after" ||
      parsed.recommendedFormat === "carousel" ||
      parsed.recommendedFormat === "single" ||
      parsed.recommendedFormat === "story"
        ? parsed.recommendedFormat
        : requestedFormat === "auto"
          ? resolvedPhotos.length === 2
            ? "before_after"
            : resolvedPhotos.length > 2
              ? "carousel"
              : "single"
          : requestedFormat;

    const hashtags = Array.isArray(parsed.hashtags)
      ? parsed.hashtags
          .filter((h): h is string => typeof h === "string")
          .map((h) => (h.startsWith("#") ? h : `#${h}`))
      : [];

    const result: GeneratedPost = {
      detectedCategory:
        typeof parsed.detectedCategory === "string"
          ? parsed.detectedCategory
          : brandKit.categories[0] || "Reformas",
      visualSummary:
        typeof parsed.visualSummary === "string"
          ? parsed.visualSummary
          : "Análise concluída com base nas fotos selecionadas.",
      recommendedFormat,
      themeTitle:
        typeof parsed.themeTitle === "string"
          ? parsed.themeTitle
          : "Postagem de Obra",
      slides:
        slides.length > 0
          ? slides
          : [
              {
                id: "slide-1",
                type: recommendedFormat === "before_after" ? "before_after" : "cover",
                badge: brandKit.categories[0] || "DESTAQUE",
                headline: "Transformação com Acabamento Impecável",
                subheadline: brandKit.tagline,
                photoId: fallbackPhotoId,
                secondaryPhotoId:
                  recommendedFormat === "before_after" ? secondPhotoId : undefined,
                beforeLabel: "ANTES",
                afterLabel: "DEPOIS",
                splitDirection: "vertical",
              },
            ],
      caption:
        typeof parsed.caption === "string"
          ? parsed.caption
          : `${brandKit.tagline}\n\n${brandKit.defaultCta}`,
      hashtags,
      firstComment:
        typeof parsed.firstComment === "string"
          ? parsed.firstComment
          : "O que você achou desse resultado? Comente aqui embaixo!",
    };

    return NextResponse.json(result);
  } catch (error) {
    console.error("Erro na análise Gemini:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Erro desconhecido ao analisar fotos com a IA.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
