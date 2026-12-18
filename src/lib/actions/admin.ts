"use server";

import { revalidatePath, updateTag } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePlatformAdmin } from "@/lib/admin";
import { IMPERSONATE_COOKIE_NAME } from "@/lib/tenant";
import { slugify, sanitizeStoreSlug } from "@/lib/utils";
import bcrypt from "bcryptjs";

export async function toggleTenantStatus(tenantId: string) {
  await requirePlatformAdmin();
  
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { id: true, slug: true, active: true },
  });
  if (!tenant) return { error: "Loja não encontrada." };

  await prisma.tenant.update({
    where: { id: tenantId },
    data: { active: !tenant.active },
  });

  revalidatePath("/admin/tenants");
  revalidatePath(`/admin/tenants/${tenantId}`);
  revalidatePath(`/${tenant.slug}`);
  updateTag(`store-${tenant.slug}`);
}

export async function upsertPlan(formData: FormData) {
  await requirePlatformAdmin();
  
  const id = formData.get("id") as string | null;
  const name = String(formData.get("name") ?? "").trim();
  const priceMonthlyStr = String(formData.get("priceMonthly") ?? "0");
  const maxProducts = parseInt(String(formData.get("maxProducts") ?? "100"), 10);
  const description = String(formData.get("description") ?? "").trim();
  const active = formData.get("active") === "on";

  if (!name) return { error: "Nome é obrigatório." };

  const priceMonthly = Math.round(parseFloat(priceMonthlyStr) * 100); // Convertendo para centavos

  if (id) {
    await prisma.plan.update({
      where: { id },
      data: { name, priceMonthly, maxProducts, description, active },
    });
  } else {
    const slug = slugify(name);
    await prisma.plan.create({
      data: { name, slug, priceMonthly, maxProducts, description, active },
    });
  }

  revalidatePath("/admin/plans");
  revalidatePath("/");
}

export async function createSuperAdminUser(formData: FormData) {
  const session = await requirePlatformAdmin();
  
  if (session.user.role !== "PLATFORM_ADMIN") {
    return { error: "Apenas Administradores Gerais podem adicionar novos membros à equipe." };
  }

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const role = String(formData.get("role") ?? "PLATFORM_OPERATOR");

  if (!name || !email || !password) {
    return { error: "Preencha todos os campos obrigatórios." };
  }

  if (password.length < 6) {
    return { error: "A senha deve ter no mínimo 6 caracteres." };
  }

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    return { error: "Este e-mail já está sendo utilizado por outro usuário." };
  }

  const passwordHash = await bcrypt.hash(password, 10);

  await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role: role as "PLATFORM_ADMIN" | "PLATFORM_OPERATOR",
    },
  });

  revalidatePath("/admin/users");
  return { success: true };
}

export async function createTenantManually(formData: FormData) {
  const session = await requirePlatformAdmin();
  
  if (session.user.role !== "PLATFORM_ADMIN" && session.user.role !== "PLATFORM_OPERATOR") {
    return { error: "Acesso negado." };
  }

  const storeName = String(formData.get("storeName") ?? "").trim();
  const document = String(formData.get("document") ?? "").trim();
  const ownerName = String(formData.get("ownerName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!storeName || !document || !ownerName || !email || !password) {
    return { error: "Preencha todos os campos." };
  }

  if (password.length < 6) {
    return { error: "A senha deve ter no mínimo 6 caracteres." };
  }

  const storeSlug = slugify(storeName);

  const reservedWords = ["login", "register", "admin", "admin-login", "dashboard", "api", "loja", "pricing", "app", "manifest.webmanifest", "_next", "static", "public"];
  if (reservedWords.includes(storeSlug)) {
    return { error: "Este endereço da loja é reservado pelo sistema. Escolha outro." };
  }

  const existingSlug = await prisma.tenant.findUnique({ where: { slug: storeSlug } });
  if (existingSlug) {
    return { error: "O nome dessa loja já está em uso na plataforma. Escolha outro ou adicione um diferencial." };
  }

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    return { error: "Este e-mail já está sendo utilizado por outro usuário." };
  }

  let starterPlan = await prisma.plan.findUnique({ where: { slug: "starter" } });
  if (!starterPlan) {
    // Busca o plano mais básico disponível se o starter não existir
    starterPlan = await prisma.plan.findFirst({
      orderBy: { priceMonthly: 'asc' }
    });
    if (!starterPlan) {
      return { error: "Nenhum plano disponível no sistema. Crie um plano antes de cadastrar uma loja." };
    }
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const trialEndsAt = new Date();
  trialEndsAt.setDate(trialEndsAt.getDate() + 14);

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { name: ownerName, email, passwordHash, role: "STORE_OWNER" },
    });

    const tenant = await tx.tenant.create({
      data: {
        name: storeName,
        slug: storeSlug,
        description: `Bem-vindo à ${storeName}`,
        settings: { 
          create: {
            document: document
          } 
        },
      },
    });

    await tx.tenantMember.create({
      data: {
        tenantId: tenant.id,
        userId: user.id,
        role: "STORE_OWNER",
      },
    });

    await tx.subscription.create({
      data: {
        tenantId: tenant.id,
        planId: starterPlan!.id,
        status: "TRIALING",
        trialEndsAt,
      },
    });
  });

  revalidatePath("/admin/tenants");
  return { success: true };
}

export async function extendTenantAccess(tenantId: string, days: number = 30) {
  await requirePlatformAdmin();
  
  const tenant = await prisma.tenant.findUnique({ 
    where: { id: tenantId },
    select: {
      id: true,
      slug: true,
      active: true,
      subscription: {
        select: {
          id: true,
          currentPeriodEnd: true,
        },
      },
    },
  });
  
  if (!tenant) return { error: "Loja não encontrada." };

  const now = new Date();
  let newEndDate = new Date();
  
  if (tenant.subscription?.currentPeriodEnd && tenant.subscription.currentPeriodEnd > now) {
     newEndDate = new Date(tenant.subscription.currentPeriodEnd);
  }
  newEndDate.setDate(newEndDate.getDate() + days);

  if (tenant.subscription) {
    await prisma.subscription.update({
      where: { id: tenant.subscription.id },
      data: {
        status: "ACTIVE",
        currentPeriodEnd: newEndDate,
      }
    });
  } else {
    // Fallback if there is no subscription, which shouldn't happen normally
    const starterPlan = await prisma.plan.findFirst();
    if (starterPlan) {
      await prisma.subscription.create({
        data: {
          tenantId: tenant.id,
          planId: starterPlan.id,
          status: "ACTIVE",
          currentPeriodEnd: newEndDate,
        }
      });
    }
  }

  // Also ensure tenant is active administratively
  if (!tenant.active) {
     await prisma.tenant.update({ where: { id: tenantId }, data: { active: true } });
  }

  revalidatePath("/admin/tenants");
  revalidatePath(`/admin/tenants/${tenantId}`);
  revalidatePath(`/${tenant.slug}`);
  updateTag(`store-${tenant.slug}`);
}

// =========================================================
// GESTÃO AVANÇADA DE TENANTS PELO SUPERADMIN (LIBERDADE TOTAL)
// =========================================================

export async function updateTenantAsAdmin(tenantId: string, formData: FormData) {
  await requirePlatformAdmin();

  const existing = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { id: true, slug: true },
  });
  if (!existing) return { error: "Loja não encontrada." };

  const name = String(formData.get("name") ?? "").trim();
  const rawSlug = String(formData.get("slug") ?? "").trim();
  const slug = sanitizeStoreSlug(rawSlug || existing.slug);
  const description = String(formData.get("description") ?? "").trim();
  const customDomain = String(formData.get("customDomain") ?? "").trim() || null;
  const document = String(formData.get("document") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const contactEmail = String(formData.get("contactEmail") ?? "").trim();
  const contactPhone = String(formData.get("contactPhone") ?? "").trim();
  const enableCustomOrders = formData.get("enableCustomOrders") === "on";
  const whatsappNumber = String(formData.get("whatsappNumber") ?? "").trim() || null;
  const customOrderWhatsapp = String(formData.get("customOrderWhatsapp") ?? "").trim() || null;

  if (!name || !slug) {
    return { error: "Nome e link (slug) são obrigatórios." };
  }

  const reservedWords = [
    "login", "register", "admin", "admin-login", "dashboard", "api",
    "loja", "pricing", "app", "manifest.webmanifest", "_next", "static", "public",
  ];
  if (reservedWords.includes(slug)) {
    return { error: "Este link (slug) é reservado pelo sistema." };
  }

  if (slug !== existing.slug) {
    const conflict = await prisma.tenant.findUnique({ where: { slug }, select: { id: true } });
    if (conflict) return { error: "Já existe outra loja utilizando este link (slug)." };
  }

  await prisma.tenant.update({
    where: { id: tenantId },
    data: {
      name,
      slug,
      description,
      customDomain,
      settings: {
        upsert: {
          create: {
            document,
            address,
            contactEmail,
            contactPhone,
            enableCustomOrders,
            whatsappNumber,
            customOrderWhatsapp,
          },
          update: {
            document,
            address,
            contactEmail,
            contactPhone,
            enableCustomOrders,
            whatsappNumber,
            customOrderWhatsapp,
          },
        },
      },
    },
  });

  revalidatePath("/admin/tenants");
  revalidatePath(`/admin/tenants/${tenantId}`);
  revalidatePath(`/${existing.slug}`);
  revalidatePath(`/${slug}`);
  updateTag(`store-${existing.slug}`);
  updateTag(`store-${slug}`);

  return { success: true, slug };
}

