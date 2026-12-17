import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

const CUSTOMER_COOKIE_PREFIX = "vepix_cust_";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 dias

function getSigningSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "vepix_customer_fallback_secret_2026"
  );
}

function getCookieName(tenantId: string): string {
  // Um cookie isolado por loja permite que o cliente fique logado em várias lojas simultaneamente
  const shortHash = crypto
    .createHash("sha256")
    .update(tenantId)
    .digest("hex")
    .slice(0, 12);
  return `${CUSTOMER_COOKIE_PREFIX}${shortHash}`;
}

interface CustomerSessionPayload {
  cid: string;
  tid: string;
  exp: number;
}

function signToken(payload: CustomerSessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): CustomerSessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, receivedSig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(receivedSig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as CustomerSessionPayload;
    if (!parsed.cid || !parsed.tid || !parsed.exp) return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function setCustomerSessionCookie(customerId: string, tenantId: string) {
  const token = signToken({
    cid: customerId,
    tid: tenantId,
    exp: Date.now() + SESSION_TTL_SECONDS * 1000,
  });

  const cookieStore = await cookies();
  cookieStore.set(getCookieName(tenantId), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearCustomerSessionCookie(tenantId: string) {
  const cookieStore = await cookies();
  cookieStore.delete(getCookieName(tenantId));
}

export interface LoggedCustomerProfile {
  id: string;
  tenantId: string;
  name: string;
  email: string;
  phone: string | null;
  document: string | null;
  zipCode: string | null;
  state: string | null;
  city: string | null;
  neighborhood: string | null;
  street: string | null;
  complement: string | null;
}

export async function getLoggedCustomer(
  tenantId: string
): Promise<LoggedCustomerProfile | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(getCookieName(tenantId))?.value;
  if (!token) return null;

  const payload = verifyToken(token);
  if (!payload || payload.tid !== tenantId) return null;

  const customer = await prisma.customer.findFirst({
    where: { id: payload.cid, tenantId },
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

  return customer;
}
