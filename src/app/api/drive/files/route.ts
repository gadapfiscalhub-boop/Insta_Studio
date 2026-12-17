import { NextRequest, NextResponse } from "next/server";
import { getValidDriveAccessToken } from "@/lib/google-drive";

interface GoogleDriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  thumbnailLink?: string;
}

export async function GET(request: NextRequest) {
  const accessToken = await getValidDriveAccessToken();
  if (!accessToken) {
    return NextResponse.json(
      { error: "Google Drive não conectado." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const folderId = searchParams.get("folderId") || "root";
  const search = searchParams.get("q")?.trim() || "";

  const baseFilter =
    "trashed = false and (mimeType = 'application/vnd.google-apps.folder' or mimeType contains 'image/')";

  const query = search
    ? `${baseFilter} and name contains '${search.replace(/'/g, "\\'")}'`
    : `'${folderId.replace(/'/g, "\\'")}' in parents and ${baseFilter}`;

  const params = new URLSearchParams({
    q: query,
    fields:
      "files(id,name,mimeType,modifiedTime,size,thumbnailLink),nextPageToken",
    orderBy: "folder,modifiedTime desc",
    pageSize: "60",
    supportsAllDrives: "true",
    includeItemsFromAllDrives: "true",
  });

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    return NextResponse.json(
      { error: `Erro ao listar Google Drive: ${errText}` },
      { status: res.status }
    );
  }

  const data = (await res.json()) as { files?: GoogleDriveFile[] };
  const items = (data.files || []).map((file) => {
    const isFolder = file.mimeType === "application/vnd.google-apps.folder";
    return {
      id: file.id,
      name: file.name,
      mimeType: file.mimeType,
      isFolder,
      modifiedTime: file.modifiedTime,
      size: file.size,
      thumbnailUrl: isFolder
        ? undefined
        : `/api/drive/image?id=${encodeURIComponent(file.id)}`,
    };
  });

  return NextResponse.json({ folderId, items });
}
