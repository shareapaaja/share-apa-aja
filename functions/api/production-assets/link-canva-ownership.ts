import { getCanvaSession, json, type CanvaEnv } from "../../lib/canva";
import type { ProductionAssetEnv } from "../../lib/production-assets";

type LinkEnv = CanvaEnv & ProductionAssetEnv;

function constantTimeMatch(expected: string, supplied: string): boolean {
  const a = new TextEncoder().encode(expected);
  const b = new TextEncoder().encode(supplied);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    diff |= (a[i % Math.max(1, a.length)] || 0) ^ (b[i % Math.max(1, b.length)] || 0);
  }
  return Boolean(supplied) && diff === 0;
}

export const onRequestPost: PagesFunction<LinkEnv> = async ({ request, env }) => {
  const origin = request.headers.get("Origin");
  if (!origin || new URL(origin).origin !== new URL(request.url).origin) {
    return json({ error: "Origin tidak diizinkan." }, 403);
  }

  const expected = env.STUDIO_UPLOAD_PASSWORD?.trim();
  const supplied = request.headers.get("X-Studio-Upload-Key") || "";
  if (!expected) return json({ error: "Akses penyimpanan Studio belum dikonfigurasi pada Preview." }, 503);
  if (!constantTimeMatch(expected, supplied)) return json({ error: "Kunci akses Studio tidak valid." }, 401);

  if (!env.SUPABASE_URL || !(env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY)) {
    return json({ error: "Konfigurasi Supabase Preview belum lengkap." }, 503);
  }

  let rotatedSessionCookie: string | undefined;
  const respond = (data: unknown, status = 200) => {
    const response = json(data, status);
    if (rotatedSessionCookie) response.headers.set("Set-Cookie", rotatedSessionCookie);
    return response;
  };

  try {
    const { session, setCookie } = await getCanvaSession(request, env);
    rotatedSessionCookie = setCookie;
    if (!session) return respond({ error: "Hubungkan Canva melalui menu koneksi di Studio terlebih dahulu." }, 401);

    const identityResponse = await fetch("https://api.canva.com/rest/v1/users/me", {
      headers: { Authorization: `Bearer ${session.accessToken}`, Accept: "application/json" },
    });
    const identity = await identityResponse.json() as {
      team_user?: { user_id?: string; team_id?: string };
      message?: string;
    };
    const ownerUserId = identity.team_user?.user_id;
    const ownerBrandId = identity.team_user?.team_id;
    if (!identityResponse.ok || !ownerUserId || !ownerBrandId) {
      return respond({ error: identity.message || "Identitas akun Canva tidak dapat diverifikasi." }, 502);
    }

    const body = await request.json() as { productionId?: unknown };
    const productionId = typeof body.productionId === "string" ? body.productionId.trim() : "";
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(productionId)) {
      return respond({ error: "Production ID tidak valid." }, 400);
    }

    const base = env.SUPABASE_URL.trim().replace(/\/$/, "");
    const key = env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
    const query = new URLSearchParams({
      select: "id,original_filename,metadata",
      production_id: `eq.${productionId}`,
      asset_type: "eq.vo",
      source_phase: "eq.3",
      storage_bucket: "eq.saa-production-assets",
      status: "eq.stored",
      order: "created_at.asc",
    });
    const lookup = await fetch(`${base}/rest/v1/saa_production_assets?${query.toString()}`, {
      headers: { apikey: key, Accept: "application/json" },
    });
    const rows = await lookup.json().catch(() => null) as Array<{ id?: string; original_filename?: string; metadata?: Record<string, unknown> | null }> | null;
    if (!lookup.ok || !Array.isArray(rows)) {
      return respond({ error: `Supabase gagal membaca VO produksi (HTTP ${lookup.status}).` }, 502);
    }
    const eligible = rows.filter(row => row.id);
    if (!eligible.length) {
      return respond({
        linked: false,
        linkedCount: 0,
        error: "Belum ada file VO berstatus stored untuk produksi ini. Pastikan Production ID yang aktif sama dengan produksi tempat VO disimpan.",
      }, 404);
    }

    const alreadyLinked: typeof eligible = [];
    const needsLinking: typeof eligible = [];
    const conflicts: string[] = [];
    for (const row of eligible) {
      const metadata = row.metadata && typeof row.metadata === "object" ? row.metadata : {};
      const existingUser = typeof metadata.ownerUserId === "string" ? metadata.ownerUserId : "";
      const existingBrand = typeof metadata.ownerBrandId === "string" ? metadata.ownerBrandId : "";
      if (!existingUser && !existingBrand) {
        needsLinking.push(row);
      } else if (existingUser === ownerUserId && existingBrand === ownerBrandId) {
        alreadyLinked.push(row);
      } else {
        conflicts.push(row.original_filename || row.id || "VO tanpa nama");
      }
    }
    if (conflicts.length) {
      return respond({
        linked: false,
        code: "OWNERSHIP_CONFLICT",
        error: "Sebagian VO sudah tertaut ke akun Canva lain atau memiliki metadata kepemilikan yang tidak lengkap. Tidak ada file yang diubah.",
        conflictingFiles: conflicts,
      }, 409);
    }

    const linked: typeof eligible = [];
    for (const row of needsLinking) {
      const metadata = row.metadata && typeof row.metadata === "object" ? row.metadata : {};
      const patchQuery = new URLSearchParams({
        id: `eq.${row.id}`,
        production_id: `eq.${productionId}`,
        asset_type: "eq.vo",
        source_phase: "eq.3",
        storage_bucket: "eq.saa-production-assets",
        status: "eq.stored",
      });
      const update = await fetch(`${base}/rest/v1/saa_production_assets?${patchQuery.toString()}`, {
        method: "PATCH",
        headers: {
          apikey: key,
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify({
          metadata: {
            ...metadata,
            ownerUserId,
            ownerBrandId,
            ownershipLinkedAt: new Date().toISOString(),
            ownershipSource: "verified_canva_rest_oauth",
          },
        }),
      });
      const updated = await update.json().catch(() => null) as Array<{ id?: string; original_filename?: string }> | null;
      if (!update.ok || !Array.isArray(updated) || !updated.some(item => item.id === row.id)) {
        return respond({ error: `Gagal menautkan ${row.original_filename || "salah satu VO"} ke Canva. Periksa status sebelum mengulangi.` }, 502);
      }
      linked.push(row);
    }

    const verifyQuery = new URLSearchParams({
      select: "id,original_filename",
      production_id: `eq.${productionId}`,
      asset_type: "eq.vo",
      source_phase: "eq.3",
      storage_bucket: "eq.saa-production-assets",
      status: "eq.stored",
      "metadata->>ownerUserId": `eq.${ownerUserId}`,
      "metadata->>ownerBrandId": `eq.${ownerBrandId}`,
    });
    const verify = await fetch(`${base}/rest/v1/saa_production_assets?${verifyQuery.toString()}`, {
      headers: { apikey: key, Accept: "application/json" },
    });
    const verifiedRows = await verify.json().catch(() => null) as Array<{ id?: string; original_filename?: string }> | null;
    if (!verify.ok || !Array.isArray(verifiedRows) || verifiedRows.length < eligible.length) {
      return respond({ error: "Metadata kepemilikan telah diperbarui, tetapi verifikasi ulang belum lengkap. Jangan lanjutkan impor Canva sebelum pemeriksaan berhasil." }, 502);
    }

    return respond({
      linked: true,
      linkedCount: linked.length,
      alreadyLinkedCount: alreadyLinked.length,
      totalVoCount: eligible.length,
      filenames: verifiedRows.map(row => row.original_filename).filter(Boolean),
      ownerVerified: true,
      message: linked.length
        ? `${linked.length} VO berhasil ditautkan; ${alreadyLinked.length} sudah tertaut. Total ${eligible.length} VO terverifikasi untuk akun Canva ini.`
        : `Semua ${alreadyLinked.length} VO sudah tertaut ke akun Canva ini dan berhasil diverifikasi.`,
    }, 200);
  } catch (error) {
    return respond({ error: error instanceof Error ? error.message : "Aset VO gagal ditautkan ke Canva." }, 502);
  }
};