export async function updateTenantSubscriptionAsAdmin(tenantId: string, formData: FormData) {
  await requirePlatformAdmin();

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { id: true, slug: true, subscription: { select: { id: true } } },
  });
  if (!tenant) return { error: "Loja não encontrada." };

  const planId = String(formData.get("planId") ?? "").trim();
  const status = String(formData.get("status") ?? "ACTIVE") as
    | "TRIALING"
    | "ACTIVE"
    | "PAST_DUE"
    | "CANCELED"
    | "INCOMPLETE";
  const currentPeriodEndRaw = String(formData.get("currentPeriodEnd") ?? "").trim();
  const trialEndsAtRaw = String(formData.get("trialEndsAt") ?? "").trim();

  if (!planId) return { error: "Selecione um plano." };

  const currentPeriodEnd = currentPeriodEndRaw ? new Date(`${currentPeriodEndRaw}T23:59:59`) : null;
  const trialEndsAt = trialEndsAtRaw ? new Date(`${trialEndsAtRaw}T23:59:59`) : null;

  if (tenant.subscription) {
    await prisma.subscription.update({
      where: { id: tenant.subscription.id },
      data: {
        planId,
        status,
        currentPeriodEnd,
        ...(trialEndsAt ? { trialEndsAt } : {}),
      },
    });
  } else {
    await prisma.subscription.create({
      data: {
        tenantId: tenant.id,
        planId,
        status,
        currentPeriodEnd,
        trialEndsAt,
      },
    });
  }

  revalidatePath("/admin/tenants");
  revalidatePath(`/admin/tenants/${tenantId}`);
  revalidatePath("/admin/finance");
  revalidatePath(`/${tenant.slug}`);
  updateTag(`store-${tenant.slug}`);

  return { success: true };
}

export async function registerManualPaymentAsAdmin(tenantId: string, formData: FormData) {
  await requirePlatformAdmin();

  const days = Math.max(1, parseInt(String(formData.get("days") ?? "30"), 10) || 30);
  const createInvoice = formData.get("createInvoice") === "on";
  const amountRaw = String(formData.get("amount") ?? "").trim();

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: {
      id: true,
      slug: true,
      active: true,
      subscription: {
        select: {
          id: true,
          currentPeriodEnd: true,
          plan: { select: { priceMonthly: true } },
        },
      },
    },
  });

  if (!tenant) return { error: "Loja não encontrada." };

  const now = new Date();
  let newEndDate = new Date(now);
  if (tenant.subscription?.currentPeriodEnd && tenant.subscription.currentPeriodEnd > now) {
    newEndDate = new Date(tenant.subscription.currentPeriodEnd);
  }
  newEndDate.setDate(newEndDate.getDate() + days);

  let subscriptionId = tenant.subscription?.id;
  let defaultPriceReais = (tenant.subscription?.plan?.priceMonthly ?? 0) / 100;

  if (subscriptionId) {
    await prisma.subscription.update({
      where: { id: subscriptionId },
      data: {
        status: "ACTIVE",
        currentPeriodEnd: newEndDate,
      },
    });
  } else {
    const starterPlan = await prisma.plan.findFirst({ orderBy: { priceMonthly: "asc" } });
    if (!starterPlan) return { error: "Nenhum plano cadastrado na plataforma." };
    const createdSub = await prisma.subscription.create({
      data: {
        tenantId: tenant.id,
        planId: starterPlan.id,
        status: "ACTIVE",
        currentPeriodEnd: newEndDate,
      },
    });
    subscriptionId = createdSub.id;
    defaultPriceReais = starterPlan.priceMonthly / 100;
  }

  if (!tenant.active) {
    await prisma.tenant.update({ where: { id: tenantId }, data: { active: true } });
  }

  if (createInvoice && subscriptionId) {
    const parsedAmount = amountRaw ? parseFloat(amountRaw.replace(",", ".")) : defaultPriceReais;
    const invoiceAmount = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : defaultPriceReais;

    await prisma.invoice.create({
      data: {
        tenantId: tenant.id,
        subscriptionId,
        amount: invoiceAmount,
        status: "PAID",
        dueDate: now,
        paidAt: now,
      },
    });
  }

  revalidatePath("/admin/tenants");
  revalidatePath(`/admin/tenants/${tenantId}`);
  revalidatePath("/admin/finance");
  revalidatePath(`/${tenant.slug}`);
  updateTag(`store-${tenant.slug}`);

  return { success: true };
}

