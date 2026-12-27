import { getCanvaSession } from "../../lib/canva";
import {
  productionAssetJson,
  type ProductionAssetEnv,
} from "../../lib/production-assets";

type LibraryRow = {
  id: string;
  category: "sfx" | "bgm" | "vfx";
  slug: string;
  title: string;
  storage_bucket: string;
  storage_path: string;
  mime_type: string;
  duration_ms: number;
  file_size_bytes: number;
  metadata: Record<string, unknown> | null;
};

type LinkInput = {
  libraryAssetId: string;
  assetType: "sfx" | "bgm" | "vfx";
  sceneId?: string | number | null;
  shotId?: string | null;
  cueIndex?: number;
  metadata?: Record<string, unknown>;
};

type LinkEnv = ProductionAssetEnv;

function validStudioKey(request: Request, env: LinkEnv): boolean {
  const expected = env.STUDIO_UPLOAD_PASSWORD?.trim() || "";
  const supplied = request.headers.get("X-Studio-Upload-Key") || "";
  const a = new TextEncoder().encode(expected);
  const b = new TextEncoder().encode(supplied);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) diff |= (a[i] || 0) ^ (b[i] || 0);
  return Boolean(expected && supplied && diff === 0);
}

function safeMetadata(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const metadata = value as Record<string, unknown>;
  delete metadata.ownerUserId;
  delete metadata.ownerBrandId;
  delete metadata.ownershipLinkedAt;
  delete metadata.ownershipSource;
  return metadata;
}

