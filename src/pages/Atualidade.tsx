import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Camera, ImagePlus, Newspaper, Crown, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

type NewsPost = {
  id: string;
  author_id: string;
  author_name: string;
  author_avatar_url: string | null;
  image_url: string;
  content: string;
  created_at: string;
};

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];

const Atualidade = () => {
  const { session } = useAuth();
  const fileInput = useRef<HTMLInputElement>(null);
  const [posts, setPosts] = useState<NewsPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [isVip, setIsVip] = useState(false);
  const [checkingVip, setCheckingVip] = useState(false);
  const [content, setContent] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [publishing, setPublishing] = useState(false);

  const previewUrl = useMemo(() => photo ? URL.createObjectURL(photo) : "", [photo]);

  useEffect(() => {
    return () => { if (previewUrl) URL.revokeObjectURL(previewUrl); };
  }, [previewUrl]);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    const { data, error } = await (supabase as any)
      .from("vip_news")
      .select("id,author_id,author_name,author_avatar_url,image_url,content,created_at")
      .order("created_at", { ascending: false });
    if (error) {
      toast.error("Não foi possível carregar as notícias.");
    } else {
      setPosts((data || []) as NewsPost[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void loadPosts(); }, [loadPosts]);

  useEffect(() => {
    let active = true;
    const checkMembership = async () => {
      if (!session) { setIsVip(false); return; }
      setCheckingVip(true);
      const { data, error } = await (supabase as any)
        .from("vip_memberships")
        .select("expires_at")
        .eq("user_id", session.user.id)
        .maybeSingle();
      if (active) {
        if (!error) {
          setIsVip(!!data && (!data.expires_at || new Date(data.expires_at) > new Date()));
        } else {
          // Compatibilidade com instalações antigas sem a coluna expires_at.
          const fallback = await (supabase as any)
            .from("vip_memberships")
            .select("user_id")
            .eq("user_id", session.user.id)
            .maybeSingle();
          if (active) setIsVip(!!fallback.data);
        }
        setCheckingVip(false);
      }
    };
    void checkMembership();
    return () => { active = false; };
  }, [session?.user.id]);

  const choosePhoto = (file?: File) => {
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      toast.error("Escolhe uma imagem JPG, PNG, WEBP, GIF ou AVIF.");
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      toast.error("A imagem deve ter no máximo 5 MB.");
      return;
    }
    setPhoto(file);
  };

  const publish = async () => {
    if (!session) { toast.error("Inicia sessão para publicar."); return; }
    if (!isVip) { toast.error("A publicação é exclusiva para membros VIP."); return; }
    const cleanContent = content.trim();
    if (!cleanContent) { toast.error("Escreve o texto da notícia."); return; }
    if (!photo) { toast.error("Adiciona uma fotografia à publicação."); return; }

    setPublishing(true);
    const extension = photo.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const path = `${session.user.id}/news-${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage.from("avatars").upload(path, photo, {
      contentType: photo.type,
      upsert: false,
    });
    if (uploadError) {
      setPublishing(false);
      toast.error("Não foi possível carregar a fotografia.");
      return;
    }

    const { data: publicData } = supabase.storage.from("avatars").getPublicUrl(path);
    const { error } = await (supabase as any).from("vip_news").insert({
      image_url: publicData.publicUrl,
      content: cleanContent,
    });
    setPublishing(false);
    if (error) {
      toast.error(error.message || "Não foi possível publicar a notícia.");
      return;
    }

    setContent("");
    setPhoto(null);
    if (fileInput.current) fileInput.current.value = "";
    toast.success("Notícia publicada!");
    await loadPosts();
  };

  const formatDate = (value: string) =>
    new Date(value).toLocaleString("pt-MZ", { dateStyle: "medium", timeStyle: "short" });

  return (
    <main className="mx-auto min-h-full w-full max-w-2xl px-4 pb-8 pt-5">
      <header className="mb-5 flex items-center gap-3">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <Newspaper size={23} />
        </div>
        <div>
          <h1 className="font-display text-xl font-bold">Atualidade</h1>
          <p className="text-sm text-muted-foreground">Notícias e novidades da comunidade MARCHA vb</p>
        </div>
      </header>

      {session && isVip && (
        <section className="mb-6 rounded-2xl border border-primary/30 bg-card p-4">
          <div className="mb-3 flex items-center gap-2 font-semibold">
            <Crown size={18} className="text-amber-500" />
            Publicar notícia <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-xs text-amber-600">VIP</span>
          </div>
          <textarea
            value={content}
            onChange={event => setContent(event.target.value.slice(0, 3000))}
            placeholder="Escreve a tua notícia..."
            rows={4}
            maxLength={3000}
            className="w-full resize-y rounded-xl border border-border bg-background p-3 text-sm outline-none focus:ring-2 focus:ring-primary"
          />
          <div className="mt-1 text-right text-xs text-muted-foreground">{content.length}/3000</div>
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            className="hidden"
            onChange={event => { choosePhoto(event.target.files?.[0]); }}
          />
          {previewUrl ? (
            <div className="relative mt-3 overflow-hidden rounded-xl">
              <img src={previewUrl} alt="Pré-visualização da notícia" className="max-h-72 w-full object-cover" />
              <button type="button" onClick={() => { setPhoto(null); if (fileInput.current) fileInput.current.value = ""; }} className="absolute right-2 top-2 rounded-full bg-background/90 px-3 py-1 text-xs font-semibold">Remover</button>
            </div>
          ) : (
            <button type="button" onClick={() => fileInput.current?.click()} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground hover:border-primary hover:text-primary">
              <ImagePlus size={19} /> Adicionar fotografia
            </button>
          )}
          {photo && <p className="mt-2 truncate text-xs text-muted-foreground">{photo.name}</p>}
          <Button className="mt-4 w-full" onClick={publish} disabled={publishing || !content.trim() || !photo}>
            {publishing ? <><Loader2 size={16} className="mr-2 animate-spin" /> A publicar...</> : "Publicar notícia"}
          </Button>
        </section>
      )}

      {!session && (
        <p className="mb-5 rounded-xl border border-border bg-card p-3 text-sm text-muted-foreground">Entra na tua conta para acompanhar as notícias. As publicações são feitas por membros VIP.</p>
      )}
      {session && !isVip && !checkingVip && (
        <p className="mb-5 rounded-xl border border-border bg-card p-3 text-sm text-muted-foreground">As notícias podem ser vistas por todos. A publicação é exclusiva para membros VIP.</p>
      )}

      <section aria-label="Notícias publicadas" className="space-y-4">
        {loading ? (
          <div className="py-12 text-center text-sm text-muted-foreground">A carregar notícias...</div>
        ) : posts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border py-12 text-center">
            <Camera size={30} className="mx-auto mb-2 text-muted-foreground" />
            <p className="font-medium">Ainda não há notícias</p>
            <p className="mt-1 text-sm text-muted-foreground">As novidades publicadas pelos membros VIP aparecerão aqui.</p>
          </div>
        ) : posts.map(post => (
          <article key={post.id} className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="flex items-center gap-3 p-3">
              {post.author_avatar_url ? (
                <img src={post.author_avatar_url} alt="" className="size-10 rounded-full object-cover" />
              ) : (
                <div className="grid size-10 place-items-center rounded-full bg-secondary text-sm font-bold">{post.author_name.slice(0, 1).toUpperCase()}</div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{post.author_name}</p>
                <p className="text-xs text-muted-foreground">{formatDate(post.created_at)}</p>
              </div>
              <span className="rounded-full bg-amber-500/10 px-2 py-1 text-[10px] font-semibold text-amber-600">VIP</span>
            </div>
            <img src={post.image_url} alt="Fotografia da notícia" loading="lazy" className="max-h-[28rem] w-full bg-muted object-cover" />
            <p className="whitespace-pre-wrap break-words px-4 py-4 text-sm leading-relaxed">{post.content}</p>
          </article>
        ))}
      </section>
    </main>
  );
};

export default Atualidade;
