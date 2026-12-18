import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ notifications: [] });
  }

  let tenantId = session.user.tenantId;
  const role = session.user.role;

  if (role === "PLATFORM_ADMIN" || role === "PLATFORM_OPERATOR") {
    tenantId = null;
  } else if (!tenantId) {
    return NextResponse.json({ notifications: [] });
  }

  const notifications = await prisma.platformNotification.findMany({
    where: { tenantId },
    orderBy: { createdAt: "desc" },
    take: 10,
    select: {
      id: true,
      message: true,
      link: true,
      read: true,
      createdAt: true,
    },
  });

  return NextResponse.json(
    { notifications },
    {
      headers: {
        "Cache-Control": "private, no-store",
      },
    }
  );
}
