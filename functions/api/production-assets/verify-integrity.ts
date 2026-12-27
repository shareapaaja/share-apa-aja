import type { ProductionAssetEnv } from "../../lib/production-assets";

type IntegrityEnv = ProductionAssetEnv;
type AssetRow = {
  id: string;
  asset_type: string;
  scene_id: string | null;
  shot_id: string | null;
  storage_bucket: string;
  storage_path: string;
  file_size_bytes: number;
  checksum_sha256: string | null;
  status: string;
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

function constantTimeEqual(expected: string, supplied: string): boolean {
  const a = new TextEncoder().encode(expected);
  const b = new TextEncoder().encode(supplied);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    diff |= (a[i] || 0) ^ (b[i] || 0);
  }
  return diff === 0 && supplied.length > 0;
}

export const onRequestPost: PagesFunction<IntegrityEnv> = async ({ request, env }) => {
  const origin = request.headers.get("Origin");
  if (!origin || new URL(origin).host !== new URL(request.url).host) return json({ error: "Origin tidak diizinkan." }, 403);
  const expected = env.STUDIO_UPLOAD_PASSWORD?.trim();
  if (!expected) return json({ error: "STUDIO_UPLOAD_PASSWORD belum dikonfigurasi." }, 503);
  if (!constantTimeEqual(expected, request.headers.get("X-Studio-Upload-Key") || "")) return json({ error: "Akses penyimpanan Studio tidak valid." }, 401);

  try {
    const body = await request.json() as { productionId?: string };
    const productionId = body.productionId?.trim() || "";
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(productionId)) return json({ error: "Production ID tidak valid." }, 400);
    const base = env.SUPABASE_URL?.trim().replace(/\/$/, "");
    const key = env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!base || !key) return json({ error: "Konfigurasi Supabase belum lengkap." }, 503);
    const query = new URLSearchParams({
      select: "id,asset_type,scene_id,shot_id,storage_bucket,storage_path,file_size_bytes,checksum_sha256,status",
      production_id: `eq.${productionId}`,
      status: "eq.stored",
      order: "created_at.asc",
      limit: "500",
    });
    const rowsResponse = await fetch(`${base}/rest/v1/saa_production_assets?${query.toString()}`, {
      headers: { apikey: key, Accept: "application/json" },
    });
    if (!rowsResponse.ok) throw new Error(`Metadata aset gagal dibaca (HTTP ${rowsResponse.status}).`);
    const rows = await rowsResponse.json() as AssetRow[];
    if (!rows.length) return json({ productionId, total: 0, passed: 0, failed: 0, message: "Belum ada aset stored untuk produksi ini." }, 200);

    const privacyByBucket = new Map<string, { private: boolean; status: number }>();
    const results = await Promise.all(rows.map(async row => {
      if (!["saa-production-assets", "saa-asset-library"].includes(row.storage_bucket)) {
        return { assetId: row.id, assetType: row.asset_type, pass: false, reason: "bucket_not_allowlisted" };
      }
      if (!/^[a-f0-9]{64}$/i.test(row.checksum_sha256 || "")) {
        return { assetId: row.id, assetType: row.asset_type, pass: false, reason: "sha256_missing_or_invalid" };
      }
      const encoded = row.storage_path.split("/").map(encodeURIComponent).join("/");
      const response = await fetch(`${base}/storage/v1/object/${row.storage_bucket}/${encoded}`, {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
      });
      if (!response.ok) return { assetId: row.id, assetType: row.asset_type, pass: false, reason: `storage_read_http_${response.status}` };
      const bytes = new Uint8Array(await response.arrayBuffer());
      const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
      const actual = [...digest].map(value => value.toString(16).padStart(2, "0")).join("");
      let privacy = privacyByBucket.get(row.storage_bucket);
      if (!privacy) {
        const publicProbe = await fetch(`${base}/storage/v1/object/public/${row.storage_bucket}/${encoded}`);
        privacy = { private: !publicProbe.ok, status: publicProbe.status };
        privacyByBucket.set(row.storage_bucket, privacy);
      }
      const hashMatches = actual.toLowerCase() === row.checksum_sha256!.toLowerCase();
      const sizeMatches = bytes.byteLength === row.file_size_bytes;
      return {
        assetId: row.id, assetType: row.asset_type, sceneId: row.scene_id, shotId: row.shot_id,
        bucket: row.storage_bucket, expectedSha256: row.checksum_sha256, actualSha256: actual,
        fileSizeBytes: bytes.byteLength, recordedFileSizeBytes: row.file_size_bytes,
        hashMatches, sizeMatches, bucketPrivate: privacy.private, publicProbeHttp: privacy.status,
        pass: hashMatches && sizeMatches && privacy.private,
      };
    }));
    const passed = results.filter(item => item.pass).length;
    return json({ productionId, total: results.length, passed, failed: results.length - passed, results }, passed === results.length ? 200 : 409);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Verifikasi integritas gagal." }, 502);
  }
};
