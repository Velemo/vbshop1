import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import { Product, activePrice, formatMt, applyVipDiscount } from "@/lib/product";
import { useIsVip } from "@/hooks/useIsVip";
import { isVideo } from "@/lib/media";
import { displayedProductPrice, productOutOfStock } from "@/lib/product-options";

type Props = {
  product: Product;
  optionStock?: Record<number, number>;
  inWishlist?: boolean;
  onToggleWishlist?: () => void;
};

const ProductCard = ({ product, optionStock, inWishlist, onToggleWishlist }: Props) => {
  const { price, promo, original } = activePrice(displayedProductPrice(product));
  const isVip = useIsVip();
  const vipOn = isVip && !!product.vip_discount;
  const vb = Math.round(price / 85 * 100) / 100;
  const vipVb = applyVipDiscount(vb, isVip, product.vip_discount);
  const maint = !!product.maintenance;
  const gray = maint || productOutOfStock(product, optionStock) ? " grayscale" : "";
  const vipMt = Math.round(price * 0.7);
  return (
    <div className="group bg-card border border-border rounded-2xl overflow-hidden hover:shadow-lg hover:border-primary/30 transition-all">
      <Link to={`/product/${product.id}`} className="block relative aspect-square bg-muted overflow-hidden">
        {product.image_url ? (
          isVideo(product.image_url) ? <video src={product.image_url} muted playsInline preload="metadata" className={`w-full h-full object-contain${gray} group-hover:scale-105 transition-transform duration-500`} /> :
          <img src={product.image_url} alt={product.name} loading="lazy"
               className={`w-full h-full object-contain${gray} group-hover:scale-105 transition-transform duration-500`}/>
        ) : (
          <div className="w-full h-full grid place-items-center text-muted-foreground text-xs">sem imagem</div>
        )}
        {maint && (
          <span className="absolute inset-0 grid place-items-center pointer-events-none">
            <span className="px-3 py-1 rounded-md bg-background/90 text-foreground text-sm font-display font-bold uppercase tracking-wide">Manutenção</span>
          </span>
        )}
        {promo && (
          <span className="absolute top-2 left-2 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-destructive text-destructive-foreground">
            PROMO
          </span>
        )}
        {onToggleWishlist && (
          <button
            type="button"
            onClick={(e) => { e.preventDefault(); onToggleWishlist(); }}
            className="absolute top-2 right-2 p-2 rounded-full bg-background/90 backdrop-blur hover:bg-background shadow-sm"
            aria-label="Lista de desejos"
          >
            <Heart size={16} className={inWishlist ? "fill-destructive text-destructive" : "text-foreground"} />
          </button>
        )}
      </Link>
      <div className="p-3 space-y-1">
        <Link to={`/product/${product.id}`} className="block text-sm font-medium text-foreground line-clamp-2 leading-snug min-h-[2.5rem]">
          {product.name}
        </Link>
        {vipOn ? (
          <div className="pt-1 space-y-0.5">
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-base font-display font-bold text-foreground">{formatMt(vipMt)}</span>
              <span className="text-xs text-muted-foreground line-through">{formatMt(price)}</span>
            </div>
            <div className="flex items-baseline gap-2 flex-wrap text-xs">
              <span className="font-semibold text-foreground">{vipVb.toFixed(2)} vb$</span>
              <span className="text-muted-foreground line-through">{vb.toFixed(2)} vb$</span>
              <span className="font-medium text-primary">VIP -30%</span>
            </div>
          </div>
        ) : (
          <div className="flex items-baseline gap-2 pt-1">
            <span className="text-base font-display font-bold text-foreground">{formatMt(price)}</span>
            {promo && <span className="text-xs text-muted-foreground line-through">{formatMt(original)}</span>}
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductCard;