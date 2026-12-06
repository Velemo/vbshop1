import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ImagePlus, Loader2, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { uploadWithProgress } from "@/lib/upload";
import NewsMedia from "./NewsMedia";

const MAX_IMAGE = 10 * 1024 * 1024;
const MAX_VIDEO = 50 * 1024 * 1024;

const PublishNewsDialog = ({ open, onOpenChange, userId }: { open: boolean; onOpenChange: (v: boolean) => void; userId: string }) => {
  const navigate = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);
  const [content, setContent] = useState("");
  const [buttonLabel, setButtonLabel] = useState("");
  const [buttonUrl, setButtonUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const busy = progress !== null;

  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const u = URL.createObjectURL(file); setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const clearFile = () => { setFile(null); if (fileInput.current) fileInput.current.value = ""; };
  const choose = (f?: File) => {
    if (!f) return;
    const video = f.type.startsWith("video/");
    if (!video && !f.type.startsWith("image/")) { toast.error("Escolhe uma imagem ou um vídeo."); return; }
    if (f.size > (video ? MAX_VIDEO : MAX_IMAGE)) { toast.error(video ? "O vídeo deve ter no máximo 50 MB." : "A imagem deve ter no máximo 10 MB."); return; }
    setFile(f);
  };

  const publish = async () => {
    const text = content.trim();
    const label = buttonLabel.trim();
    const url = buttonUrl.trim();
    if (!text && !file) { toast.error("Escreve um texto ou adiciona uma foto/vídeo."); return; }
    if (!!label !== !!url) { toast.error("Preenche o nome e o link do botão, ou deixa ambos vazios."); return; }
    if (url && !/^https?:\/\//i.test(url)) { toast.error("O link do botão deve começar por http:// ou https://."); return; }
    let media_url: string | null = null, media_type = "none";
    setProgress(0);
    if (file) {
      const r = await uploadWithProgress("avatars", file, setProgress, `${userId}/news`);
      if (r.error || !r.url) { setProgress(null); toast.error(r.error || "Falha no envio."); return; }
      media_url = r.url; media_type = file.type.startsWith("video/") ? "video" : "image";
    }
    const { error } = await supabase.from("vip_news").insert({
      content: text,
      media_url,
      media_type,
      button_label: label || null,
      button_url: url || null,
    } as any);
    setProgress(null);
    if (error) { toast.error(error.message || "Não foi possível publicar."); return; }
    setContent(""); setButtonLabel(""); setButtonUrl(""); clearFile(); onOpenChange(false);
    toast.success("Notícia publicada!");
    navigate("/atualidade");
  };

  return (
    <Dialog open={open} onOpenChange={v => !busy && onOpenChange(v)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogTitle>Publicar notícia</DialogTitle>
        <DialogDescription>Escreve o texto e, se quiseres, junta uma foto, um vídeo curto ou um botão.</DialogDescription>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="space-y-1 text-xs font-medium">Nome do botão (opcional)
            <input value={buttonLabel} onChange={e => setButtonLabel(e.target.value.slice(0, 60))} maxLength={60} placeholder="Ex.: Saber mais" className="w-full rounded-xl border border-border bg-background p-2.5 text-sm font-normal outline-none focus:ring-2 focus:ring-primary" />
          </label>
          <label className="space-y-1 text-xs font-medium">Link do botão (opcional)
            <input type="url" value={buttonUrl} onChange={e => setButtonUrl(e.target.value.slice(0, 2048))} maxLength={2048} placeholder="https://..." className="w-full rounded-xl border border-border bg-background p-2.5 text-sm font-normal outline-none focus:ring-2 focus:ring-primary" />
          </label>
        </div>
        <textarea value={content} onChange={e => setContent(e.target.value.slice(0, 5000))} placeholder="Escreve a tua notícia..." rows={4} maxLength={5000}
          className="w-full resize-y rounded-xl border border-border bg-background p-3 text-sm outline-none focus:ring-2 focus:ring-primary" />
        <div className="-mt-2 text-right text-xs text-muted-foreground">{content.length}/5000</div>
        <input ref={fileInput} type="file" accept="image/*,video/*" className="hidden" onChange={e => choose(e.target.files?.[0])} />
        {preview && file ? (
          <div className="relative overflow-hidden rounded-xl">
            <NewsMedia url={preview} type={file.type.startsWith("video/") ? "video" : "image"} />
            <button type="button" onClick={clearFile} disabled={busy} aria-label="Remover mídia" className="absolute right-2 top-2 rounded-full bg-background/90 p-1.5"><X size={16} /></button>
          </div>
        ) : (
          <button type="button" onClick={() => fileInput.current?.click()} className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground hover:border-primary hover:text-primary">
            <ImagePlus size={19} /> Adicionar foto ou vídeo curto
          </button>
        )}
        {busy && (
          <div>
            <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} /></div>
            <p className="mt-1 text-xs text-muted-foreground">A carregar... {progress}%</p>
          </div>
        )}
        <Button className="w-full" onClick={publish} disabled={busy || (!content.trim() && !file)}>
          {busy ? <><Loader2 size={16} className="mr-2 animate-spin" /> A publicar...</> : "Publicar"}
        </Button>
      </DialogContent>
    </Dialog>
  );
};
export default PublishNewsDialog;
