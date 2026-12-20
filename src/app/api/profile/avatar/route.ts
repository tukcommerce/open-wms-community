import type { SupabaseClient } from "@supabase/supabase-js";
import { getAuthContext } from "@/lib/auth";
import { isSchemaGapError } from "@/lib/hydrate";
import { jsonError, jsonOk } from "@/lib/http";
import { getAdminClient } from "@/lib/supabase/public";
import type { Profile } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 프로필 사진 Storage 버킷 — public: true, 서버(service_role)가 없으면 자동 생성 */
const BUCKET = "comm-avatars";
const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIMES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;
const ALLOWED_MIME_SET = new Set<string>(ALLOWED_MIMES);

const SQL_HINT =
  "프로필 사진 기능을 준비 중이에요. Supabase SQL Editor에서 supabase/upgrade-2026-12-20-avatar.sql 을 한 번 실행해 주세요.";

interface ImageType {
  mime: string;
  ext: string;
}

/** 파일 앞자리(매직 바이트)로 실제 이미지 형식을 판별 — 확장자·헤더 위조 파일 차단 */
function detectImageType(bytes: Uint8Array): ImageType | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  if (bytes.length >= 6) {
    const head = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
    if (head === "GIF8") return { mime: "image/gif", ext: "gif" };
  }
  if (bytes.length >= 12) {
    const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
    const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (riff === "RIFF" && webp === "WEBP") return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

/** 버킷이 없으면 자동 생성하고, 비공개로 만들어져 있으면 공개로 고칩니다. 실패 시 오류 메시지 반환 */
async function ensureAvatarsBucket(admin: SupabaseClient): Promise<string | null> {
  try {
    const { data: bucket, error: getErr } = await admin.storage.getBucket(BUCKET);
    if (!getErr && bucket) {
      if (bucket.public !== true) {
        const { error: updErr } = await admin.storage.updateBucket(BUCKET, {
          public: true,
          fileSizeLimit: MAX_BYTES,
          allowedMimeTypes: [...ALLOWED_MIMES],
        });
        if (updErr) return updErr.message;
      }
      return null;
    }

    const { error: createErr } = await admin.storage.createBucket(BUCKET, {
      public: true,
      fileSizeLimit: MAX_BYTES,
      allowedMimeTypes: [...ALLOWED_MIMES],
    });
    if (!createErr) return null;

    // 동시에 다른 요청이 먼저 만든 경우 — 한 번 더 확인
    if (/already exists|duplicate/i.test(createErr.message ?? "")) return null;
    const { error: recheck } = await admin.storage.getBucket(BUCKET);
    if (!recheck) return null;
    return createErr.message || "Storage 버킷을 만들지 못했습니다.";
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/** 우리 버킷의 공개 URL 에서 Storage 객체 경로를 뽑아냅니다. (다른 도메인 URL 이면 null) */
function storagePathFromPublicUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  const path = url.slice(idx + marker.length).split("?")[0];
  if (!path) return null;
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

async function removeStorageObject(admin: SupabaseClient, path: string | null) {
  if (!path) return;
  try {
    await admin.storage.from(BUCKET).remove([path]);
  } catch {
    // 지우기 실패는 무시 — 새 사진·프로필 저장에는 영향 없음
  }
}

/**
 * POST /api/profile/avatar — 내 프로필 사진 업로드·변경
 * multipart/form-data: file (PNG·JPG·WEBP·GIF, 2MB 이하)
 * 서버(service_role)로 comm-avatars 버킷을 자동 준비하고, 공개 URL 을 comm_profiles.avatar_url 에 저장합니다.
 */
export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");
  if (ctx.profile.banned) return jsonError(403, "이용이 제한된 계정입니다.");

  const admin = getAdminClient();
  if (!admin) return jsonError(503, "서버에 SUPABASE_SERVICE_ROLE_KEY 가 설정되지 않았습니다.");

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError(400, "업로드 요청을 읽지 못했습니다. 파일을 다시 선택해 주세요.");
  }

  const file = form.get("file");
  if (!file || typeof file === "string") {
    return jsonError(400, "사진 파일을 선택해 주세요.");
  }
  const upload = file as File;

  if (upload.size <= 0) return jsonError(400, "빈 파일은 올릴 수 없어요.");
  if (upload.size > MAX_BYTES) return jsonError(413, "프로필 사진은 2MB 이하만 올릴 수 있어요.");

  const declared = (upload.type || "").toLowerCase();
  if (declared && !ALLOWED_MIME_SET.has(declared)) {
    return jsonError(400, "PNG·JPG·WEBP·GIF 이미지 파일만 올릴 수 있어요.");
  }

  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await upload.arrayBuffer());
  } catch {
    return jsonError(400, "파일을 읽지 못했어요. 다시 선택해 주세요.");
  }
  const detected = detectImageType(bytes);
  if (!detected) {
    return jsonError(400, "올린 파일이 PNG·JPG·WEBP·GIF 이미지가 아니에요.");
  }

  // SQL(avatar_url 컬럼)이 아직 적용되지 않았으면 업로드 전에 안내하고 끝냅니다.
  const schemaCheck = await admin.from("comm_profiles").select("avatar_url").limit(1);
  if (schemaCheck.error && isSchemaGapError(schemaCheck.error)) {
    return jsonError(503, SQL_HINT);
  }

  const bucketError = await ensureAvatarsBucket(admin);
  if (bucketError) return jsonError(500, `사진 저장소를 준비하지 못했어요: ${bucketError}`);

  const userId = ctx.user.id;
  const objectPath = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${detected.ext}`;

  const { error: uploadErr } = await admin.storage.from(BUCKET).upload(objectPath, bytes, {
    contentType: detected.mime,
    cacheControl: "31536000",
    upsert: false,
  });
  if (uploadErr) return jsonError(500, `사진 업로드 실패: ${uploadErr.message}`);

  const { data: urlData } = admin.storage.from(BUCKET).getPublicUrl(objectPath);
  const publicUrl = urlData.publicUrl;

  const { error: updateErr } = await admin.from("comm_profiles").update({ avatar_url: publicUrl }).eq("id", userId);
  if (updateErr) {
    await removeStorageObject(admin, objectPath);
    if (isSchemaGapError(updateErr)) return jsonError(503, SQL_HINT);
    return jsonError(500, `프로필 사진 저장 실패: ${updateErr.message}`);
  }

  // 이전에 올린 내 사진이 우리 버킷에 있으면 정리
  const oldPath = storagePathFromPublicUrl(ctx.profile.avatar_url ?? null);
  if (oldPath && oldPath !== objectPath) await removeStorageObject(admin, oldPath);

  const profile: Profile = { ...ctx.profile, avatar_url: publicUrl };
  return jsonOk({ avatar_url: publicUrl, profile });
}

/**
 * DELETE /api/profile/avatar — 프로필 사진 지우기(이모지 아바타로 되돌리기)
 * comm_profiles.avatar_url = null 로 저장하고, Storage 의 예전 사진 파일도 정리합니다.
 */
export async function DELETE() {
  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");

  const admin = getAdminClient();
  if (!admin) return jsonError(503, "서버에 SUPABASE_SERVICE_ROLE_KEY 가 설정되지 않았습니다.");

  const oldUrl = ctx.profile.avatar_url ?? null;
  const { error } = await admin.from("comm_profiles").update({ avatar_url: null }).eq("id", ctx.user.id);
  if (error) {
    if (isSchemaGapError(error)) return jsonError(503, SQL_HINT);
    return jsonError(500, `프로필 사진 삭제 실패: ${error.message}`);
  }

  const oldPath = storagePathFromPublicUrl(oldUrl);
  if (oldPath) await removeStorageObject(admin, oldPath);

  const profile: Profile = { ...ctx.profile, avatar_url: null };
  return jsonOk({ avatar_url: null, profile });
}
