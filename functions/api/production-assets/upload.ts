import { getCanvaSession } from "../../lib/canva";
import {
  isAllowedAssetType,
  MAX_PRODUCTION_ASSET_BYTES,
  productionAssetJson,
  storeProductionAsset,
  createProductionAssetSignedUrl,
  type ProductionAssetEnv
} from "../../lib/production-assets";

type UploadEnv = ProductionAssetEnv;

export const onRequestGet: PagesFunction<UploadEnv> = async ({ request, env }) => {
  const url = new URL(request.url);
  const assetId = url.searchParams.get("assetId") || "";
  if (assetId) {
    const expected = env.STUDIO_UPLOAD_PASSWORD?.trim() || "";
    const supplied = request.headers.get("X-Studio-Upload-Key") || "";
    const a = new TextEncoder().encode(expected);
    const b = new TextEncoder().encode(supplied);
    let diff = a.length ^ b.length;
    for (let i = 0; i < Math.max(a.length, b.length); i += 1) diff |= (a[i % Math.max(1, a.length)] || 0) ^ (b[i % Math.max(1, b.length)] || 0);
    if (!expected || !supplied || diff !== 0) return productionAssetJson({ error: "Akses penyimpanan Studio tidak valid." }, 401);
    if (!/^[0-9a-f-]{36}$/i.test(assetId)) return productionAssetJson({ error: "ID aset tidak valid." }, 400);
    const productionId = url.searchParams.get("productionId") || "";
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(productionId)) return productionAssetJson({ error: "Production ID tidak valid." }, 400);
    try {
      const base = env.SUPABASE_URL?.trim().replace(/\/$/, "");
      const key = env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim();
      if (!base || !key) throw new Error("Konfigurasi Supabase belum lengkap.");
      const query = new URLSearchParams({
        select: "id,storage_path",
        id: `eq.${assetId}`,
        production_id: `eq.${productionId}`,
        asset_type: "eq.image",
        status: "eq.stored",
        limit: "1"
      });
      const lookup = await fetch(`${base}/rest/v1/saa_production_assets?${query.toString()}`, {
        headers: { apikey: key, Accept: "application/json" }
      });
      const rows = await lookup.json().catch(() => null) as Array<{ id: string; storage_path: string }> | null;
      if (!lookup.ok || !rows?.[0]?.storage_path) return productionAssetJson({ error: "Aset gambar tersimpan tidak ditemukan." }, lookup.ok ? 404 : 502);
      const signedUrl = await createProductionAssetSignedUrl(env, rows[0].storage_path, 86400);
      return productionAssetJson({
        refreshed: true,
        assetId: rows[0].id,
        signedUrl,
        expiresAt: new Date(Date.now() + 86400 * 1000).toISOString()
      });
    } catch (error) {
      return productionAssetJson({ error: error instanceof Error ? error.message : "Gagal memperbarui URL pratinjau." }, 502);
    }
  }
  const storageConfigured = Boolean(env.SUPABASE_URL?.trim() && (env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim()));
  const uploadKeyConfigured = Boolean(env.STUDIO_UPLOAD_PASSWORD?.trim());
  return productionAssetJson({
    endpoint: "production-assets-upload",
    ready: storageConfigured && uploadKeyConfigured,
    storageConfigured,
    uploadKeyConfigured,
    maxBytes: MAX_PRODUCTION_ASSET_BYTES,
    bucket: "saa-production-assets"
  });
};

