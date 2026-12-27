import { getCanvaSession } from "../../lib/canva";
import type { CanvaAppEnv } from "../../lib/canva-app-auth";
import {
  storeProductionAsset,
  createProductionAssetSignedUrl,
  productionAssetJson,
  type ProductionAssetEnv
} from "../../lib/production-assets";

type ImportEnv = ProductionAssetEnv & CanvaAppEnv;

export const onRequestPost: PagesFunction<ImportEnv> = async ({ request, env }) => {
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
    if (!supplied || diff !== 0) return productionAssetJson({ error: "Akses penyimpanan Studio tidak valid." }, 401);

    const body = await request.json() as Record<string, unknown>;
    const imageUrl = typeof body.imageUrl === "string" ? body.imageUrl.trim() : "";
    const productionId = typeof body.productionId === "string" ? body.productionId.trim() : "";
    const projectId = typeof body.projectId === "string" ? body.projectId.trim().slice(0, 160) : "";
    const ideaTitle = typeof body.ideaTitle === "string" ? body.ideaTitle.trim().slice(0, 240) : "";
    const shotPrompt = typeof body.shotPrompt === "string" ? body.shotPrompt.slice(0, 4000) : "";
    const sceneId = Number(body.sceneId);
    const shotId = typeof body.shotId === "string" ? body.shotId.trim().slice(0, 80) : "";
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(productionId) || !projectId || !Number.isInteger(sceneId) || sceneId < 1 || !shotId || !imageUrl) {
      return productionAssetJson({ error: "Identitas proyek atau shot tidak valid." }, 400);
    }

    const source = new URL(imageUrl);
    if (source.protocol !== "https:" || source.hostname !== "image.pollinations.ai" ||
      !source.pathname.startsWith("/prompt/") || source.username || source.password || source.port) {
      return productionAssetJson({ error: "Sumber gambar bukan URL Pollinations Classic yang diizinkan." }, 400);
    }

    const imageResponse = await fetch(source.toString(), {
      method: "GET",
      headers: { Accept: "image/png,image/jpeg,image/webp" },
      redirect: "manual",
      signal: AbortSignal.timeout(25_000)
    });
    if (!imageResponse.ok || imageResponse.status >= 300) {
      const detail = await imageResponse.text().catch(() => "");
      return productionAssetJson({ error: "Pollinations tidak dapat menyediakan gambar untuk disimpan (HTTP " + imageResponse.status + "). " + detail.slice(0, 160) }, 502);
    }
    const mimeType = (imageResponse.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
    if (!["image/png", "image/jpeg", "image/webp"].includes(mimeType)) {
      return productionAssetJson({ error: "Respons Pollinations bukan gambar PNG, JPG, atau WEBP." }, 415);
    }
    const imageBytes = new Uint8Array(await imageResponse.arrayBuffer());
    if (!imageBytes.byteLength || imageBytes.byteLength > 25 * 1024 * 1024) {
      return productionAssetJson({ error: "Gambar kosong atau melebihi batas 25 MB." }, 413);
    }

    let ownership: Record<string, string> = {};
    let ownerUserId = "";
    let ownerBrandId = "";
    let rotatedSessionCookie: string | undefined;
    try {
      const { session, setCookie } = await getCanvaSession(request, env);
      rotatedSessionCookie = setCookie;
      if (session) {
        const identityResponse = await fetch("https://api.canva.com/rest/v1/users/me", {
          headers: { Authorization: "Bearer " + session.accessToken, Accept: "application/json" }
        });
        const identity = await identityResponse.json() as { team_user?: { user_id?: string; team_id?: string } };
        ownerUserId = identity.team_user?.user_id || "";
        ownerBrandId = identity.team_user?.team_id || "";
        if (identityResponse.ok && ownerUserId && ownerBrandId) ownership = { ownerUserId, ownerBrandId };
      }
    } catch {
      // Supabase archive remains available when optional Canva identity lookup is unavailable.
    }

    const stored = await storeProductionAsset(env, {
      productionId,
      assetType: "image",
      sourcePhase: 4,
      sceneId,
      shotId,
      filename: "VISUAL_" + shotId + "." + (mimeType === "image/jpeg" ? "jpg" : mimeType.split("/")[1]),
      mimeType,
      sourceProvider: "pollinations_classic",
      sourceAssetId: "pollinations:" + projectId + ":" + sceneId + ":" + shotId + ":" + new URLSearchParams(source.search).get("seed"),
      metadata: {
        projectId,
        ideaTitle,
        shotPrompt,
        imageSource: "pollinations",
        generator: "Pollinations Classic / Sana",
        aspectRatio: "9:16",
        ...ownership
      }
    }, imageBytes);

    if (env.CANVA_APP_IMAGES && ownerUserId && ownerBrandId) {
      const now = new Date();
      const record = {
        id: sceneId + "-" + shotId + "-pollinations-" + stored.id,
        sceneId,
        shotId,
        jobId: "pollinations-" + stored.id,
        assetId: stored.id,
        storageAssetId: stored.id,
        storagePath: stored.storagePath,
        ownerUserId,
        ownerBrandId,
        createdAt: now.toISOString(),
        expiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString()
      };
      await env.CANVA_APP_IMAGES.put(
        "rendered-image:" + ownerBrandId + ":" + ownerUserId + ":" + sceneId + ":" + shotId,
        JSON.stringify(record),
        { expirationTtl: 30 * 24 * 60 * 60 }
      );
    }

    const signedUrl = await createProductionAssetSignedUrl(env, stored.storagePath, 86400);
    const response = productionAssetJson({
      stored: true,
      assetId: stored.id,
      storagePath: stored.storagePath,
      checksumSha256: stored.checksumSha256,
      signedUrl,
      expiresAt: new Date(Date.now() + 86400 * 1000).toISOString(),
      idempotentReplay: Boolean(stored.idempotentReplay),
      canvaLinked: Boolean(ownerUserId && ownerBrandId && env.CANVA_APP_IMAGES)
    }, stored.idempotentReplay ? 200 : 201);
    if (rotatedSessionCookie) response.headers.set("Set-Cookie", rotatedSessionCookie);
    return response;
  } catch (error) {
    return productionAssetJson({ error: error instanceof Error ? error.message : "Gambar gagal diarsipkan ke Supabase." }, 502);
  }
};
