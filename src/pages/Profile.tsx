import { Link, useNavigate } from "react-router-dom";
import { Newspaper, Heart, Settings, UserRound, Camera, Send, ArrowLeftRight, Crown, TrendingUp, Music, MessageSquareText, MessageCircle, ChevronDown, ChevronUp, Pencil } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { nextProfileNameChange } from "@/lib/profile-name";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useWallet, formatVb } from "@/hooks/useWallet";
import { toast } from "sonner";
import VipBadge from "@/components/VipBadge";
import PublishNewsDialog from "@/components/news/PublishNewsDialog";
import { InstallAppTile, NotificationsTile } from "@/components/ProfileAppActions";
import { ReferralRewardsTile } from "@/components/ReferralRewards";


const Profile = () => {
  const { session } = useAuth();
  const navigate = useNavigate();
  const { balance, tickets, refresh } = useWallet();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [userCode, setUserCode] = useState<string | null>(null);
  const [profileAvatar, setProfileAvatar] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const [savedName, setSavedName] = useState("");
  const [nameChangedAt, setNameChangedAt] = useState<string | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const nameLock = nextProfileNameChange(nameChangedAt);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [isVip, setIsVip] = useState(false);
  const [vipExpires, setVipExpires] = useState<string | null>(null);

  const [showVipDetails, setShowVipDetails] = useState(false);
  const [vipLoading, setVipLoading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const avatarUrl = profileAvatar || session?.user.user_metadata?.avatar_url || session?.user.user_metadata?.picture;

  useEffect(() => {
    if (!session) return;
    (supabase as any).from("profiles").select("display_name,avatar_url,user_code,name_changed_at").eq("user_id", session.user.id).maybeSingle()
      .then(({ data }: any) => {
        const displayName = data?.display_name || session.user.user_metadata?.full_name || "";
        setName(displayName); setSavedName(displayName);
        setNameChangedAt(data?.name_changed_at ?? null);
        if (data?.user_code) setUserCode(data.user_code);
        if (data?.avatar_url) setProfileAvatar(data.avatar_url);
      });
    (supabase as any).from("vip_memberships").select("expires_at").eq("user_id", session.user.id).maybeSingle()
      .then(({ data }: any) => {
        setVipExpires(data?.expires_at || null);
        setIsVip(!!data?.expires_at && new Date(data.expires_at) > new Date());
      });

  }, [session?.user.id]);

  const saveName = async () => {
    if (!session) return;
    const cleanName = name.trim().slice(0, 60);
    if (cleanName.length < 2) { toast.error("Introduza um nome com pelo menos 2 caracteres."); return; }
    setSavingName(true);
    const { data: existing, error: readError } = await (supabase as any).from("profiles").select("id").eq("user_id", session.user.id).maybeSingle();
    if (readError) { setSavingName(false); toast.error("Não foi possível consultar o perfil."); return; }
    const profileValues = { display_name: cleanName, email: session.user.email, updated_at: new Date().toISOString() };
    const result = existing
      ? await (supabase as any).from("profiles").update(profileValues).eq("user_id", session.user.id)
      : await (supabase as any).from("profiles").insert({ user_id: session.user.id, ...profileValues });
    setSavingName(false);
    if (result.error) { toast.error(result.error.message); return; }
    const { data: updated } = await supabase.from("profiles").select("display_name,name_changed_at").eq("user_id", session.user.id).maybeSingle();
    setSavedName(updated?.display_name ?? cleanName);
    setNameChangedAt(updated?.name_changed_at ?? null);
    setEditingName(false);
    await supabase.auth.updateUser({ data: { full_name: cleanName, name: cleanName } });
    toast.success("Nome atualizado!");
  };

  const uploadAvatar = async (file?: File) => {
    if (!file || !session) return;
    if (!file.type.startsWith("image/")) { toast.error("Escolha um ficheiro de imagem."); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error("A imagem deve ter no máximo 5 MB."); return; }
    setUploadingAvatar(true);
    const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const path = `${session.user.id}/avatar-${Date.now()}.${extension}`;
    const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file, { upsert: true, contentType: file.type });
    if (uploadError) {
      setUploadingAvatar(false);
      toast.error("Não foi possível carregar a foto. Confirme se o armazenamento de avatares está configurado.");
      return;
    }
    const { data } = supabase.storage.from("avatars").getPublicUrl(path);
    const { data: existing, error: readError } = await (supabase as any).from("profiles").select("id").eq("user_id", session.user.id).maybeSingle();
    if (readError) { setUploadingAvatar(false); toast.error("Não foi possível consultar o perfil."); return; }
    const profileValues = { avatar_url: data.publicUrl, email: session.user.email, updated_at: new Date().toISOString() };
    const result = existing
      ? await (supabase as any).from("profiles").update(profileValues).eq("user_id", session.user.id)
      : await (supabase as any).from("profiles").insert({ user_id: session.user.id, ...profileValues });
    if (result.error) {
      setUploadingAvatar(false);
      toast.error("Foto carregada, mas não foi possível guardar no perfil.");
      return;
    }
    await supabase.auth.updateUser({ data: { avatar_url: data.publicUrl, picture: data.publicUrl } });
    setProfileAvatar(data.publicUrl);
    setUploadingAvatar(false);
    toast.success("Foto de perfil atualizada!");
  };


  const activateVip = async () => {
    if (!session || isVip || vipLoading) return;
    if (balance < 10) { toast.error("Precisas de pelo menos 10 vb$ no saldo para ativar o VIP. O saldo não é descontado."); return; }
    setVipLoading(true);
    const { error } = await (supabase as any).rpc("activate_vip");
    setVipLoading(false);
    if (error) { toast.error(error.message || "Não foi possível ativar a Zona VIP."); return; }
    setIsVip(true);
    setVipExpires(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString());
    await refresh();
    toast.success("Zona VIP ativa por 30 dias! O seu saldo não foi descontado.");
  };


  const redeem = async () => {
    if (!code.trim()) return;
    const { error } = await (supabase as any).rpc("redeem_code", { _code: code.trim().slice(0, 40) });
    if (error) { toast.error(error.message); return; }
    toast.success("Saldo recarregado!"); setCode(""); refresh();
  };

  return (
    <main className="mx-auto max-w-xl px-4 pt-0 pb-28 min-h-screen">
      <div className="mt-6 flex items-center gap-4 border-b border-border pb-5">
        {session ? (
          <>
            <Button type="button" variant="ghost" onClick={() => fileInput.current?.click()} disabled={uploadingAvatar} aria-label="Alterar foto de perfil" className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-secondary p-0 text-primary ring-2 ring-border hover:ring-primary disabled:opacity-60">
              {avatarUrl ? <img src={avatarUrl} alt="Foto de perfil" className="size-full object-cover" /> : <UserRound size={38} />}
              <span className="absolute bottom-0 inset-x-0 flex items-center justify-center bg-background/85 py-1 text-foreground"><Camera size={12} /></span>
            </Button>
            <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={e => { void uploadAvatar(e.target.files?.[0]); e.currentTarget.value = ""; }} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2"><h1 className="break-words font-display text-lg font-semibold">{savedName || "Utilizador"}</h1>{isVip && <VipBadge />}</div>
              <p className="mt-1 text-xs text-muted-foreground">ID do utilizador</p>
              <p className="break-all font-mono text-sm font-semibold">{userCode || "A gerar ID..."}</p>
            </div>
            <Button variant="ghost" size="icon" aria-label="Editar nome" title="Editar nome" className="shrink-0" onClick={() => { setName(savedName); setEditingName(true); }}><Pencil size={18} /></Button>
            <Dialog open={editingName} onOpenChange={setEditingName}><DialogContent className="w-[calc(100%-2rem)]"><DialogTitle>Editar nome</DialogTitle><DialogDescription>{nameLock ? `Pode alterar novamente em ${nameLock.toLocaleString("pt-PT")}.` : "Pode alterar o nome uma vez a cada 15 dias."}</DialogDescription><label htmlFor="profile-name" className="text-sm font-medium">Nome</label><input id="profile-name" value={name} disabled={Boolean(nameLock)} onChange={e => setName(e.target.value)} maxLength={60} className="rounded-lg border border-border bg-background p-3 text-sm" /><Button onClick={saveName} disabled={savingName || Boolean(nameLock) || name.trim() === savedName}>{savingName ? "A guardar..." : "Guardar"}</Button></DialogContent></Dialog>
          </>
        ) : (
          <div className="grid size-24 place-items-center rounded-full bg-secondary text-primary"><UserRound size={38} /></div>
        )}
      </div>
      {!session ? (
        <Button asChild className="mt-6 w-full"><Link to="/auth">Entrar</Link></Button>
      ) : (
        <div className="mt-6 space-y-1">
          <div className="rounded-2xl border-2 border-roulette p-4 mb-4">
            <p className="text-xs text-muted-foreground">Saldo vb moeda</p>
            <p className="font-display text-3xl font-bold">{formatVb(balance)}</p>
            <p className="text-xs text-muted-foreground">{tickets} bilhete(s) da roleta</p>
            <div className="mt-3 flex gap-2">
              <input value={code} onChange={e => setCode(e.target.value.toUpperCase())} maxLength={40} placeholder="Código de recarga" className="flex-1 min-w-0 rounded-lg border border-border bg-background p-2 text-sm" />
              <Button onClick={redeem}>Recarregar</Button>
            </div>
          </div>
          <div className={`grid gap-2 ${isVip ? "grid-cols-4" : "grid-cols-3"}`}>
            <Link to="/send-vb" className="flex min-w-0 flex-col items-center justify-start gap-2 rounded-xl px-1 py-4 text-center text-xs font-medium hover:bg-muted hover:text-primary sm:text-sm">
              <Send size={28} strokeWidth={1.8} />
              <span className="leading-tight">Enviar vb$</span>
            </Link>
            <Link to="/p2p" className="flex min-w-0 flex-col items-center justify-start gap-2 rounded-xl px-1 py-4 text-center text-xs font-medium hover:bg-muted hover:text-primary sm:text-sm">
              <ArrowLeftRight size={28} strokeWidth={1.8} />
              <span className="leading-tight">P2P — Comprar vb$</span>
            </Link>
            <NotificationsTile userId={session.user.id} />
            {isVip && (
              <button type="button" onClick={() => setPublishOpen(true)} className="flex min-w-0 flex-col items-center justify-start gap-2 rounded-xl px-1 py-4 text-center text-xs font-medium hover:bg-muted hover:text-primary sm:text-sm">
                <Newspaper size={28} strokeWidth={1.8} className="text-amber-500" />
                <span className="leading-tight">Publicar notícia</span>
              </button>
            )}
            {isVip && <PublishNewsDialog open={publishOpen} onOpenChange={setPublishOpen} userId={session.user.id} />}
          </div>
          <Button variant="ghost" className="w-full justify-between border-y border-border py-6" aria-expanded={showMore} aria-controls="profile-more-options" onClick={() => { setShowMore(v => !v); setShowVipDetails(false); }}><span>{showMore ? "Recolher opções" : "Ver mais opções"}</span>{showMore ? <ChevronUp size={18} /> : <ChevronDown size={18} />}</Button>
          {showMore && <div id="profile-more-options" className="grid grid-cols-3 gap-2">
            <InstallAppTile />
            <ReferralRewardsTile />
            <a href="https://whatsapp.com/channel/0029VbBl40G6BIEnrgYGsl2Z" target="_blank" rel="noopener noreferrer" className="flex min-w-0 flex-col items-center justify-start gap-2 rounded-xl px-1 py-4 text-center text-xs font-medium hover:bg-muted hover:text-primary sm:text-sm">
              <MessageCircle size={28} strokeWidth={1.8} />
              <span className="leading-tight">Comodidade</span>
            </a>
            <Link to="/wishlist" className="flex min-w-0 flex-col items-center justify-start gap-2 rounded-xl px-1 py-4 text-center text-xs font-medium hover:bg-muted hover:text-primary sm:text-sm">
              <Heart size={28} strokeWidth={1.8} />
              <span className="leading-tight">Lista de desejos</span>
            </Link>
            <Button variant="ghost" type="button" onClick={() => setShowVipDetails(v => !v)} className="h-auto flex min-w-0 flex-col items-center justify-start gap-2 whitespace-normal rounded-lg px-1 py-4 text-center text-xs font-medium hover:bg-muted hover:text-primary sm:text-sm">
              <Crown size={28} strokeWidth={1.8} className={isVip ? "text-amber-400" : ""} />
              <span className="leading-tight">{isVip ? "Zona VIP ativa" : vipLoading ? "A ativar..." : "Zona VIP"}</span>
            </Button>
            <Link to="/trend" className="flex min-w-0 flex-col items-center justify-start gap-2 rounded-xl px-1 py-4 text-center text-xs font-medium hover:bg-muted hover:text-primary sm:text-sm">
              <TrendingUp size={28} strokeWidth={1.8} />
              <span className="leading-tight">Trend</span>
            </Link>
            <Button variant="ghost" type="button" onClick={() => window.dispatchEvent(new Event("vbshop:toggle-site-music"))} className="h-auto flex min-w-0 flex-col items-center justify-start gap-2 whitespace-normal rounded-lg px-1 py-4 text-center text-xs font-medium hover:bg-muted hover:text-primary sm:text-sm" aria-label="Música">
              <Music size={28} strokeWidth={1.8} />
              <span className="leading-tight">Música</span>
            </Button>
            <Link to="/pedidos" className="flex min-w-0 flex-col items-center justify-start gap-2 rounded-xl border border-primary/30 bg-primary/5 px-1 py-4 text-center text-xs font-semibold text-primary hover:bg-primary/10 sm:text-sm">
              <MessageSquareText size={28} strokeWidth={1.8} />
              <span className="leading-tight">Pedidos</span>
            </Link>
          </div>}
          {showVipDetails && <section className="mt-3 rounded-2xl border border-amber-400/50 bg-amber-400/5 p-4">
            <div className="flex items-center gap-2 font-semibold"><Crown size={20} className="text-amber-400" /> Zona VIP {isVip && <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-xs text-amber-500">VIP</span>}</div>
            <p className="mt-2 text-sm text-muted-foreground">
              SELO VIP em todo o site✔️
              <br />Desconto VIP de 30% nos produtos marcados✔️
              <br />Vendas P2P exclusivas para membros✔️
              <br />Publicar notícias na Atualidade✔️
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              {isVip && vipExpires
                ? `VIP ativo até ${new Date(vipExpires).toLocaleDateString("pt-MZ")}.`
                : "O VIP dura 30 dias. Para ativar ou renovar precisa de pelo menos 10 vb$ no saldo — o saldo nunca é descontado."}
            </p>
            {!isVip && <Button className="mt-3 w-full" onClick={activateVip} disabled={vipLoading}>{vipLoading ? "A ativar..." : vipExpires ? "Renovar VIP — 30 dias" : "Ativar Zona VIP"}</Button>}
          </section>}

          <Link to="/settings" className="mt-3 flex items-center gap-3 border-t border-border py-4 text-sm font-medium hover:text-primary"><Settings size={20} /> Definições</Link>
        </div>
      )}
      {!session && <Link to="/settings" className="mt-6 flex items-center gap-3 text-sm text-muted-foreground hover:text-primary"><Settings size={20} /> Definições</Link>}
    </main>
  );
};

export default Profile;
