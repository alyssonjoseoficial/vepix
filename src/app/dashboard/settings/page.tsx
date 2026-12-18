import { requireTenantAccess } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { updateStoreSettings } from "@/lib/actions/store";
import { Card, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { BannerSettingsFields } from "@/components/dashboard/banner-settings-fields";
import { SubmitButton } from "./submit-button";

export default async function SettingsPage() {
  const { tenant } = await requireTenantAccess();

  const settings = await prisma.storeSettings.findUnique({
    where: { tenantId: tenant.id },
    select: {
      pixKey: true,
      mpAccessToken: true,
      mpPublicKey: true,
      contactEmail: true,
      contactPhone: true,
      enableCustomOrders: true,
      whatsappNumber: true,
      customOrderWhatsapp: true,
      document: true,
      address: true,
      freeShippingMinAmount: true,
      heroBannerMode: true,
      heroBannerUrls: true,
      heroBannerLink: true,
      banner1Tag: true,
      banner1Title: true,
      banner1Subtitle: true,
      banner1Color: true,
      banner1Mode: true,
      banner2Tag: true,
      banner2Title: true,
      banner2Subtitle: true,
      banner2Color: true,
      banner2Mode: true,
    },
  });

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-3xl font-bold text-slate-900">Configurações da loja</h1>
      <Card>
        <CardTitle>Identidade visual e contato</CardTitle>
        <form action={updateStoreSettings} className="mt-6 space-y-4">
          <div>
            <Label htmlFor="logo">Logo da Loja</Label>
            <div className="mt-2 flex items-center gap-4">
              {tenant.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={tenant.logoUrl} alt="Logo Atual" className="h-16 w-16 rounded-full object-cover border border-slate-200" />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-500 border border-slate-200">
                  {tenant.name.charAt(0)}
                </div>
              )}
              <Input id="logo" name="logo" type="file" accept="image/*" className="max-w-xs" />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Envie qualquer imagem (JPG, PNG, WebP). O sistema converte e otimiza automaticamente para <strong>.webp</strong> leve sem perder qualidade.
            </p>
          </div>
          <div>
            <Label htmlFor="name">Nome da loja</Label>
            <Input id="name" name="name" defaultValue={tenant.name} required />
          </div>
          <div>
            <Label htmlFor="description">Descrição</Label>
            <Textarea id="description" name="description" defaultValue={tenant.description ?? ""} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="primaryColor">Cor primária</Label>
              <Input id="primaryColor" name="primaryColor" type="color" defaultValue={tenant.primaryColor} />
            </div>
            <div>
              <Label htmlFor="secondaryColor">Cor secundária</Label>
              <Input id="secondaryColor" name="secondaryColor" type="color" defaultValue={tenant.secondaryColor} />
            </div>
          </div>
          
          <div className="space-y-4 pt-4 border-t border-slate-100">
            <h3 className="font-semibold text-slate-900">Configurações de Pagamento</h3>
            <div>
              <Label htmlFor="mpAccessToken">Mercado Pago - Access Token (Checkout Cartão e PIX)</Label>
              <Input
                id="mpAccessToken"
                name="mpAccessToken"
                defaultValue={settings?.mpAccessToken || ""}
                placeholder="APP_USR-..."
              />
              <p className="mt-1 text-xs text-slate-500">
                Necessário para processar pagamentos na sua loja. Obtenha no painel de desenvolvedor do Mercado Pago.
              </p>
            </div>
            
            <div>
              <Label htmlFor="mpPublicKey">Mercado Pago - Public Key</Label>
              <Input
                id="mpPublicKey"
                name="mpPublicKey"
                defaultValue={settings?.mpPublicKey || ""}
                placeholder="APP_USR-..."
              />
              <p className="mt-1 text-xs text-slate-500">
                Usada para renderizar o checkout transparente no navegador do cliente.
              </p>
            </div>

            <div>
              <Label htmlFor="pixKey">Chave PIX Manual (Opcional - Transferência Direta)</Label>
              <Input
                id="pixKey"
                name="pixKey"
                defaultValue={settings?.pixKey || ""}
                placeholder="Seu CPF, CNPJ, E-mail ou Telefone"
              />
              <p className="mt-1 text-xs text-slate-500">
                Só preencha se quiser oferecer a opção de PIX manual onde você confere o comprovante.
              </p>
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
            <label className="flex items-start justify-between gap-3 cursor-pointer">
              <div>
                <h3 className="font-semibold text-amber-950">Módulo de Encomendas & WhatsApp</h3>
                <p className="text-xs text-amber-800/85 mt-0.5 leading-relaxed">
                  Ative somente se esta loja aceita pedidos sob encomenda. Quando desativado, a loja opera 100% com compras automáticas e <strong>nenhum botão de WhatsApp</strong> é exibido na vitrine. Quando ativado, o botão de WhatsApp aparece <strong>exclusivamente na página de Encomendas</strong>.
                </p>
              </div>
              <input
                type="checkbox"
                name="enableCustomOrders"
                defaultChecked={Boolean(settings?.enableCustomOrders)}
                className="mt-1 h-5 w-5 shrink-0 accent-amber-600"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2 border-t border-amber-200/70 pt-4">
              <div>
                <Label htmlFor="whatsappNumber">WhatsApp da Loja (Usado nas Encomendas)</Label>
                <Input
                  id="whatsappNumber"
                  name="whatsappNumber"
                  defaultValue={settings?.whatsappNumber ?? ""}
                  placeholder="Ex: (79) 99999-9999"
                />
                <p className="mt-1 text-xs text-slate-500">
                  Exibido apenas na página de Encomendas quando o módulo acima estiver ativado.
                </p>
              </div>
              <div>
                <Label htmlFor="customOrderWhatsapp">WhatsApp Específico para Encomendas (Opcional)</Label>
                <Input
                  id="customOrderWhatsapp"
                  name="customOrderWhatsapp"
                  defaultValue={settings?.customOrderWhatsapp ?? ""}
                  placeholder="Opcional — se vazio, usa o WhatsApp da loja"
                />
                <p className="mt-1 text-xs text-slate-500">
                  Preencha apenas se quiser direcionar encomendas para um número separado.
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="contactEmail">E-mail de contato</Label>
              <Input id="contactEmail" name="contactEmail" type="email" defaultValue={settings?.contactEmail ?? ""} />
            </div>
            <div>
              <Label htmlFor="contactPhone">Telefone da Loja / Responsável</Label>
              <Input id="contactPhone" name="contactPhone" defaultValue={settings?.contactPhone ?? ""} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="document">Documento (CNPJ ou CPF)</Label>
              <Input id="document" name="document" defaultValue={settings?.document ?? ""} placeholder="Apenas números ou com formatação" />
            </div>
            <div>
              <Label htmlFor="address">Endereço Físico completo</Label>
              <Input id="address" name="address" defaultValue={settings?.address ?? ""} placeholder="Rua, Número, Bairro, Cidade, CEP" />
            </div>
          </div>

          <hr className="my-6 border-slate-200" />
          <h2 className="text-xl font-bold text-slate-900 mb-4">Gamificação e Banners</h2>
          
          <div className="grid gap-4 sm:grid-cols-2 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div className="col-span-2">
              <Label htmlFor="freeShippingMinAmount" className="text-blue-700 font-bold">Valor Mínimo para Frete Grátis (R$)</Label>
              <Input id="freeShippingMinAmount" name="freeShippingMinAmount" type="number" step="0.01" defaultValue={settings?.freeShippingMinAmount ? Number(settings.freeShippingMinAmount) : ""} placeholder="Ex: 300.00" />
              <p className="mt-1 text-xs text-slate-500">Deixe em branco para não oferecer frete grátis por valor.</p>
            </div>
          </div>

          <BannerSettingsFields
            settings={{
              heroBannerMode: settings?.heroBannerMode ?? "DEFAULT",
              heroBannerUrls: Array.isArray(settings?.heroBannerUrls) ? settings.heroBannerUrls : [],
              heroBannerLink: settings?.heroBannerLink ?? null,
              banner1Mode: settings?.banner1Mode ?? "DYNAMIC",
              banner1Tag: settings?.banner1Tag ?? null,
              banner1Color: settings?.banner1Color ?? null,
              banner1Title: settings?.banner1Title ?? null,
              banner1Subtitle: settings?.banner1Subtitle ?? null,
              banner1ImageUrl: tenant.banner1ImageUrl,
              banner2Mode: settings?.banner2Mode ?? "DYNAMIC",
              banner2Tag: settings?.banner2Tag ?? null,
              banner2Color: settings?.banner2Color ?? null,
              banner2Title: settings?.banner2Title ?? null,
              banner2Subtitle: settings?.banner2Subtitle ?? null,
              banner2ImageUrl: tenant.banner2ImageUrl,
            }}
          />
          <SubmitButton />
        </form>
      </Card>
    </div>
  );
}
