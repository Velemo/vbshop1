import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, MessageSquareText, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { uploadWithProgress } from "@/lib/upload";
import { canConfirmDelivery } from "@/lib/product-delivery";
import type { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";

type Order = Database["public"]["Functions"]["admin_product_orders"]["Returns"][number];

export default function ProductOrdersAdmin() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("pending");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Order | null>(null);
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [media, setMedia] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [percent, setPercent] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.rpc("admin_product_orders");
    setLoading(false);
    setError(error ? "Não foi possível carregar os pedidos." : "");
    if (!error) setOrders(data || []);
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const onFocus = () => { void load(); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [load]);
  const upload = async (file?: File) => {
    if (!file) return;
    setUploading(true); setPercent(0);
    try {
      const result = await uploadWithProgress("products", file, setPercent);
      if (result.error || !result.url) toast.error(result.error || "Falha no carregamento");
      else setMedia(result.url);
    } finally { setUploading(false); }
  };
  const deliver = async () => {
    if (!selected || !canConfirmDelivery(selected.delivery_status, text, link, media)) return;
    setBusy(true);
    const { error } = await supabase.rpc("admin_confirm_product_delivery", { _id: selected.id, _text: text.trim(), _link: link.trim() || null, _media: media || null });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Entrega confirmada e enviada para Correio.");
    setConfirm(false); setSelected(null); void load();
  };
  const query = search.trim().toLocaleLowerCase();
  const visible = orders.filter(o => (filter === "all" || o.delivery_status === filter) && (!query || [o.product_name, o.display_name, o.user_code, o.email].some(v => v?.toLocaleLowerCase().includes(query))));
  return <section className="space-y-4">
    <div className="flex items-center justify-between gap-3"><h2 className="font-display text-xl font-semibold">Fila de pedidos</h2><Button variant="outline" size="icon" aria-label="Atualizar pedidos" disabled={loading} onClick={() => void load()}><RefreshCw className={loading ? "animate-spin" : ""} size={16} /></Button></div>
    <div className="flex flex-wrap gap-2"><input type="search" aria-label="Pesquisar pedidos" placeholder="Produto, nome, email ou ID" value={search} onChange={e => setSearch(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-border bg-background p-2 text-sm" /><Select value={filter} onValueChange={setFilter}><SelectTrigger className="w-44" aria-label="Estado dos pedidos"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="pending">Pendentes</SelectItem><SelectItem value="delivered">Entregues</SelectItem><SelectItem value="all">Todos</SelectItem></SelectContent></Select></div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {!loading && !error && !visible.length && <p className="text-sm text-muted-foreground">Nenhum pedido neste estado.</p>}
    {visible.map(o => <article key={o.id} className="space-y-3 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h3 className="font-semibold break-words">{o.product_name}</h3><p className="text-sm text-muted-foreground break-words">{o.display_name || "Utilizador"} · {o.user_code}</p><p className="text-xs text-muted-foreground break-all">{o.email}</p></div><span className="text-sm text-primary">{o.delivery_status === "pending" ? "Pendente" : "Entregue ✔"}</span></div>
      <p className="text-xs text-muted-foreground">{Number(o.paid_vb).toFixed(2)} vb$ · {new Date(o.created_at).toLocaleString("pt-MZ")}</p>
      {o.buyer_question && <div><p className="text-sm font-medium whitespace-pre-wrap break-words">{o.buyer_question}</p><p className="text-sm whitespace-pre-wrap break-words">{o.buyer_answer || "Sem resposta"}</p></div>}
      <div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" asChild><Link to={`/pedidos?user=${o.user_id}`}><MessageSquareText size={16} />Conversa</Link></Button>{o.delivery_status === "pending" && <Button size="sm" onClick={() => { setSelected(o); setText(""); setLink(""); setMedia(""); }}><Check size={16} />Entregar resultado</Button>}</div>
      {selected?.id === o.id && <div className="space-y-2 border-t border-border pt-3">
        <textarea aria-label="Resultado da entrega" placeholder="Texto, código ou resultado" maxLength={4000} rows={4} value={text} onChange={e => setText(e.target.value)} className="w-full rounded-lg border border-border bg-background p-2 text-sm" />
        <input type="url" aria-label="Link da entrega" placeholder="https://…" value={link} onChange={e => setLink(e.target.value)} className="w-full rounded-lg border border-border bg-background p-2 text-sm" />
        <input type="file" aria-label="Ficheiro da entrega" accept="image/*,video/*" disabled={uploading || busy} onChange={e => { void upload(e.target.files?.[0]); e.currentTarget.value = ""; }} className="w-full text-sm" />
        {uploading && <p role="status" className="text-sm text-muted-foreground">A carregar… {percent}%</p>}
        {media && <p className="text-xs text-primary">Ficheiro carregado ✔</p>}
        <div className="flex flex-wrap gap-2"><Button disabled={busy || uploading || !canConfirmDelivery(o.delivery_status, text, link, media)} onClick={() => setConfirm(true)}>Aprovar e confirmar entrega</Button><Button variant="outline" disabled={busy || uploading} onClick={() => setSelected(null)}>Cancelar</Button></div>
      </div>}
    </article>)}
    <AlertDialog open={confirm} onOpenChange={open => { if (!busy) setConfirm(open); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Confirmar entrega?</AlertDialogTitle><AlertDialogDescription>O resultado de {selected?.product_name} será enviado ao Correio do cliente e o pedido ficará entregue.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}>Voltar</AlertDialogCancel><Button disabled={busy} onClick={() => void deliver()}>{busy ? "A enviar…" : "Confirmar entrega"}</Button></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </section>;
}