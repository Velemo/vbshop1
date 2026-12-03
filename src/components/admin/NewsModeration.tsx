import { useCallback, useEffect, useState } from "react";
import { Trash2, Heart, MessageCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import NewsMedia from "@/components/news/NewsMedia";
import NewsText from "@/components/news/NewsText";
import VipBadge from "@/components/VipBadge";

type Post = { id: string; author_id: string; author_name: string; author_avatar_url: string | null; content: string; media_url: string | null; media_type: string; likes_count: number; comments_count: number; created_at: string };

const NewsModeration = () => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("vip_news").select("*").order("created_at", { ascending: false });
    const list = (data || []) as Post[];
    setPosts(list);
    const ids = [...new Set(list.map(p => p.author_id))];
    if (ids.length) {
      const { data: profs } = await supabase.from("profiles").select("user_id,user_code").in("user_id", ids);
      setCodes(Object.fromEntries((profs || []).map((p: any) => [p.user_id, p.user_code || ""])));
    }
    setLoading(false);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const remove = async (p: Post) => {
    if (!confirm(`Apagar a publicação de ${p.author_name}? Curtidas e comentários também serão apagados.`)) return;
    const { error } = await supabase.from("vip_news").delete().eq("id", p.id);
    if (error) { toast.error("Não foi possível apagar."); return; }
    setPosts(list => list.filter(x => x.id !== p.id));
    toast.success("Publicação apagada");
  };

  return (
    <section className="mt-8 border-t border-border pt-6">
      <h2 className="font-display text-lg font-bold">Publicações dos VIPs</h2>
      <p className="mb-4 text-sm text-muted-foreground">Veja o que os membros VIP divulgaram na Atualidade e apague o que não for autorizado.</p>
      {loading ? <p className="text-sm text-muted-foreground">A carregar...</p>
        : posts.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma publicação ainda.</p>
        : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map(p => (
            <article key={p.id} className="overflow-hidden rounded-2xl border border-border bg-card">
              <div className="flex items-center gap-3 p-3">
                {p.author_avatar_url ? <img src={p.author_avatar_url} alt="" className="size-9 rounded-full object-cover" />
                  : <div className="grid size-9 place-items-center rounded-full bg-secondary text-sm font-bold">{p.author_name.slice(0, 1).toUpperCase()}</div>}
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1 truncate text-sm font-semibold">{p.author_name} <VipBadge /></p>
                  <p className="text-xs text-muted-foreground">{codes[p.author_id] || "—"} · {new Date(p.created_at).toLocaleString("pt-MZ", { dateStyle: "short", timeStyle: "short" })}</p>
                </div>
                <button onClick={() => remove(p)} aria-label="Apagar publicação" className="rounded-lg p-2 text-destructive hover:bg-destructive/10"><Trash2 size={18} /></button>
              </div>
              {p.media_url && (p.media_type === "image" || p.media_type === "video") && <NewsMedia url={p.media_url} type={p.media_type} />}
              <NewsText text={p.content} />
              <div className="flex gap-4 px-4 py-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><Heart size={14} /> {p.likes_count}</span>
                <span className="flex items-center gap-1"><MessageCircle size={14} /> {p.comments_count}</span>
              </div>
            </article>
          ))}
        </div>}
    </section>
  );
};
export default NewsModeration;
