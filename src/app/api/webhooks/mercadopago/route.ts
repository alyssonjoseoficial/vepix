export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import crypto from "crypto";
import { MercadoPagoConfig, Payment } from "mercadopago";

export async function POST(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const body = await req.json().catch(() => null);
    const dataId = body?.data?.id || url.searchParams.get("data.id") || url.searchParams.get("id");
    const type = body?.type || url.searchParams.get("type") || url.searchParams.get("topic");

    const action = body?.action || url.searchParams.get("action");
    const isPayment = type === "payment" || action?.startsWith("payment");

    if (!dataId) {
      return NextResponse.json({ received: true });
    }

    // DEBUG: Registrar que o webhook bateu aqui
    try {
      await prisma.platformNotification.create({
        data: {
          link: "/admin/finance",
          message: `📡 Webhook SaaS Recebido! ID: ${dataId}, Type: ${type}, Action: ${action}`,
        }
      });
    } catch (e) {}

    // Assinatura válida ou fallback (confiamos no payment.get). Buscar detalhes do pagamento no MP.
    const accessToken = process.env.MP_ACCESS_TOKEN;
    if (!accessToken) return NextResponse.json({ error: "Token ausente" }, { status: 500 });
    
    const client = new MercadoPagoConfig({ accessToken });
    const payment = new Payment(client);
    
    const mpPayment = await payment.get({ id: dataId });
    
    if (mpPayment.status === "approved" && mpPayment.external_reference) {
      // external_reference formato: tenantId___planId
      const [tenantId, planId] = mpPayment.external_reference.split("___");
      
      if (tenantId && planId) {
        const tenant = await prisma.tenant.findUnique({
          where: { id: tenantId },
          select: { id: true, slug: true, createdAt: true },
        });
        if (!tenant) return NextResponse.json({ error: "Tenant não encontrado" }, { status: 404 });

        const existingSub = await prisma.subscription.findUnique({ where: { tenantId } });
        
        const now = new Date();
        const trialEndsAt = new Date(tenant.createdAt);
        trialEndsAt.setDate(trialEndsAt.getDate() + 14);

        let baseDate = now;
        if (existingSub?.currentPeriodEnd && existingSub.currentPeriodEnd > now) {
          baseDate = new Date(existingSub.currentPeriodEnd);
        } else if (trialEndsAt > now) {
          baseDate = trialEndsAt;
        }

        const nextMonth = new Date(baseDate);
        nextMonth.setDate(nextMonth.getDate() + 30); // Recarga de 30 dias

        if (existingSub) {
          await prisma.subscription.update({
            where: { tenantId },
            data: {
              planId,
              status: "ACTIVE",
              currentPeriodEnd: nextMonth,
            }
          });
        } else {
          await prisma.subscription.create({
            data: {
              tenantId,
              planId,
              status: "ACTIVE",
              currentPeriodEnd: nextMonth,
            }
          });
        }

        await prisma.platformNotification.create({
          data: {
            tenantId,
            link: "/dashboard/billing",
            message: `🎉 Assinatura SaaS Confirmada! Seu plano foi ativado com sucesso.`,
          }
        });

        revalidatePath(`/${tenant.slug}`);
        revalidateTag(`store-${tenant.slug}`, "max");
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Erro no webhook MP:", error);
    return NextResponse.json({ error: "Erro interno" }, { status: 500 });
  }
}

