import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Camera, ImagePlus, Newspaper, Crown, Loader2, Heart, MessageCircle, Send, Trash2, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useIsVip } from "@/hooks/useIsVip";
import { uploadWithProgress } from "@/lib/upload";
import VipBadge from "@/components/VipBadge";
import NewsMedia from "@/components/news/NewsMedia";
import NewsText from "@/components/news/NewsText";

type NewsPost = {
  id: string; author_id: string; author_name: string; author_avatar_url: string | null;
  content: string; media_url: string | null; media_type: string;
  likes_count: number; comments_count: number; created_at: string;
};
type Comment = { id: string; user_id: string; user_name: string; user_avatar_url: string | null; body: string; created_at: string };

const MAX_IMAGE = 10 * 1024 * 1024;
const MAX_VIDEO = 50 * 1024 * 1024;
const fmt = (v: string) => new Date(v).toLocaleString("pt-MZ", { dateStyle: "medium", timeStyle: "short" });

const Avatar = ({ url, name, size = "size-10" }: { url: string | null; name: string; size?: string }) => url
  ? <img src={url} alt="" className={`${size} shrink-0 rounded-full object-cover`} />
  : <div className={`${size} grid shrink-0 place-items-center rounded-full bg-secondary text-sm font-bold`}>{(name || "?").slice(0, 1).toUpperCase()}</div>;

const Comments = ({ post, onCount }: { post: NewsPost; onCount: (d: number) => void }) => {
  const { session, isAdmin } = useAuth();
  const [items, setItems] = useState<Comment[] | null>(null);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  useEffect(() => {
    supabase.from("news_comments").select("id,user_id,user_name,user_avatar_url,body,created_at")
      .eq("news_id", post.id).order("created_at", { ascending: true })
      .then(({ data }) => setItems((data || []) as Comment[]));
  }, [post.id]);
  const send = async () => {
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    const { data, error } = await supabase.from("news_comments").insert({ news_id: post.id, body: text.slice(0, 1000) } as any).select("id,user_id,user_name,user_avatar_url,body,created_at").single();
    setSending(false);
    if (error) { toast.error("Não foi possível comentar."); return; }
    setItems(l => [...(l || []), data as Comment]); setBody(""); onCount(1);
  };
  const remove = async (c: Comment) => {
    const { error } = await supabase.from("news_comments").delete().eq("id", c.id);
    if (error) { toast.error("Não foi possível apagar."); return; }
    setItems(l => (l || []).filter(x => x.id !== c.id)); onCount(-1);
  };
  return (
    <div className="border-t border-border px-4 py-3">
      {items === null ? <p className="text-xs text-muted-foreground">A carregar comentários...</p>
        : items.length === 0 ? <p className="text-xs text-muted-foreground">Sem comentários. Seja o primeiro!</p>
        : <ul className="max-h-80 space-y-3 overflow-y-auto">
          {items.map(c => (
            <li key={c.id} className="flex gap-2">
              <Avatar url={c.user_avatar_url} name={c.user_name} size="size-8" />
              <div className="min-w-0 flex-1 rounded-xl bg-muted px-3 py-2">
                <div className="flex items-center gap-2">
                  <p className="truncate text-xs font-semibold">{c.user_name}</p>
                  <span className="text-[10px] text-muted-foreground">{fmt(c.created_at)}</span>
                  {(c.user_id === session?.user.id || isAdmin) && <button onClick={() => remove(c)} aria-label="Apagar comentário" className="ml-auto text-muted-foreground hover:text-destructive"><Trash2 size={13} /></button>}
                </div>
                <p className="whitespace-pre-wrap break-words text-sm">{c.body}</p>
              </div>
            </li>
          ))}
        </ul>}
      {session ? (
        <div className="mt-3 flex gap-2">
          <input value={body} onChange={e => setBody(e.target.value)} onKeyDown={e => e.key === "Enter" && send()} maxLength={1000}
            placeholder="Escreve um comentário..." aria-label="Comentário"
            className="min-w-0 flex-1 rounded-full border border-border bg-background px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-primary" />
          <Button size="icon" className="rounded-full" onClick={send} disabled={sending || !body.trim()} aria-label="Enviar comentário"><Send size={16} /></Button>
        </div>
      ) : <Link to="/auth" className="mt-3 block text-xs font-semibold text-primary">Entra na tua conta para comentar</Link>}
    </div>
  );
};

const Atualidade = () => {
  const { session, isAdmin } = useAuth();
  const isVip = useIsVip();
  const fileInput = useRef<HTMLInputElement>(null);
  const [posts, setPosts] = useState<NewsPost[]>([]);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [openComments, setOpenComments] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [progress, setProgress] = useState<number | null>(null);

  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const u = URL.createObjectURL(file); setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("vip_news").select("*").order("created_at", { ascending: false });
    if (error) toast.error("Não foi possível carregar as notícias.");
    else setPosts((data || []) as NewsPost[]);
    setLoading(false);
  }, []);
  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!session) { setLiked(new Set()); return; }
    supabase.from("news_likes").select("news_id").eq("user_id", session.user.id)
      .then(({ data }) => setLiked(new Set((data || []).map((r: any) => r.news_id))));
  }, [session?.user.id]);

  const choose = (f?: File) => {
    if (!f) return;
    const video = f.type.startsWith("video/");
    if (!video && !f.type.startsWith("image/")) { toast.error("Escolhe uma imagem ou um vídeo."); return; }
    if (f.size > (video ? MAX_VIDEO : MAX_IMAGE)) { toast.error(video ? "O vídeo deve ter no máximo 50 MB." : "A imagem deve ter no máximo 10 MB."); return; }
    setFile(f);
  };
  const clearFile = () => { setFile(null); if (fileInput.current) fileInput.current.value = ""; };

  const publish = async () => {
    if (!session || !isVip) { toast.error("A publicação é exclusiva para membros VIP."); return; }
    const text = content.trim();
    if (!text && !file) { toast.error("Escreve um texto ou adiciona uma foto/vídeo."); return; }
    let media_url: string | null = null;
    let media_type = "none";
    if (file) {
      setProgress(0);
      const r = await uploadWithProgress("avatars", file, setProgress, `${session.user.id}/news`);
      if (r.error || !r.url) { setProgress(null); toast.error(r.error || "Falha no envio."); return; }
      media_url = r.url; media_type = file.type.startsWith("video/") ? "video" : "image";
    }
    setProgress(p => p ?? 100);
    const { error } = await supabase.from("vip_news").insert({ content: text, media_url, media_type } as any);
    setProgress(null);
    if (error) { toast.error(error.message || "Não foi possível publicar."); return; }
    setContent(""); clearFile();
    toast.success("Notícia publicada!");
    void load();
  };

  const toggleLike = async (p: NewsPost) => {
    if (!session) { toast.error("Entra na tua conta para curtir."); return; }
    const has = liked.has(p.id);
    const next = new Set(liked); has ? next.delete(p.id) : next.add(p.id); setLiked(next);
    setPosts(l => l.map(x => x.id === p.id ? { ...x, likes_count: Math.max(0, x.likes_count + (has ? -1 : 1)) } : x));
    const { error } = has
      ? await supabase.from("news_likes").delete().eq("news_id", p.id).eq("user_id", session.user.id)
      : await supabase.from("news_likes").insert({ news_id: p.id } as any);
    if (error) { toast.error("Não foi possível registar a curtida."); void load(); }
  };

  const removePost = async (p: NewsPost) => {
    if (!confirm("Apagar esta publicação?")) return;
    const { error } = await supabase.from("vip_news").delete().eq("id", p.id);
    if (error) { toast.error("Não foi possível apagar."); return; }
    setPosts(l => l.filter(x => x.id !== p.id));
  };

  const toggleComments = (id: string) => setOpenComments(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const busy = progress !== null;

  return (
    <main className="mx-auto min-h-full w-full max-w-2xl px-4 pb-8 pt-5">
      <header className="mb-5 flex items-center gap-3">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Newspaper size={23} /></div>
        <div>
          <h1 className="font-display text-xl font-bold">Atualidade</h1>
          <p className="text-sm text-muted-foreground">Notícias e novidades da comunidade MARCHA vb</p>
        </div>
      </header>

      {session && isVip ? (
        <section className="mb-6 rounded-2xl border border-primary/30 bg-card p-4">
          <div className="mb-3 flex items-center gap-2 font-semibold"><Crown size={18} className="text-amber-500" /> Publicar notícia <VipBadge /></div>
          <textarea value={content} onChange={e => setContent(e.target.value.slice(0, 5000))} placeholder="Escreve a tua notícia..." rows={4} maxLength={5000}
            className="w-full resize-y rounded-xl border border-border bg-background p-3 text-sm outline-none focus:ring-2 focus:ring-primary" />
          <div className="mt-1 text-right text-xs text-muted-foreground">{content.length}/5000</div>
          <input ref={fileInput} type="file" accept="image/*,video/*" className="hidden" onChange={e => choose(e.target.files?.[0])} />
          {preview && file ? (
            <div className="relative mt-3 overflow-hidden rounded-xl">
              <NewsMedia url={preview} type={file.type.startsWith("video/") ? "video" : "image"} />
              <button type="button" onClick={clearFile} disabled={busy} aria-label="Remover mídia" className="absolute right-2 top-2 rounded-full bg-background/90 p-1.5"><X size={16} /></button>
            </div>
          ) : (
            <button type="button" onClick={() => fileInput.current?.click()} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground hover:border-primary hover:text-primary">
              <ImagePlus size={19} /> Adicionar foto ou vídeo curto
            </button>
          )}
          {busy && (
            <div className="mt-3">
              <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} /></div>
              <p className="mt-1 text-xs text-muted-foreground">A carregar... {progress}%</p>
            </div>
          )}
          <Button className="mt-4 w-full" onClick={publish} disabled={busy || (!content.trim() && !file)}>
            {busy ? <><Loader2 size={16} className="mr-2 animate-spin" /> A publicar...</> : "Publicar notícia"}
          </Button>
        </section>
      ) : (
        <p className="mb-5 rounded-xl border border-border bg-card p-3 text-sm text-muted-foreground">
          Todos podem ver, curtir e comentar as notícias. A publicação é exclusiva para membros VIP.
        </p>
      )}

      <section aria-label="Notícias publicadas" className="space-y-4">
        {loading ? <div className="py-12 text-center text-sm text-muted-foreground">A carregar notícias...</div>
          : posts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border py-12 text-center">
              <Camera size={30} className="mx-auto mb-2 text-muted-foreground" />
              <p className="font-medium">Ainda não há notícias</p>
              <p className="mt-1 text-sm text-muted-foreground">As novidades publicadas pelos membros VIP aparecerão aqui.</p>
            </div>
          ) : posts.map(p => (
            <article key={p.id} className="overflow-hidden rounded-2xl border border-border bg-card">
              <div className="flex items-center gap-3 p-3">
                <Avatar url={p.author_avatar_url} name={p.author_name} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1 truncate text-sm font-semibold">{p.author_name} <VipBadge /></p>
                  <p className="text-xs text-muted-foreground">{fmt(p.created_at)}</p>
                </div>
                {(p.author_id === session?.user.id || isAdmin) && (
                  <button onClick={() => removePost(p)} aria-label="Apagar publicação" className="rounded-lg p-2 text-muted-foreground hover:text-destructive"><Trash2 size={16} /></button>
                )}
              </div>
              {p.media_url && (p.media_type === "image" || p.media_type === "video") && <NewsMedia url={p.media_url} type={p.media_type} />}
              <NewsText text={p.content} />
              <div className="flex items-center gap-5 px-4 py-3">
                <button onClick={() => toggleLike(p)} aria-label="Curtir" aria-pressed={liked.has(p.id)} className="flex items-center gap-1.5 text-sm font-medium">
                  <Heart size={22} className={`transition-transform active:scale-125 ${liked.has(p.id) ? "fill-red-500 text-red-500" : "text-muted-foreground"}`} />
                  {p.likes_count}
                </button>
                <button onClick={() => toggleComments(p.id)} aria-label="Comentários" className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                  <MessageCircle size={22} /> {p.comments_count}
                </button>
              </div>
              {openComments.has(p.id) && (
                <Comments post={p} onCount={d => setPosts(l => l.map(x => x.id === p.id ? { ...x, comments_count: Math.max(0, x.comments_count + d) } : x))} />
              )}
            </article>
          ))}
      </section>
    </main>
  );
};

export default Atualidade;
