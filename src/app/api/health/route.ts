import { NextResponse } from "next/server";
import { isAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/config";
import { getPublicClient } from "@/lib/supabase/public";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const configured = {
    supabase: isSupabaseConfigured(),
    service_role: isAdminConfigured(),
  };

  let db: "ok" | "unconfigured" | "error" = "unconfigured";
  let detail: string | null = null;
  const features = {
    /** 2026-12-20 리팩토링(역할·1~8단계 해금·성공 인증·해결 채택) 스키마 적용 여부 */
    growth_schema: false,
    stage_rules: false,
  };

  if (configured.supabase) {
    const supa = getPublicClient();
    if (!supa) {
      db = "error";
      detail = "supabase client init failed";
    } else {
      try {
        const { error } = await supa.from("comm_channels").select("id").limit(1);
        if (error) {
          db = "error";
          detail = error.message;
        } else {
          db = "ok";
          const [roleCheck, successCheck, solutionCheck, stageCheck] = await Promise.all([
            supa.from("comm_profiles").select("role").limit(1),
            supa.from("comm_recipe_successes").select("id").limit(1),
            supa.from("comm_solutions").select("message_id").limit(1),
            supa.from("comm_stage_rules").select("stage").limit(1),
          ]);
          features.growth_schema = !roleCheck.error && !successCheck.error && !solutionCheck.error;
          features.stage_rules = !stageCheck.error;
        }
      } catch (err) {
        db = "error";
        detail = err instanceof Error ? err.message : String(err);
      }
    }
  }

  const ok = db !== "error";
  return NextResponse.json(
    {
      ok,
      service: "open-wms-community",
      version: "0.2.0",
      time: new Date().toISOString(),
      db,
      configured,
      features,
      ...(detail ? { detail } : {}),
    },
    { status: ok ? 200 : 503 },
  );
}
