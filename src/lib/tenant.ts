import { cache } from "react";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";

const BASE64_SENTINEL = "__BASE64__";

export type ResolvedMediaUrls = {
  logoUrl: string | null;
  banner1ImageUrl: string | null;
  banner2ImageUrl: string | null;
};

type RawMediaFlags = {
  logoUrl: string | null;
  banner1ImageUrl: string | null;
  banner2ImageUrl: string | null;
};

async function fetchMediaFlagsByTenantId(tenantId: string): Promise<RawMediaFlags> {
  try {
    const rows = await prisma.$queryRaw<RawMediaFlags[]>`
      SELECT
        CASE
          WHEN t.logoUrl IS NULL OR t.logoUrl = '' THEN NULL
          WHEN LEFT(t.logoUrl, 10) = 'data:image' THEN ${BASE64_SENTINEL}
          ELSE t.logoUrl
        END AS logoUrl,
        CASE
          WHEN s.banner1ImageUrl IS NULL OR s.banner1ImageUrl = '' THEN NULL
          WHEN LEFT(s.banner1ImageUrl, 10) = 'data:image' THEN ${BASE64_SENTINEL}
          ELSE s.banner1ImageUrl
        END AS banner1ImageUrl,
        CASE
          WHEN s.banner2ImageUrl IS NULL OR s.banner2ImageUrl = '' THEN NULL
          WHEN LEFT(s.banner2ImageUrl, 10) = 'data:image' THEN ${BASE64_SENTINEL}
          ELSE s.banner2ImageUrl
        END AS banner2ImageUrl
      FROM \`Tenant\` t
      LEFT JOIN \`StoreSettings\` s ON s.tenantId = t.id
      WHERE t.id = ${tenantId}
      LIMIT 1
    `;
    return rows[0] ?? { logoUrl: null, banner1ImageUrl: null, banner2ImageUrl: null };
  } catch {
    return { logoUrl: null, banner1ImageUrl: null, banner2ImageUrl: null };
  }
}

async function fetchMediaFlagsBySlug(slug: string): Promise<RawMediaFlags> {
  try {
    const rows = await prisma.$queryRaw<RawMediaFlags[]>`
      SELECT
        CASE
          WHEN t.logoUrl IS NULL OR t.logoUrl = '' THEN NULL
          WHEN LEFT(t.logoUrl, 10) = 'data:image' THEN ${BASE64_SENTINEL}
          ELSE t.logoUrl
        END AS logoUrl,
        CASE
          WHEN s.banner1ImageUrl IS NULL OR s.banner1ImageUrl = '' THEN NULL
          WHEN LEFT(s.banner1ImageUrl, 10) = 'data:image' THEN ${BASE64_SENTINEL}
          ELSE s.banner1ImageUrl
        END AS banner1ImageUrl,
        CASE
          WHEN s.banner2ImageUrl IS NULL OR s.banner2ImageUrl = '' THEN NULL
          WHEN LEFT(s.banner2ImageUrl, 10) = 'data:image' THEN ${BASE64_SENTINEL}
          ELSE s.banner2ImageUrl
        END AS banner2ImageUrl
      FROM \`Tenant\` t
      LEFT JOIN \`StoreSettings\` s ON s.tenantId = t.id
      WHERE t.slug = ${slug}
      LIMIT 1
    `;
    return rows[0] ?? { logoUrl: null, banner1ImageUrl: null, banner2ImageUrl: null };
  } catch {
    return { logoUrl: null, banner1ImageUrl: null, banner2ImageUrl: null };
  }
}

function formatMediaUrls(
  raw: RawMediaFlags,
  slug: string,
  updatedAt: Date | string
): ResolvedMediaUrls {
  const version = new Date(updatedAt).getTime();
  return {
    logoUrl:
      raw.logoUrl === BASE64_SENTINEL
        ? `/api/public/${slug}/logo?v=${version}`
        : raw.logoUrl ?? null,
    banner1ImageUrl:
      raw.banner1ImageUrl === BASE64_SENTINEL
        ? `/api/public/${slug}/banner/1?v=${version}`
        : raw.banner1ImageUrl ?? null,
    banner2ImageUrl:
      raw.banner2ImageUrl === BASE64_SENTINEL
        ? `/api/public/${slug}/banner/2?v=${version}`
        : raw.banner2ImageUrl ?? null,
  };
}