export async function updateTenantOwnerAsAdmin(tenantId: string, formData: FormData) {
  await requirePlatformAdmin();

  const ownerId = String(formData.get("ownerId") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const newPassword = String(formData.get("newPassword") ?? "").trim();

  if (!ownerId || !name || !email) {
    return { error: "Nome e e-mail do responsável são obrigatórios." };
  }

  if (newPassword && newPassword.length < 6) {
    return { error: "A nova senha deve ter no mínimo 6 caracteres." };
  }

  const emailOwner = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (emailOwner && emailOwner.id !== ownerId) {
    return { error: "Este e-mail já pertence a outro usuário." };
  }

  const passwordHash = newPassword ? await bcrypt.hash(newPassword, 12) : undefined;

  await prisma.user.update({
    where: { id: ownerId },
    data: {
      name,
      email,
      ...(passwordHash ? { passwordHash } : {}),
    },
  });

  revalidatePath("/admin/tenants");
  revalidatePath(`/admin/tenants/${tenantId}`);
  return { success: true };
}

export async function deleteTenantPermanently(tenantId: string, confirmSlug: string) {
  const session = await requirePlatformAdmin();
  if (session.user.role !== "PLATFORM_ADMIN") {
    return { error: "Apenas Administradores Gerais podem excluir lojas permanentemente." };
  }

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { id: true, slug: true },
  });
  if (!tenant) return { error: "Loja não encontrada." };

  if (confirmSlug.trim() !== tenant.slug) {
    return { error: `Digite exatamente "${tenant.slug}" para confirmar a exclusão.` };
  }

  await prisma.tenant.delete({ where: { id: tenantId } });

  revalidatePath("/admin/tenants");
  revalidatePath("/admin");
  revalidatePath("/admin/finance");
  updateTag(`store-${tenant.slug}`);

  redirect("/admin/tenants");
}

export async function startImpersonatingTenant(tenantId: string) {
  await requirePlatformAdmin();

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { id: true },
  });
  if (!tenant) return { error: "Loja não encontrada." };

  const cookieStore = await cookies();
  cookieStore.set(IMPERSONATE_COOKIE_NAME, tenant.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 2, // 2 horas
  });

  redirect("/dashboard");
}

export async function stopImpersonatingTenant() {
  const cookieStore = await cookies();
  const tenantId = cookieStore.get(IMPERSONATE_COOKIE_NAME)?.value;
  cookieStore.delete(IMPERSONATE_COOKIE_NAME);

  if (tenantId) {
    redirect(`/admin/tenants/${tenantId}`);
  }
  redirect("/admin/tenants");
}

export async function updateSuperAdminUser(userId: string, formData: FormData) {
  const session = await requirePlatformAdmin();
  if (session.user.role !== "PLATFORM_ADMIN") {
    return { error: "Apenas Administradores Gerais podem editar a equipe." };
  }

  const name = String(formData.get("name") ?? "").trim();
  const role = String(formData.get("role") ?? "PLATFORM_OPERATOR") as
    | "PLATFORM_ADMIN"
    | "PLATFORM_OPERATOR";
  const newPassword = String(formData.get("newPassword") ?? "").trim();

  if (!name) return { error: "Nome é obrigatório." };
  if (newPassword && newPassword.length < 6) {
    return { error: "A nova senha deve ter no mínimo 6 caracteres." };
  }

  const passwordHash = newPassword ? await bcrypt.hash(newPassword, 10) : undefined;

  await prisma.user.update({
    where: { id: userId },
    data: {
      name,
      role,
      ...(passwordHash ? { passwordHash } : {}),
    },
  });

  revalidatePath("/admin/users");
  return { success: true };
}

export async function deleteSuperAdminUser(userId: string) {
  const session = await requirePlatformAdmin();
  if (session.user.role !== "PLATFORM_ADMIN") {
    return { error: "Apenas Administradores Gerais podem remover membros da equipe." };
  }
  if (session.user.id === userId) {
    return { error: "Você não pode remover sua própria conta." };
  }

  await prisma.user.delete({ where: { id: userId } });
  revalidatePath("/admin/users");
  return { success: true };
}