export const onRequestPost: PagesFunction<LinkEnv> = async ({ request, env }) => {
  const origin = request.headers.get("Origin");
  if (!origin || new URL(origin).host !== new URL(request.url).host) {
    return productionAssetJson({ error: "Origin tidak diizinkan." }, 403);
  }
  if (!env.STUDIO_UPLOAD_PASSWORD?.trim()) {
    return productionAssetJson({ error: "Akses penyimpanan Studio belum dikonfigurasi." }, 503);
  }
  if (!validStudioKey(request, env)) {
    return productionAssetJson({ error: "Akses penyimpanan Studio tidak valid." }, 401);
  }

  let rotatedSessionCookie: string | undefined;
  try {
    const body = await request.json() as { productionId?: string; assets?: LinkInput[] };
    const productionId = typeof body.productionId === "string" ? body.productionId.trim() : "";
    const inputs = Array.isArray(body.assets) ? body.assets : [];
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(productionId) || inputs.length > 200) {
      return productionAssetJson({ error: "Production ID atau jumlah aset referensi tidak valid." }, 400);
    }
    for (const item of inputs) {
      if (!item || !/^[0-9a-f-]{36}$/i.test(item.libraryAssetId) ||
          !["sfx", "bgm", "vfx"].includes(item.assetType) ||
          !Number.isInteger(item.cueIndex ?? 1) || (item.cueIndex ?? 1) < 1 ||
          (item.assetType === "bgm" ? item.sceneId != null : item.sceneId == null)) {
        return productionAssetJson({ error: "Salah satu referensi aset pustaka memiliki kategori, scene, atau cue index tidak valid." }, 400);
      }
    }

    const { session, setCookie } = await getCanvaSession(request, env);
    rotatedSessionCookie = setCookie;
    if (!session?.accessToken) {
      return productionAssetJson({ error: "Hubungkan Canva OAuth Studio terlebih dahulu agar kepemilikan aset dapat diverifikasi." }, 401);
    }
    const identityResponse = await fetch("https://api.canva.com/rest/v1/users/me", {
      headers: { Authorization: `Bearer ${session.accessToken}`, Accept: "application/json" },
    });
    const identity = await identityResponse.json() as { team_user?: { user_id?: string; team_id?: string } };
    const ownerUserId = identity.team_user?.user_id;
    const ownerBrandId = identity.team_user?.team_id;
    if (!identityResponse.ok || !ownerUserId || !ownerBrandId) {
      return productionAssetJson({ error: "Identitas pemilik Canva tidak berhasil diverifikasi." }, 401);
    }

    const base = env.SUPABASE_URL?.trim().replace(/\/$/, "");
    const key = env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!base || !key) throw new Error("SUPABASE_URL atau SUPABASE_SECRET_KEY belum dikonfigurasi.");

    const ids = [...new Set(inputs.map(item => item.libraryAssetId))];
    let libraryRows: LibraryRow[] = [];
    if (ids.length) {
      const libraryQuery = new URLSearchParams({
        select: "id,category,slug,title,storage_bucket,storage_path,mime_type,duration_ms,file_size_bytes,metadata",
        id: `in.(${ids.join(",")})`,
        is_active: "eq.true",
      });
      const libraryResponse = await fetch(`${base}/rest/v1/saa_asset_library?${libraryQuery.toString()}`, {
        headers: { apikey: key, Accept: "application/json" },
      });
      if (!libraryResponse.ok) throw new Error(`Katalog pustaka gagal diverifikasi (HTTP ${libraryResponse.status}).`);
      libraryRows = await libraryResponse.json() as LibraryRow[];
      if (libraryRows.length !== ids.length) throw new Error("Ada aset pustaka yang tidak aktif atau tidak ditemukan.");
    }
    const libraryMap = new Map(libraryRows.map(row => [row.id, row]));
    for (const item of inputs) {
      const library = libraryMap.get(item.libraryAssetId);
      if (library?.category !== item.assetType) {
        throw new Error("Kategori aset pustaka tidak cocok dengan cue Fase 5.");
      }
      if (library.storage_bucket !== "saa-asset-library" || !library.storage_path || library.file_size_bytes <= 0) {
        throw new Error("Aset pustaka belum memiliki lokasi privat atau ukuran file yang valid.");
      }
      if (typeof library.metadata?.license !== "string" || !library.metadata.license.trim()) {
        throw new Error("Aset pustaka belum memiliki catatan lisensi/sumber yang jelas.");
      }
      if ((item.assetType === "sfx" || item.assetType === "bgm") && !library.mime_type.startsWith("audio/")) {
        throw new Error("SFX/BGM wajib berupa file audio.");
      }
      if (item.assetType === "vfx" && !(/^(image|video)\//).test(library.mime_type)) {
        throw new Error("VFX wajib berupa file gambar atau video.");
      }
    }

    const staleQuery = new URLSearchParams({
      production_id: `eq.${productionId}`,
      asset_type: "in.(derived_mix,audio_mix,sfx,bgm,vfx,visual_effect)",
      status: "in.(stored,ready,transfer_pending,transferred,transfer_failed,archived)",
      select: "id",
    });
    const staleResponse = await fetch(`${base}/rest/v1/saa_production_assets?${staleQuery.toString()}`, {
      method: "PATCH",
      headers: { apikey: key, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ status: "stale" }),
    });
    if (!staleResponse.ok) throw new Error("Aset cue lama gagal diamankan sebagai stale; referensi baru tidak dibuat.");

    const rows = inputs.map(item => {
      const library = libraryMap.get(item.libraryAssetId)!;
      return {
        production_id: productionId,
        project_key: "share-apa-aja-studio",
        asset_type: item.assetType,
        source_phase: 5,
        scene_id: item.sceneId == null ? null : String(item.sceneId),
        shot_id: item.shotId || null,
        cue_index: item.cueIndex ?? 1,
        original_filename: library.title,
        storage_bucket: library.storage_bucket,
        storage_path: library.storage_path,
        mime_type: library.mime_type,
        file_size_bytes: library.file_size_bytes,
        duration_ms: library.duration_ms,
        library_asset_id: library.id,
        source_provider: "saa_asset_library",
        source_asset_id: library.id,
        status: "stored",
        metadata: {
          ...safeMetadata(item.metadata),
          ownerUserId,
          ownerBrandId,
          ownershipLinkedAt: new Date().toISOString(),
          ownershipSource: "verified_canva_rest_oauth",
          librarySlug: library.slug,
          license: typeof library.metadata?.license === "string" ? library.metadata.license : "unspecified",
          aiGenerated: library.metadata?.aiGenerated === true,
        },
      };
    });

    let inserted: Array<{ id: string }> = [];
    if (rows.length) {
      const insertResponse = await fetch(`${base}/rest/v1/saa_production_assets`, {
        method: "POST",
        headers: { apikey: key, "Content-Type": "application/json", Prefer: "return=representation" },
        body: JSON.stringify(rows),
      });
      if (!insertResponse.ok) {
        const detail = await insertResponse.text().catch(() => "");
        throw new Error(`Referensi aset produksi gagal disimpan (HTTP ${insertResponse.status}). ${detail.slice(0, 200)}`);
      }
      inserted = await insertResponse.json() as Array<{ id: string }>;
    }

    const response = productionAssetJson({
      linked: true,
      productionId,
      linkedCount: inserted.length,
      assetIds: inserted.map(row => row.id),
      ownershipFilter: "verified_canva_user_and_brand",
    }, 201);
    if (rotatedSessionCookie) response.headers.set("Set-Cookie", rotatedSessionCookie);
    return response;
  } catch (error) {
    const response = productionAssetJson({
      error: error instanceof Error ? error.message : "Referensi aset pustaka gagal ditautkan.",
    }, 502);
    if (rotatedSessionCookie) response.headers.set("Set-Cookie", rotatedSessionCookie);
    return response;
  }
};
