import { requireTenantAccess } from "@/lib/tenant";
import { Card } from "@/components/ui/card";
import { StoreQrCodeCard } from "@/components/shared/store-qrcode-card";
import { QrCode, Smartphone, Store } from "lucide-react";

export default async function DashboardQrCodePage() {
  const { tenant } = await requireTenantAccess();

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">QR Code & Divulgação</h1>
        <p className="mt-1 text-sm text-slate-500">
          Divulgue sua vitrine no balcão, embalagens, cartões de visita e redes sociais.
        </p>
      </div>

      <Card className="p-5 sm:p-8">
        <StoreQrCodeCard
          storeName={tenant.name}
          storeSlug={tenant.slug}
          primaryColor={tenant.primaryColor}
        />
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-4 space-y-1.5">
          <QrCode className="h-5 w-5 text-blue-600" />
          <h3 className="text-sm font-bold text-slate-900">Coloque no balcão</h3>
          <p className="text-xs text-slate-500">
            Imprima o Cartaz de Balcão pronto e deixe visível no caixa ou vitrine física.
          </p>
        </Card>
        <Card className="p-4 space-y-1.5">
          <Store className="h-5 w-5 text-emerald-600" />
          <h3 className="text-sm font-bold text-slate-900">Envie nas embalagens</h3>
          <p className="text-xs text-slate-500">
            Imprima o QR Code em adesivos ou panfletos para gerar recompras rápidas.
          </p>
        </Card>
        <Card className="p-4 space-y-1.5">
          <Smartphone className="h-5 w-5 text-purple-600" />
          <h3 className="text-sm font-bold text-slate-900">Integrado ao App VePix</h3>
          <p className="text-xs text-slate-500">
            Quem escaneia seu QR Code e instala o App VePix abre sua loja direto em 1 toque.
          </p>
        </Card>
      </div>
    </div>
  );
}
