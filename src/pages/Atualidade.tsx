import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { shareLink, newsShareUrl } from "@/lib/share";
import { Camera, ExternalLink, Heart, MessageCircle, Search, Send, Share2, Trash2, X } from "lucide-react";
import { filterNews } from "@/lib/news-search";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import VipBadge from "@/components/VipBadge";
import NewsMedia from "@/components/news/NewsMedia";
import NewsText from "@/components/news/NewsText";

type NewsPost = {
  id: string; author_id: string; author_name: string; author_avatar_url: string | null;
  content: string; media_url: string | null; media_type: string;
  button_label: string | null; button_url: string | null;
  likes_count: number; comments_count: number; created_at: string;
};
type Comment = { id: string; user_id: string; user_name: string; user_avatar_url: string | null; body: string; created_at: string };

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
  const [posts, setPosts] = useState<NewsPost[]>([]);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [openComments, setOpenComments] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [params] = useSearchParams();
  const target = params.get("noticia");
  const shown = filterNews(posts, search);
  useEffect(() => {
    if (!target || loading) return;
    const el = document.getElementById(`noticia-${target}`);
    if (el) { el.scrollIntoView({ behavior: "smooth", block: "start" }); el.classList.add("ring-2", "ring-primary"); }
    else if (posts.length) toast.error("Esta notícia já não está disponível.");
  }, [target, loading, posts.length]);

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

  return (
    <main className="mx-auto min-h-full w-full max-w-2xl px-4 pb-8 pt-5">
      <div className="relative mb-4">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Pesquisar notícia ou nome do autor" aria-label="Pesquisar notícias" className="w-full rounded-full border border-border bg-card py-2.5 pl-9 pr-4 text-sm" />
      </div>
      <section aria-label="Notícias publicadas" className="space-y-4">
        {!loading && posts.length > 0 && search.trim() && shown.length === 0 ? <div className="py-12 text-center text-sm text-muted-foreground">Nenhuma notícia encontrada para "{search.trim()}".</div> : null}
        {loading ? <div className="py-12 text-center text-sm text-muted-foreground">A carregar notícias...</div>
          : posts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border py-12 text-center">
              <Camera size={30} className="mx-auto mb-2 text-muted-foreground" />
              <p className="font-medium">Ainda não há notícias</p>
              <p className="mt-1 text-sm text-muted-foreground">As novidades publicadas pelos membros VIP aparecerão aqui.</p>
            </div>
          ) : shown.map(p => (
            <article key={p.id} id={`noticia-${p.id}`} className="overflow-hidden rounded-2xl border border-border bg-card">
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
              {p.button_label && p.button_url && (
                <div className="px-4 pt-3">
                  <Button asChild size="sm" variant="outline">
                    <a href={p.button_url} target="_blank" rel="noopener noreferrer">{p.button_label}<ExternalLink size={14} className="ml-2" /></a>
                  </Button>
                </div>
              )}
              <NewsText text={p.content} />
              <div className="flex items-center gap-5 px-4 py-3">
                <button onClick={() => toggleLike(p)} aria-label="Curtir" aria-pressed={liked.has(p.id)} className="flex items-center gap-1.5 text-sm font-medium">
                  <Heart size={22} className={`transition-transform active:scale-125 ${liked.has(p.id) ? "fill-red-500 text-red-500" : "text-muted-foreground"}`} />
                  {p.likes_count}
                </button>
                <button onClick={() => toggleComments(p.id)} aria-label="Comentários" className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                  <MessageCircle size={22} /> {p.comments_count}
                </button>
                <button onClick={() => shareLink(newsShareUrl(p.id), `Notícia de ${p.author_name}`)} aria-label="Compartilhar notícia" className="ml-auto flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                  <Share2 size={20} /> Compartilhar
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
