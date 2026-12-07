import { useCallback, useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Copy, Package, RefreshCw, RotateCcw, Wallet } from "lucide-react";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { formatVb } from "@/hooks/useWallet";
import { toast } from "sonner";

type Entry = { id: string; kind: string; amount: number; description: string; created_at: string };
type ProductSale = { product_name: string; quantity: number; paid_vb: number };
type Report = {
  period_id: string;
  period_start: string;
  period_end: string;
  opening_reason: "automatic" | "manual";
  spent: number;
  issued: number;
  net: number;
  products_sold: number;
  entries: Entry[];
  products: ProductSale[];
};
type Summary = Report & { balance: number; circulating: number; p2p: number; pending_codes: number; previous_period_id: string | null };
type Period = { id: string; starts_at: string; ends_at: string; opening_reason: "automatic" | "manual" };

const date = (value: string) => new Date(value).toLocaleDateString("pt-MZ");

export default function SiteWalletAdmin() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [periods, setPeriods] = useState<Period[]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [amount, setAmount] = useState("");
  const [validity, setValidity] = useState("30");
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  const load = useCallback(async (requestedPeriod?: string) => {
    setLoading(true);
    const totals = await supabase.rpc("admin_site_wallet_summary");
    const periodList = await supabase.from("site_wallet_periods").select("id,starts_at,ends_at,opening_reason").order("starts_at", { ascending: false }).limit(60);
    if (totals.error || periodList.error) {
      setError(totals.error?.message || periodList.error?.message || "Não foi possível consultar a carteira.");
      setLoading(false);
      return;
    }

    const nextSummary = totals.data as unknown as Summary;
    const nextPeriods = (periodList.data || []) as Period[];
    const requested = requestedPeriod && nextPeriods.some(period => period.id === requestedPeriod) ? requestedPeriod : nextSummary.period_id;
    let nextReport: Report = nextSummary;
    if (requested !== nextSummary.period_id) {
      const historical = await supabase.rpc("admin_site_wallet_report", { _period_id: requested });
      if (historical.error) {
        setError(historical.error.message);
        setLoading(false);
        return;
      }
      nextReport = historical.data as unknown as Report;
    }
    setError("");
    setSummary(nextSummary);
    setPeriods(nextPeriods);
    setSelectedPeriod(requested);
    setReport(nextReport);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
    const onFocus = () => { void load(); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [load]);

  const generate = async () => {
    const value = Number(amount);
    if (!summary || !Number.isFinite(value) || value <= 0 || value !== Math.round(value * 100) / 100 || value > summary.balance) {
      toast.error("Indique um valor válido dentro do saldo da carteira.");
      return;
    }
    setBusy(true);
    const { data, error: failure } = await supabase.rpc("admin_generate_site_recharge", { _amount: value, _expires_at: validity === "none" ? undefined : new Date(Date.now() + Number(validity) * 86400000).toISOString() });
    setBusy(false);
    if (failure) { toast.error(failure.message); return; }
    setCode(data);
    setAmount("");
    toast.success("Código gerado com saldo da Carteira do Site.");
    await load(summary.period_id);
  };

  const resetPeriod = async () => {
    setResetting(true);
    const { error: failure } = await supabase.rpc("admin_reset_site_wallet_period");
    setResetting(false);
    if (failure) { toast.error(failure.message); return; }
    setConfirmReset(false);
    setCode("");
    toast.success("Novo período iniciado. O histórico anterior foi preservado.");
    await load();
  };

  const viewingCurrent = !!summary && selectedPeriod === summary.period_id;

  return <section className="space-y-6 pb-10">
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 font-display text-xl font-semibold"><Wallet className="text-primary" />Carteira do Site</h2>
      <Button variant="outline" size="icon" aria-label="Atualizar carteira" disabled={loading} onClick={() => void load(selectedPeriod)}><RefreshCw className={loading ? "animate-spin" : ""} /></Button>
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {loading && !summary && <p className="text-sm text-muted-foreground">A carregar movimentos...</p>}
    {summary && report && <>
      <div className="border-b border-border pb-5">
        <p className="text-sm text-muted-foreground">Saldo disponível total</p>
        <p className="mt-1 font-display text-3xl font-bold">{formatVb(summary.balance)}</p>
        <p className="mt-1 text-xs text-muted-foreground">O saldo real não reinicia com os períodos.</p>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0 flex-1">
            <label htmlFor="wallet-period" className="mb-1 block text-xs font-medium">Período de movimentos</label>
            <Select value={selectedPeriod} onValueChange={value => void load(value)} disabled={loading}>
              <SelectTrigger id="wallet-period" aria-label="Escolher período da carteira"><SelectValue /></SelectTrigger>
              <SelectContent>{periods.map(period => <SelectItem key={period.id} value={period.id}>{period.id === summary.period_id ? "Atual · " : ""}{date(period.starts_at)} — {date(period.ends_at)}{period.opening_reason === "manual" ? " · Reinício manual" : ""}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <Button variant="outline" disabled={!viewingCurrent || loading} onClick={() => setConfirmReset(true)}><RotateCcw className="mr-2 size-4" />Reiniciar movimento</Button>
        </div>
        {!viewingCurrent && <p className="text-sm text-muted-foreground">Está a consultar um período anterior. Os valores abaixo são somente de leitura.</p>}
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-5 lg:grid-cols-4">
        {[["Pagamentos de produtos", report.spent], ["Recargas geradas", report.issued], ["Movimento líquido", report.net], ["Produtos vendidos", `${report.products_sold} un.`]].map(([label, value]) => <div key={String(label)}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 font-semibold">{typeof value === "number" ? formatVb(value) : value}</dd></div>)}
      </dl>

      <div className="border-y border-border py-5">
        <h3 className="mb-3 font-semibold">Estado atual das moedas</h3>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-5 lg:grid-cols-3">
          {[["Saldo em circulação", summary.circulating], ["Saldo no P2P", summary.p2p], ["Códigos por resgatar", summary.pending_codes]].map(([label, value]) => <div key={String(label)}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 font-semibold">{formatVb(Number(value))}</dd></div>)}
        </dl>
      </div>

      <div>
        <h3 className="flex items-center gap-2 font-semibold"><Package className="size-4 text-primary" />Quantidade de produtos vendidos</h3>
        <p className="mt-1 text-xs text-muted-foreground">Vendas registadas neste período, incluindo produtos que já foram removidos da loja.</p>
        {report.products.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Nenhum produto vendido neste período.</p> : <ul className="mt-3 divide-y divide-border">{report.products.map(product => <li key={product.product_name} className="flex items-center gap-3 py-3"><div className="min-w-0 flex-1"><p className="break-words text-sm font-medium">{product.product_name}</p><p className="text-xs text-muted-foreground">{product.quantity} {product.quantity === 1 ? "unidade vendida" : "unidades vendidas"}</p></div><p className="shrink-0 text-sm font-semibold">{formatVb(product.paid_vb)}</p></li>)}</ul>}
      </div>

      {viewingCurrent && <form className="max-w-lg space-y-3 border-y border-border py-5" onSubmit={event => { event.preventDefault(); void generate(); }}>
        <h3 className="font-semibold">Gerar recarga com saldo da carteira</h3>
        <div className="grid grid-cols-2 gap-3"><div><label htmlFor="site-recharge-amount" className="mb-1 block text-xs font-medium">Valor (vb$)</label><input id="site-recharge-amount" type="number" step="0.01" min="0.01" max={summary.balance} required value={amount} onChange={event => setAmount(event.target.value)} className="w-full rounded-md border border-input bg-background p-2.5 text-sm" /></div><div><label htmlFor="site-recharge-validity" className="mb-1 block text-xs font-medium">Validade</label><select id="site-recharge-validity" value={validity} onChange={event => setValidity(event.target.value)} className="w-full rounded-md border border-input bg-background p-2.5 text-sm"><option value="1">1 dia</option><option value="7">7 dias</option><option value="30">30 dias</option><option value="90">90 dias</option><option value="none">Sem validade</option></select></div></div>
        <Button type="submit" disabled={busy || loading || summary.balance <= 0}>{busy ? "A gerar..." : "Gerar código"}</Button>
        {code && <div className="flex items-center gap-2"><output className="min-w-0 break-all font-mono text-sm">{code}</output><Button type="button" variant="ghost" size="icon" aria-label="Copiar código" onClick={() => void navigator.clipboard.writeText(code).then(() => toast.success("Código copiado"))}><Copy /></Button></div>}
      </form>}

      <div><h3 className="mb-3 font-semibold">Movimentos do período</h3>{report.entries.length === 0 ? <p className="text-sm text-muted-foreground">Sem movimentos neste período.</p> : <ul className="divide-y divide-border">{report.entries.map(entry => <li key={entry.id} className="flex items-center gap-3 py-3">{entry.kind === "product_payment" ? <ArrowDownLeft className="shrink-0 text-primary" /> : <ArrowUpRight className="shrink-0 text-muted-foreground" />}<div className="min-w-0 flex-1"><p className="text-sm font-medium">{entry.kind === "product_payment" ? "Pagamento de produto" : "Recarga gerada"}</p><p className="break-all text-xs text-muted-foreground">{entry.description}</p><p className="text-xs text-muted-foreground">{new Date(entry.created_at).toLocaleString("pt-MZ")}</p></div><p className="shrink-0 text-sm font-semibold">{entry.kind === "product_payment" ? "+" : "−"}{formatVb(entry.amount)}</p></li>)}</ul>}</div>
    </>}

    <AlertDialog open={confirmReset} onOpenChange={open => { if (!resetting) setConfirmReset(open); }}>
      <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Reiniciar o movimento do zero?</AlertDialogTitle><AlertDialogDescription>Os contadores de pagamentos, recargas e vendas começam um novo período de 30 dias. O saldo disponível e todos os movimentos anteriores serão preservados.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={resetting}>Cancelar</AlertDialogCancel><Button disabled={resetting} onClick={() => void resetPeriod()}>{resetting ? "A reiniciar..." : "Confirmar reinício"}</Button></AlertDialogFooter></AlertDialogContent>
    </AlertDialog>
  </section>;
}