export const onRequestPost: PagesFunction<UploadEnv> = async ({ request, env }) => {
  const origin = request.headers.get("Origin");
  if (!origin || new URL(origin).host !== new URL(request.url).host) {
    return productionAssetJson({ error: "Origin tidak diizinkan." }, 403);
  }

  try {
    const expected = env.STUDIO_UPLOAD_PASSWORD?.trim();
    const supplied = request.headers.get("X-Studio-Upload-Key") || "";
    if (!expected) return productionAssetJson({ error: "Akses penyimpanan Studio belum dikonfigurasi. Tambahkan STUDIO_UPLOAD_PASSWORD pada Cloudflare Pages Preview." }, 503);
    const a = new TextEncoder().encode(expected);
    const b = new TextEncoder().encode(supplied);
    let diff = a.length ^ b.length;
    for (let i = 0; i < Math.max(a.length, b.length); i += 1) diff |= (a[i % Math.max(1, a.length)] || 0) ^ (b[i % Math.max(1, b.length)] || 0);
    if (!supplied || diff !== 0) return productionAssetJson({ error: "Akses penyimpanan Studio tidak valid. Masukkan kunci akses Studio." }, 401);

    const url = new URL(request.url);
    const productionId = url.searchParams.get("productionId") || "";
    const assetType = url.searchParams.get("assetType") || "";
    const sourcePhase = Number(url.searchParams.get("sourcePhase") || 3);
    const filename = url.searchParams.get("filename") || "asset";
    const mimeType = (request.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
    const allowedMime = /^(audio\/(mpeg|mp3|wav|x-wav|mp4|aac|ogg)|image\/(png|jpeg|webp)|video\/(mp4|webm|quicktime)|application\/json)$/;
    const contentLength = Number(request.headers.get("Content-Length") || 0);
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(productionId) || !isAllowedAssetType(assetType) || !Number.isInteger(sourcePhase) || sourcePhase < 3 || sourcePhase > 6) {
      return productionAssetJson({ error: "Metadata produksi tidak valid." }, 400);
    }
    if (!allowedMime.test(mimeType)) return productionAssetJson({ error: "Format file tidak didukung." }, 415);
    if (contentLength > MAX_PRODUCTION_ASSET_BYTES) return productionAssetJson({ error: "Ukuran file melebihi 25 MB." }, 413);

    const bytes = new Uint8Array(await request.arrayBuffer());
    if (!bytes.byteLength || bytes.byteLength > MAX_PRODUCTION_ASSET_BYTES) {
      return productionAssetJson({ error: "File kosong atau melebihi batas 25 MB." }, 413);
    }
    let suppliedMetadata: Record<string, unknown> = {};
    const metadataParam = request.headers.get("X-Studio-Asset-Metadata") || url.searchParams.get("metadata");
    if (metadataParam) {
      // New clients send UTF-8 JSON as unpadded Base64URL. Keep accepting
      // legacy raw JSON from the header/query string during rollout.
      if (metadataParam.length > 12000) return productionAssetJson({ error: "Metadata aset terlalu besar." }, 413);
      try {
        let metadataJson = metadataParam;
        if (metadataParam.startsWith("b64url:")) {
          const encoded = metadataParam.slice("b64url:".length);
          if (!encoded || !/^[A-Za-z0-9_-]+$/.test(encoded)) {
            throw new Error("Encoding metadata tidak valid.");
          }
          const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
          const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
          const binary = atob(padded);
          if (binary.length > 6000) return productionAssetJson({ error: "Metadata aset terlalu besar." }, 413);
          const metadataBytes = Uint8Array.from(binary, character => character.charCodeAt(0));
          metadataJson = new TextDecoder("utf-8", { fatal: true }).decode(metadataBytes);
        } else if (metadataParam.length > 6000) {
          return productionAssetJson({ error: "Metadata aset terlalu besar." }, 413);
        }
        const parsed = JSON.parse(metadataJson) as unknown;
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Metadata harus berupa objek JSON.");
        suppliedMetadata = parsed as Record<string, unknown>;
      } catch {
        return productionAssetJson({ error: "Metadata aset bukan objek JSON yang valid atau encoding UTF-8/Base64URL tidak valid." }, 400);
      }
    }
    // Ownership fields are reserved for identity verified through Canva OAuth.
    delete suppliedMetadata.ownerUserId;
    delete suppliedMetadata.ownerBrandId;
    delete suppliedMetadata.ownershipLinkedAt;
    delete suppliedMetadata.ownershipSource;
    const sceneId = url.searchParams.get("sceneId") || undefined;
    const shotId = url.searchParams.get("shotId") || undefined;
    const durationMs = Number(url.searchParams.get("durationMs") || 0) || undefined;
    const widthPx = Number(url.searchParams.get("widthPx") || 0) || undefined;
    const heightPx = Number(url.searchParams.get("heightPx") || 0) || undefined;
    // Optional Canva identity binding: storage remains available without OAuth,
    // but only assets with a verified owner can later be listed by the Canva App.
    let ownership: Record<string, string> = {};
    let rotatedSessionCookie: string | undefined;
    try {
      const { session, setCookie } = await getCanvaSession(request, env);
      rotatedSessionCookie = setCookie;
      if (session) {
        const identityResponse = await fetch("https://api.canva.com/rest/v1/users/me", {
          headers: { Authorization: `Bearer ${session.accessToken}`, Accept: "application/json" },
        });
        const identity = await identityResponse.json() as { team_user?: { user_id?: string; team_id?: string } };
        const ownerUserId = identity.team_user?.user_id;
        const ownerBrandId = identity.team_user?.team_id;
        if (identityResponse.ok && ownerUserId && ownerBrandId) {
          ownership = { ownerUserId, ownerBrandId };
        }
      }
    } catch {
      // Do not block the Studio archive if optional Canva account lookup is unavailable.
    }

    const invalidatesMix = ["vo", "sfx", "bgm", "vfx", "visual_effect"].includes(assetType);
    if (invalidatesMix) {
      const base = env.SUPABASE_URL?.trim().replace(/\/$/, "");
      const key = env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim();
      if (!base || !key) throw new Error("SUPABASE_URL atau SUPABASE_SECRET_KEY belum dikonfigurasi.");
      const staleQuery = new URLSearchParams({
        production_id: `eq.${productionId}`,
        asset_type: "in.(derived_mix,audio_mix)",
        status: "in.(stored,ready,transfer_pending,transferred,transfer_failed,archived)",
        select: "id",
      });
      const staleResponse = await fetch(`${base}/rest/v1/saa_production_assets?${staleQuery.toString()}`, {
        method: "PATCH",
        headers: { apikey: key, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ status: "stale" }),
      });
      if (!staleResponse.ok) {
        const detail = await staleResponse.text().catch(() => "");
        throw new Error(`Aset sumber tidak disimpan karena derived_mix lama gagal diamankan sebagai stale (HTTP ${staleResponse.status}). ${detail.slice(0, 180)}`);
      }
    }

    const stored = await storeProductionAsset(env, {
      productionId,
      assetType,
      sourcePhase,
      sceneId,
      shotId,
      filename,
      mimeType,
      durationMs,
      widthPx,
      heightPx,
      sourceProvider: url.searchParams.get("sourceProvider") || "share-apa-aja-studio",
      sourceAssetId: url.searchParams.get("sourceAssetId") || undefined,
      metadata: { ...suppliedMetadata, ...ownership }
    }, bytes);

    if (assetType === "image" && env.CANVA_APP_IMAGES && ownership.ownerUserId && ownership.ownerBrandId && sceneId && shotId) {
      const now = new Date();
      const record = {
        id: String(sceneId) + "-" + shotId + "-studio-" + stored.id,
        sceneId: Number(sceneId),
        shotId,
        jobId: "studio-" + stored.id,
        assetId: stored.id,
        storageAssetId: stored.id,
        storagePath: stored.storagePath,
        ownerUserId: ownership.ownerUserId,
        ownerBrandId: ownership.ownerBrandId,
        createdAt: now.toISOString(),
        expiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString()
      };
      await env.CANVA_APP_IMAGES.put(
        "rendered-image:" + ownership.ownerBrandId + ":" + ownership.ownerUserId + ":" + sceneId + ":" + shotId,
        JSON.stringify(record),
        { expirationTtl: 30 * 24 * 60 * 60 }
      );
    }

    const signedUrl = assetType === "image" ? await createProductionAssetSignedUrl(env, stored.storagePath, 86400) : undefined;
    const response = productionAssetJson({
      stored: true,
      assetId: stored.id,
      storagePath: stored.storagePath,
      checksumSha256: stored.checksumSha256,
      signedUrl,
      expiresAt: signedUrl ? new Date(Date.now() + 86400 * 1000).toISOString() : undefined,
      idempotentReplay: Boolean(stored.idempotentReplay)
    }, stored.idempotentReplay ? 200 : 201);
    if (rotatedSessionCookie) response.headers.set("Set-Cookie", rotatedSessionCookie);
    return response;
  } catch (error) {
    const response = productionAssetJson({
      error: error instanceof Error ? error.message : "Aset gagal disimpan ke Supabase."
    }, 502);
    return response;
  }
};
