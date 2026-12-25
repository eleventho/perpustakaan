import { NextRequest } from "next/server";
import { requireAdminMaster } from "@/server/auth";
import { problemResponse } from "@/server/errors";

export async function authorizeCronOrMaster(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (secret && authHeader === `Bearer ${secret}`) {
    return { authorized: true as const, actorId: null as string | null };
  }

  const master = await requireAdminMaster();
  if ("error" in master) {
    return {
      authorized: false as const,
      response: problemResponse(
        master.error.status,
        master.error.code,
        master.error.title,
        master.error.detail
      ),
    };
  }

  return { authorized: true as const, actorId: master.pengguna.id };
}
