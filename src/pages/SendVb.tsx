import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, RefreshCw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useWallet, formatVb } from "@/hooks/useWallet";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { readRecipient } from "@/lib/recipient";

type Transfer = { transfer_id: string; direction: "sent" | "received"; counterparty_name: string | null; counterparty_code: string | null; amount: number; transfer_at: string };

export default function SendVb() {
  const { session } = useAuth();
  const { balance, refresh } = useWallet();
  const navigate = useNavigate();
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [sending, setSending] = useState(false);
  const [recipientInfo, setRecipientInfo] = useState<{ user_id: string; display_name: string; user_code: string } | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [history, setHistory] = useState<Transfer[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");

  const loadHistory = useCallback(async () => {
    if (!session) { setHistory([]); return; }
    setHistoryLoading(true);
    const { data, error } = await supabase.rpc("vb_transfer_history");
    setHistoryLoading(false);
    if (error) { setHistoryError("Não foi possível carregar o histórico de vb$."); return; }
    setHistoryError("");
    setHistory((data || []) as Transfer[]);
  }, [session]);

  useEffect(() => { void loadHistory(); }, [loadHistory]);
  useEffect(() => {
    const onFocus = () => { void loadHistory(); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadHistory]);

  const submit = async () => {
    if (!session) { navigate("/auth"); return; }
    const value = Number(amount);
    if (!recipient.trim()) { toast.error("Introduza o ID do destinatário."); return; }
    if (!Number.isFinite(value) || value <= 0 || value > balance) { toast.error("Valor inválido ou saldo insuficiente."); return; }
    const { data: rows, error } = await supabase.rpc("lookup_transfer_recipient", { _code: recipient.trim() });
    const data = readRecipient(rows);
    if (error || !data) { toast.error(error?.message || "Destinatário não encontrado ou sem nome disponível."); return; }
    if (data.user_id === session.user.id) { toast.error("Não pode enviar vb$ para si mesmo."); return; }
    setRecipientInfo(data);
    setConfirmOpen(true);
  };

  const confirmSend = async () => {
    if (!session || !recipientInfo) return;
    const value = Number(amount);
    setSending(true);
    const { error } = await supabase.rpc("send_vb_by_user_code", { p_recipient_code: recipientInfo.user_code, p_amount: value });
    setSending(false);
    if (error) { toast.error(error.message || "Não foi possível enviar vb$."); return; }
    toast.success("Transferência concluída.");
    setRecipient("");
    setAmount("");
    setRecipientInfo(null);
    setConfirmOpen(false);
    await Promise.all([refresh(), loadHistory()]);
  };

  return <main className="mx-auto min-h-screen max-w-xl px-4 pb-28 pt-6">
    <Link to="/perfil" className="inline-flex items-center gap-2 text-sm text-muted-foreground"><ArrowLeft size={18} />Voltar ao perfil</Link>
    <h1 className="mt-5 font-display text-3xl font-bold">Enviar vb$</h1>
    <p className="mt-2 text-sm text-muted-foreground">Transfira vb$ para outro utilizador.</p>
    <div className="mt-6 rounded-2xl border border-border p-4"><p className="text-sm text-muted-foreground">Saldo disponível</p><p className="text-2xl font-bold">{formatVb(balance)}</p></div>
    <div className="mt-5 space-y-4">
      <div><label htmlFor="recipient" className="mb-1 block text-sm font-medium">ID do destinatário</label><input id="recipient" value={recipient} onChange={event => setRecipient(event.target.value)} placeholder="Ex.: mv00000001" className="w-full rounded-lg border border-border bg-background p-3 text-sm" /></div>
      <div><label htmlFor="amount" className="mb-1 block text-sm font-medium">Quantidade de vb$</label><input id="amount" type="number" min="0.01" step="0.01" value={amount} onChange={event => setAmount(event.target.value)} placeholder="Ex.: 10" className="w-full rounded-lg border border-border bg-background p-3 text-sm" /></div>
      <p className="text-xs text-muted-foreground">Confirme o ID antes de enviar. As transferências concluídas podem não ser reversíveis.</p>
      <Button className="w-full" onClick={() => void submit()} disabled={sending}><Send size={17} className="mr-2" />Continuar</Button>
    </div>

    <section className="mt-9 border-t border-border pt-5" aria-labelledby="transfer-history-title">
      <div className="mb-3 flex items-center justify-between gap-3"><h2 id="transfer-history-title" className="font-display text-lg font-semibold">Histórico de vb$</h2><Button variant="ghost" size="icon" aria-label="Atualizar histórico de transferências" disabled={historyLoading} onClick={() => void loadHistory()}><RefreshCw className={historyLoading ? "animate-spin" : ""} /></Button></div>
      {historyError ? <p role="alert" className="text-sm text-destructive">{historyError}</p> : historyLoading && !history.length ? <p className="text-sm text-muted-foreground">A carregar histórico...</p> : history.length === 0 ? <p className="text-sm text-muted-foreground">Ainda não enviou nem recebeu vb$.</p> : <ul className="divide-y divide-border">{history.map(transfer => {
        const received = transfer.direction === "received";
        return <li key={`${transfer.direction}-${transfer.transfer_id}`} className="flex items-start gap-3 py-3">
          {received ? <ArrowDownLeft className="mt-1 shrink-0 text-primary" /> : <ArrowUpRight className="mt-1 shrink-0 text-muted-foreground" />}
          <div className="min-w-0 flex-1"><p className="text-sm font-medium">{received ? "Recebido de" : "Enviado para"} {transfer.counterparty_name || "Utilizador"}</p><p className="break-all font-mono text-xs text-muted-foreground">{transfer.counterparty_code || "ID indisponível"}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(transfer.transfer_at).toLocaleString("pt-MZ")}</p></div>
          <p className={`shrink-0 text-sm font-semibold ${received ? "text-primary" : ""}`}>{received ? "+" : "−"}{formatVb(transfer.amount)}</p>
        </li>;
      })}</ul>}
    </section>

    {confirmOpen && recipientInfo && <div className="fixed inset-0 z-50 grid place-items-center bg-background/80 p-4 backdrop-blur-sm"><div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-xl"><h2 className="text-lg font-bold">Confirmar transferência</h2><p className="mt-3 text-sm text-muted-foreground">Destinatário</p><p className="font-semibold">{recipientInfo.display_name || "Utilizador"}</p><p className="text-sm text-muted-foreground">{recipientInfo.user_code}</p><p className="mt-4 text-sm text-muted-foreground">Valor a enviar</p><p className="text-2xl font-bold">{formatVb(Number(amount))}</p><p className="mt-2 text-xs text-muted-foreground">Sem taxa de envio.</p><div className="mt-5 flex gap-2"><Button variant="outline" className="flex-1" onClick={() => setConfirmOpen(false)} disabled={sending}>Voltar</Button><Button className="flex-1" onClick={() => void confirmSend()} disabled={sending}>{sending ? "A enviar..." : "Confirmar"}</Button></div></div></div>}
  </main>;
}
