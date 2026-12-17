import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string; number: string }> }
) {
  try {
    const { slug, number } = await params;

    if (number !== "1" && number !== "2") {
      return new NextResponse("Not found", { status: 404 });
    }

    const tenant = await prisma.tenant.findUnique({
      where: { slug },
      select: {
        settings: {
          select:
            number === "1"
              ? { banner1ImageUrl: true }
              : { banner2ImageUrl: true },
        },
      },
    });

    const settings = tenant?.settings as
      | { banner1ImageUrl?: string | null; banner2ImageUrl?: string | null }
      | null
      | undefined;
    const bannerUrl =
      number === "1" ? settings?.banner1ImageUrl : settings?.banner2ImageUrl;

    if (!bannerUrl) {
      return new NextResponse("Not found", { status: 404 });
    }

    if (!bannerUrl.startsWith("data:image")) {
      return NextResponse.redirect(bannerUrl);
    }

    const matches = bannerUrl.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
      return new NextResponse("Invalid base64", { status: 400 });
    }

    const contentType = matches[1];
    const buffer = Buffer.from(matches[2], "base64");

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=31536000",
      },
    });
  } catch (error) {
    console.error("Banner API Error:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