/**
 * Resolve logoUrl e banners sem trafegar megabytes de Base64 do MySQL.
 * Quando a coluna contém data:image Base64, retorna a URL cacheada da rota pública.
 */
export async function resolveTenantMediaUrls(
  tenantId: string,
  slug: string,
  updatedAt: Date | string
): Promise<ResolvedMediaUrls> {
  const raw = await fetchMediaFlagsByTenantId(tenantId);
  return formatMediaUrls(raw, slug, updatedAt);
}

export const getStorefrontTenantMeta = cache(async (slug: string) => {
  const fetchMeta = unstable_cache(
    async (storeSlug: string) => {
      const [tenant, rawMedia] = await Promise.all([
        prisma.tenant.findUnique({
          where: { slug: storeSlug },
          select: {
            id: true,
            name: true,
            slug: true,
            description: true,
            primaryColor: true,
            secondaryColor: true,
            active: true,
            createdAt: true,
            updatedAt: true,
            subscription: {
              select: {
                id: true,
                status: true,
                currentPeriodEnd: true,
                trialEndsAt: true,
                planId: true,
              },
            },
          },
        }),
        fetchMediaFlagsBySlug(storeSlug),
      ]);

      if (!tenant) return null;

      const media = formatMediaUrls(rawMedia, tenant.slug, tenant.updatedAt);

      return {
        ...tenant,
        logoUrl: media.logoUrl,
        banner1ImageUrl: media.banner1ImageUrl,
        banner2ImageUrl: media.banner2ImageUrl,
      };
    },
    [`storefront-meta-${slug}`],
    { revalidate: 60, tags: [`store-${slug}`] }
  );

  return fetchMeta(slug);
});

export const getTenantBySlug = cache(async (slug: string) => {
  const [tenant, rawMedia] = await Promise.all([
    prisma.tenant.findUnique({
      where: { slug },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        primaryColor: true,
        secondaryColor: true,
        customDomain: true,
        active: true,
        createdAt: true,
        updatedAt: true,
        subscription: { include: { plan: true } },
      },
    }),
    fetchMediaFlagsBySlug(slug),
  ]);

  if (!tenant) return null;

  const media = formatMediaUrls(rawMedia, tenant.slug, tenant.updatedAt);

  return {
    ...tenant,
    logoUrl: media.logoUrl,
  };
});

export const getCurrentTenant = cache(async () => {
  const session = await auth();
  if (!session?.user?.tenantId) return null;

  const [tenant, rawMedia] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: session.user.tenantId },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        primaryColor: true,
        secondaryColor: true,
        customDomain: true,
        active: true,
        createdAt: true,
        updatedAt: true,
        subscription: { include: { plan: true } },
      },
    }),
    fetchMediaFlagsByTenantId(session.user.tenantId),
  ]);

  if (!tenant) return null;

  const media = formatMediaUrls(rawMedia, tenant.slug, tenant.updatedAt);

  return {
    ...tenant,
    logoUrl: media.logoUrl,
    banner1ImageUrl: media.banner1ImageUrl,
    banner2ImageUrl: media.banner2ImageUrl,
  };
});

export const requireTenantAccess = cache(async () => {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role === "PLATFORM_ADMIN" || session.user.role === "PLATFORM_OPERATOR") {
    redirect("/admin");
  }

  if (!session?.user?.tenantId) {
    throw new Error("UNAUTHORIZED");
  }

  const tenant = await getCurrentTenant();
  if (!tenant) throw new Error("TENANT_NOT_FOUND");

  return { session, tenant };
});

export function isSubscriptionActive(status: string) {
  return status === "ACTIVE" || status === "TRIALING";
}
