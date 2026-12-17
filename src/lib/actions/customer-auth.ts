"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  setCustomerSessionCookie,
  clearCustomerSessionCookie,
  getLoggedCustomer,
} from "@/lib/customer-auth";

export async function registerCustomerAction(storeSlug: string, formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const password = String(formData.get("password") ?? "");

  if (!name || !email || !password) {
    return { error: "Preencha nome, e-mail e senha." };
  }

  if (password.length < 6) {
    return { error: "A senha deve ter no mínimo 6 caracteres." };
  }

  const tenant = await prisma.tenant.findUnique({
    where: { slug: storeSlug },
    select: { id: true },
  });
  if (!tenant) return { error: "Loja não encontrada." };

  const existing = await prisma.customer.findUnique({
    where: { tenantId_email: { tenantId: tenant.id, email } },
    select: { id: true, passwordHash: true },
  });

  if (existing && existing.passwordHash) {
    return { error: "Já existe uma conta com este e-mail nesta loja. Faça login." };
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const customer = existing
    ? await prisma.customer.update({
        where: { id: existing.id },
        data: { name, phone: phone ?? undefined, passwordHash },
        select: {
          id: true,
          tenantId: true,
          name: true,
          email: true,
          phone: true,
          document: true,
          zipCode: true,
          state: true,
          city: true,
          neighborhood: true,
          street: true,
          complement: true,
        },
      })
    : await prisma.customer.create({
        data: {
          tenantId: tenant.id,
          name,
          email,
          phone,
          passwordHash,
        },
        select: {
          id: true,
          tenantId: true,
          name: true,
          email: true,
          phone: true,
          document: true,
          zipCode: true,
          state: true,
          city: true,
          neighborhood: true,
          street: true,
          complement: true,
        },
      });

  await setCustomerSessionCookie(customer.id, tenant.id);
  revalidatePath(`/${storeSlug}/checkout`);
  revalidatePath(`/${storeSlug}/conta`);

  return { success: true, customer };
}

export async function loginCustomerAction(storeSlug: string, formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Informe seu e-mail e sua senha." };
  }

  const tenant = await prisma.tenant.findUnique({
    where: { slug: storeSlug },
    select: { id: true },
  });
  if (!tenant) return { error: "Loja não encontrada." };

  const customer = await prisma.customer.findUnique({
    where: { tenantId_email: { tenantId: tenant.id, email } },
    select: {
      id: true,
      tenantId: true,
      name: true,
      email: true,
      phone: true,
      document: true,
      zipCode: true,
      state: true,
      city: true,
      neighborhood: true,
      street: true,
      complement: true,
      passwordHash: true,
    },
  });

  if (!customer) {
    return { error: "E-mail ou senha inválidos." };
  }

  if (!customer.passwordHash) {
    return {
      error:
        "Você já comprou aqui antes sem senha. Clique em 'Criar Conta' usando este mesmo e-mail para definir sua senha e recuperar seu histórico!",
    };
  }

  const valid = await bcrypt.compare(password, customer.passwordHash);
  if (!valid) {
    return { error: "E-mail ou senha inválidos." };
  }

  await setCustomerSessionCookie(customer.id, tenant.id);
  revalidatePath(`/${storeSlug}/checkout`);
  revalidatePath(`/${storeSlug}/conta`);

  const { passwordHash: _ignored, ...safeCustomer } = customer;
  void _ignored;

  return { success: true, customer: safeCustomer };
}

export async function logoutCustomerAction(storeSlug: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { slug: storeSlug },
    select: { id: true },
  });
  if (!tenant) return { success: true };

  await clearCustomerSessionCookie(tenant.id);
  revalidatePath(`/${storeSlug}/checkout`);
  revalidatePath(`/${storeSlug}/conta`);
  return { success: true };
}

export async function updateCustomerProfileAction(storeSlug: string, formData: FormData) {
  const tenant = await prisma.tenant.findUnique({
    where: { slug: storeSlug },
    select: { id: true },
  });
  if (!tenant) return { error: "Loja não encontrada." };

  const logged = await getLoggedCustomer(tenant.id);
  if (!logged) return { error: "Faça login para atualizar seus dados." };

  const name = String(formData.get("name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const document = String(formData.get("document") ?? "").trim() || null;
  const zipCode = String(formData.get("zipCode") ?? "").trim() || null;
  const state = String(formData.get("state") ?? "").trim().toUpperCase() || null;
  const city = String(formData.get("city") ?? "").trim() || null;
  const neighborhood = String(formData.get("neighborhood") ?? "").trim() || null;
  const street = String(formData.get("street") ?? "").trim() || null;
  const complement = String(formData.get("complement") ?? "").trim() || null;

  if (!name) return { error: "O nome é obrigatório." };

  await prisma.customer.update({
    where: { id: logged.id },
    data: {
      name,
      phone,
      document,
      zipCode,
      state,
      city,
      neighborhood,
      street,
      complement,
    },
  });

  revalidatePath(`/${storeSlug}/conta`);
  revalidatePath(`/${storeSlug}/checkout`);
  return { success: true };
}
