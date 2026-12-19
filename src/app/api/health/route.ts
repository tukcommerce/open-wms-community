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
      version: "0.1.0",
      time: new Date().toISOString(),
      db,
      configured,
      ...(detail ? { detail } : {}),
    },
    { status: ok ? 200 : 503 },
  );
}
