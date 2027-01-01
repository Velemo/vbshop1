import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { ArrowLeft, Share2, Heart, MessageCircle, Star, Trash2 } from "lucide-react";
import { Product, activePrice, applyVipDiscount, formatMt, whatsappLink } from "@/lib/product";
import { toast } from "sonner";
import { isVideo } from "@/lib/media";
import { shareLink, productShareUrl } from "@/lib/share";
import { useWallet, formatVb } from "@/hooks/useWallet";
import { Button } from "@/components/ui/button";
import { mediaUnavailable, optionMedia, optionName } from "@/lib/product-options";

type Review = { id: string; user_id: string; rating: number; comment: string; created_at: string };

const Stars = ({ value, onChange, size = 18 }: { value: number; onChange?: (n: number) => void; size?: number }) => (
  <div className="inline-flex gap-0.5">
    {[1, 2, 3, 4, 5].map(n => (
      <button key={n} type="button" disabled={!onChange} onClick={() => onChange?.(n)}
        className={onChange ? "hover:scale-110 transition" : "cursor-default"}>
        <Star size={size} className={n <= value ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground"} />
      </button>
    ))}
  </div>
);

const ProductDetail = () => {
  const { id } = useParams();
  const { session } = useAuth();
  const navigate = useNavigate();
  const [product, setProduct] = useState<Product | null>(null);
  const [activeImg, setActiveImg] = useState<string | null>(null);
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);
  const [discountCode, setDiscountCode] = useState("");
  const [answer, setAnswer] = useState("");
  const [askOpen, setAskOpen] = useState(false);
  const [pct, setPct] = useState(0);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [inWishlist, setInWishlist] = useState(false);
  const [myRating, setMyRating] = useState(0);
  const [myComment, setMyComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [purchasing, setPurchasing] = useState(false);
  const [isVip, setIsVip] = useState(false);
  const [optionStock, setOptionStock] = useState<Record<number, number> | undefined>();
  const { balance, refresh } = useWallet();

  const load = async () => {
    if (!id) return;
    setOptionStock(undefined);
    const { data } = await supabase.from("products").select("*").eq("id", id).maybeSingle();
    if (!data) return;
    const p = data as Product;
    setProduct(p);
    if ((p as any).options_enabled) {
      const { data: st } = await (supabase as any).rpc("product_option_stock", { _product_id: id });
      const map: Record<number, number> = {};
      (st || []).forEach((r: any) => { map[r.option_index] = Number(r.available); });
      setOptionStock(map);
    }
    setActiveImg(p.image_url || (Array.isArray(p.gallery) ? p.gallery.find((image): image is string => typeof image === "string" && !!image) : null) || null);
    setActiveMediaIndex(p.image_url ? 0 : 1);
    const { data: rv } = await supabase.from("reviews").select("*").eq("product_id", id).order("created_at", { ascending: false });
    setReviews((rv as Review[]) || []);
    if (session) {
      const { data: w } = await supabase.from("wishlists").select("id").eq("user_id", session.user.id).eq("product_id", id).maybeSingle();
      setInWishlist(!!w);
      const mine = (rv as Review[] | null)?.find(r => r.user_id === session.user.id);
      if (mine) { setMyRating(mine.rating); setMyComment(mine.comment); }
    }
  };

  useEffect(() => {
    load();
    if (!session) { setIsVip(false); return; }
    (supabase as any).rpc("is_vip", { _user_id: session.user.id })
      .then(({ data }: any) => setIsVip(!!data));
  }, [id, session?.user.id]);

  if (!product) return <div className="min-h-screen grid place-items-center"><div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full"/></div>;

  const gallery = optionMedia(product.gallery);
  const allImages = [{ url: product.image_url, option: null }, ...gallery.map((url, option) => ({ url, option }))];
  const optionsEnabled = !!(product as any).options_enabled;
  const optionPrices: number[] = Array.isArray((product as any).option_prices) ? (product as any).option_prices.map(Number) : [];
  const selectedOption = optionsEnabled && activeMediaIndex > 0 ? activeMediaIndex - 1 : null;
  const optionLeft = selectedOption != null ? optionStock?.[selectedOption] || 0 : 0;
  const base = activePrice(product);
  const price = selectedOption != null ? optionPrices[selectedOption] ?? 0 : base.price;
  const promo = selectedOption != null ? false : base.promo;
  const original = base.original;
  const needQ = !!(product as any)?.require_question && !!(product as any)?.buyer_question?.trim();
  const vbPrice = Math.round(price / 85 * 100) / 100;
  const vipVbPrice = applyVipDiscount(vbPrice, isVip, !!(product as any).vip_discount);
  const finalVb = Math.round(vipVbPrice * (100 - pct)) / 100;
  const maint = !!product.maintenance;
  const hideStock = !!product.hide_stock;
  const soldOut = optionsEnabled ? selectedOption !== null && optionLeft < 1 : product.stock < 1;
  const grayscale = mediaUnavailable(maint, optionsEnabled, selectedOption, product.stock, optionStock, product.gallery);
  const coverSelected = optionsEnabled && selectedOption === null;
  const avgRating = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : 0;

  const applyCode = async () => {
    if (!discountCode.trim()) return;
    const { data, error } = await (supabase as any).rpc("check_discount", { _product_id: product.id, _code: discountCode.trim() });
    if (error) { setPct(0); toast.error(error.message); return; }
    setPct(Number(data) || 0); toast.success(`Desconto de ${data}% aplicado`);
  };

  const buyWithVb = async () => {
    if (coverSelected || maint || soldOut) return;
    if (!session) { navigate("/auth"); return; }
    if (purchasing) return;
    if (needQ && !answer.trim()) { setAskOpen(true); return; }
    setAskOpen(false);
    setPurchasing(true);
    const { error } = await (supabase as any).rpc("buy_product_vb", { _product_id: product.id, _code: pct > 0 ? discountCode.trim() : null, _option: selectedOption, _answer: needQ ? answer.trim() : null });
    setPurchasing(false);
    if (error) { toast.error(error.message); return; }
    await refresh();
    setAnswer("");
    toast.success(needQ ? "Pagamento concluído. A sua resposta foi enviada ao ADM em Pedidos." : "Pagamento concluído. Conteúdo entregue no Correio.");
    navigate(needQ ? "/pedidos" : "/correio");
  };

  const toggleWish = async () => {
    if (!session) { toast.error("Entre para favoritar"); navigate("/auth"); return; }
    if (inWishlist) {
      await supabase.from("wishlists").delete().eq("user_id", session.user.id).eq("product_id", product.id);
      setInWishlist(false);
    } else {
      await supabase.from("wishlists").insert({ user_id: session.user.id, product_id: product.id });
      setInWishlist(true); toast.success("Adicionado aos desejos");
    }
  };

  const submitReview = async () => {
    if (!session) { navigate("/auth"); return; }
    if (myRating < 1) { toast.error("Escolha de 1 a 5 estrelas"); return; }
    setSubmitting(true);
    const { error } = await supabase.from("reviews").upsert({
      user_id: session.user.id, product_id: product.id,
      rating: myRating, comment: myComment,
    }, { onConflict: "user_id,product_id" });
    setSubmitting(false);
    if (error) { toast.error("Erro ao enviar"); return; }
    toast.success("Avaliação enviada!");
    load();
  };

  const deleteReview = async (rid: string) => {
    await supabase.from("reviews").delete().eq("id", rid);
    setMyRating(0); setMyComment("");
    load();
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 bg-background/85 backdrop-blur border-b border-border">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-3">
          <Link to="/" className="p-2 -ml-2 rounded-lg hover:bg-secondary"><ArrowLeft size={18}/></Link>
          <p className="font-display font-semibold truncate flex-1">{product.name}</p>
          <button type="button" onClick={() => shareLink(productShareUrl(product.id), product.name)} aria-label="Compartilhar produto" className="p-2 -mr-2 rounded-lg hover:bg-secondary"><Share2 size={18}/></button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-5 pb-28 space-y-6 min-w-0">
        <div className="grid md:grid-cols-2 gap-6 min-w-0">
          <div className="min-w-0 space-y-3">
            <div className="relative w-full aspect-square bg-muted rounded-lg overflow-hidden grid place-items-center">
              {activeImg ? isVideo(activeImg) ? <video key={activeImg} src={activeImg} controls playsInline preload="metadata" className={`block w-full h-full object-contain${grayscale ? " grayscale" : ""}`} /> : <img src={activeImg} alt={product.name} className={`block w-full h-full object-contain${grayscale ? " grayscale" : ""}`}/> : null}
              {maint && <span className="absolute inset-0 grid place-items-center pointer-events-none"><span className="px-4 py-1.5 rounded-md bg-background/90 text-foreground font-display font-bold uppercase tracking-wide">Manutenção</span></span>}
              <button onClick={toggleWish}
                className="absolute top-3 right-3 p-2.5 rounded-full bg-background/90 backdrop-blur shadow">
                <Heart size={18} className={inWishlist ? "fill-destructive text-destructive" : ""}/>
              </button>
            </div>
            {allImages.length > 1 && (
              <div className="flex w-full max-w-full gap-2 overflow-x-auto overscroll-x-contain pb-2" aria-label="Imagens do produto">
                {allImages.map(({ url: img, option }, i) => img && (
                  <Button key={i} variant="ghost" onClick={() => { setActiveImg(img); setActiveMediaIndex(i); }} aria-label={optionsEnabled ? option === null ? "Ver capa" : `Ver ${optionName(product.option_names, option)}` : `Ver imagem ${i + 1}`} aria-pressed={activeMediaIndex === i}
                    className="shrink-0 w-20 h-auto p-0 flex-col gap-1 justify-start whitespace-normal">
                    <span className={`relative block size-20 rounded-md overflow-hidden border-2 bg-muted ${activeMediaIndex === i ? "border-primary" : "border-transparent"}`}>
                      {isVideo(img) ? <video src={img} muted preload="metadata" className={`size-full object-contain${mediaUnavailable(maint, optionsEnabled, option, product.stock, optionStock, product.gallery) ? " grayscale" : ""}`} /> : <img src={img} alt="" loading="lazy" className={`size-full object-contain${mediaUnavailable(maint, optionsEnabled, option, product.stock, optionStock, product.gallery) ? " grayscale" : ""}`}/>} 
                      {maint && <span className="absolute inset-0 grid place-items-center bg-background/70 text-[9px] font-semibold">Manutenção</span>}
                    </span>
                    {optionsEnabled && <span className="w-full text-xs leading-tight break-words">{option === null ? "Capa" : optionName(product.option_names, option)}</span>}
                  </Button>
                ))}
              </div>
            )}
          </div>

          <div className="min-w-0 space-y-4 break-words">
            <div>
              <h1 className="text-2xl font-display font-bold">{product.name}</h1>
              {reviews.length > 0 && (
                <div className="flex items-center gap-2 mt-1 text-sm">
                  <Stars value={Math.round(avgRating)} size={14}/>
                  <span className="text-muted-foreground">{avgRating.toFixed(1)} · {reviews.length} avaliações</span>
                </div>
              )}
            </div>

              {!coverSelected && <div className="flex flex-wrap items-baseline gap-3">
              <span className="text-3xl font-display font-bold">{formatMt(price)}</span>
              {promo && <span className="text-base text-muted-foreground line-through">{formatMt(original)}</span>}
            </div>}

            <p className="text-sm text-muted-foreground">
              {optionsEnabled
                ? coverSelected
                  ? "Capa"
                  : `${optionName(product.option_names, selectedOption ?? 0)} · ${optionLeft < 1 ? "Esgotada" : hideStock ? "Disponível" : `${optionLeft} disponíveis`}`
                : product.stock < 1
                  ? "Esgotado"
                  : hideStock ? "Disponível" : `${product.stock} disponíveis`}
            </p>

            <div className="space-y-2">
              {!coverSelected && <p className="text-sm">{formatVb(finalVb)} {(pct > 0 || vipVbPrice < vbPrice) && <span className="line-through text-muted-foreground">{formatVb(vbPrice)}</span>} <span className="text-muted-foreground">· 1 vb$ = 85 Mt</span></p>}
              {!coverSelected && isVip && (product as any).vip_discount && <p className="text-xs font-medium text-amber-600">Selo VIP · 30% de desconto aplicado</p>}
              {session && <p className="text-xs text-muted-foreground">Saldo: {formatVb(balance)}</p>}
              {!coverSelected && (product as any).allow_discount && session && (
                <div className="flex gap-2">
                  <input value={discountCode} onChange={e => { setDiscountCode(e.target.value.toUpperCase()); setPct(0); }} maxLength={40} placeholder="Código de desconto"
                    className="flex-1 min-w-0 rounded-lg border border-border bg-background p-2 text-sm" />
                  <Button variant="outline" onClick={applyCode}>Aplicar</Button>
                </div>
              )}
              {pct > 0 && <p className="text-xs text-primary">Desconto de {pct}% aplicado</p>}
              <Button className="w-full" disabled={purchasing || maint || coverSelected || soldOut || vbPrice <= 0} onClick={buyWithVb}>
                {purchasing ? "A pagar..." : maint ? "Em manutenção" : coverSelected ? "Escolha uma opção" : soldOut ? "Esgotado" : `Pagar com vb$ · ${formatVb(finalVb)}`}
              </Button>
            </div>

            {product.description && (
              <p className="text-sm whitespace-pre-wrap text-foreground/90">{product.description}</p>
            )}

            <a href={whatsappLink(product.seller_whatsapp, product.name)} target="_blank" rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-[#25D366] text-white font-semibold hover:opacity-90">
              <MessageCircle size={18}/> Falar com vendedor no WhatsApp
            </a>
          </div>
        </div>

        {/* Reviews */}
        <section className="border-t border-border pt-6 space-y-4">
          <h2 className="text-lg font-display font-semibold">Avaliações</h2>

          {session ? (
            <div className="bg-card border border-border rounded-xl p-4 space-y-3">
              <p className="text-sm font-medium">Sua avaliação</p>
              <Stars value={myRating} onChange={setMyRating}/>
              <textarea value={myComment} onChange={e=>setMyComment(e.target.value)}
                rows={3} placeholder="Escreva um comentário (opcional)"
                className="w-full p-3 rounded-lg bg-background border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary"/>
              <button onClick={submitReview} disabled={submitting}
                className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-50">
                {submitting ? "..." : "Enviar avaliação"}
              </button>
            </div>
          ) : (
            <div className="bg-card border border-border rounded-xl p-4 text-center text-sm">
              <Link to="/auth" className="text-primary font-semibold">Entre na sua conta</Link> para dar estrelas e comentar.
            </div>
          )}

          {reviews.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">Seja o primeiro a avaliar.</p>
          ) : (
            <div className="space-y-3">
              {reviews.map(r => (
                <div key={r.id} className="bg-card border border-border rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Stars value={r.rating} size={14}/>
                    {session?.user.id === r.user_id && (
                      <button onClick={() => deleteReview(r.id)} className="text-muted-foreground hover:text-destructive">
                        <Trash2 size={14}/>
                      </button>
                    )}
                  </div>
                  {r.comment && <p className="text-sm text-foreground/90 whitespace-pre-wrap">{r.comment}</p>}
                  <p className="text-[10px] text-muted-foreground">{new Date(r.created_at).toLocaleDateString("pt-MZ")}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
      {askOpen && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur grid place-items-center p-4" onClick={() => setAskOpen(false)}>
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-4 space-y-3" onClick={e => e.stopPropagation()}>
            <h2 className="font-display font-semibold">Antes de pagar</h2>
            <p className="text-sm whitespace-pre-wrap">{(product as any).buyer_question}</p>
            <textarea autoFocus rows={4} maxLength={1000} value={answer} onChange={e => setAnswer(e.target.value)} placeholder="A sua resposta (obrigatória)" className="w-full rounded-lg border border-border bg-background p-2 text-sm" />
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setAskOpen(false)}>Cancelar</Button>
              <Button className="flex-1" disabled={!answer.trim() || purchasing} onClick={buyWithVb}>{purchasing ? "A pagar..." : "Responder e pagar"}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductDetail;