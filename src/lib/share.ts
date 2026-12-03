import { toast } from "sonner";

const SITE = "https://marchavb.com";

export const productShareUrl = (id: string) => `${SITE}/product/${id}`;
export const newsShareUrl = (id: string) => `${SITE}/atualidade?noticia=${id}`;

export const shareLink = async (url: string, title: string) => {
  try {
    if (navigator.share) { await navigator.share({ title, url }); return; }
  } catch (e: any) { if (e?.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(url); toast.success("Link copiado!"); }
  catch { window.prompt("Copia o link:", url); }
};
