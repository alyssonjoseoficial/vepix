import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getLoggedCustomer } from "@/lib/customer-auth";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  const tenant = await prisma.tenant.findUnique({
    where: { slug },
    select: { id: true },
  });

  if (!tenant) {
    return NextResponse.json({ customer: null });
  }

  const customer = await getLoggedCustomer(tenant.id);

  return NextResponse.json(
    {
      customer: customer
        ? {
            id: customer.id,
            name: customer.name,
            email: customer.email,
          }
        : null,
    },
    {
      headers: {
        "Cache-Control": "private, no-store",
      },
    }
  );
}
