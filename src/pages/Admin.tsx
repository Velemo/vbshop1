import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Plus, Pencil, Trash2, Eye, Upload, X, Image as ImageIcon, Music, Play, Pause, RefreshCw, Crown } from "lucide-react";
import { Product, formatMt } from "@/lib/product";
import { toast } from "sonner";
import { uploadWithProgress } from "@/lib/upload";
import { isVideo } from "@/lib/media";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import RouletteAdmin from "@/components/admin/RouletteAdmin";
import AdminHome, { type AdminTab } from "@/components/admin/AdminHome";
import SiteWalletAdmin from "@/components/admin/SiteWalletAdmin";
import ReferralAdmin from "@/components/admin/ReferralAdmin";
import NewsModeration from "@/components/admin/NewsModeration";
import ProductOrdersAdmin from "@/components/admin/ProductOrdersAdmin";
import { canAddDelivery, deliveriesForMode, newDeliveryKey, type DeliveryMode } from "@/lib/product-delivery";
import { optionName } from "@/lib/product-options";
import { filterAndSortUsers, type AdminUser, type UserSort } from "@/lib/admin-users";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";

type Tab = AdminTab;
type UserHistory = { event_type: string; description: string; amount: number | null; event_at: string };
type Slot = { position: number; image_url: string | null; label: string };
type PrizeContent = { position: number; prize_text: string; prize_link: string; prize_video_url: string };
type Rule = { position: number; enabled: boolean; mode: "percent" | "goal" | "eligible"; weight: number; goal_spins: number; goal_counter: number; min_user_spins: number; deliveries_total: number; deliveries_done: number; eligible_active: boolean; discount_percent: number | null; discount_days: number | null };
const defaultRule = (position: number): Rule => ({ position, enabled: true, mode: "percent", weight: 10, goal_spins: 50, goal_counter: 0, min_user_spins: 0, deliveries_total: 1, deliveries_done: 0, eligible_active: false, discount_percent: null, discount_days: null });
type Code = { id: string; code: string; amount: number; redeemed_by: string | null; created_at: string };
type Delivery = { is_universal?: boolean; order_key: string; delivery_order?: number; product_id?: string; content_text: string; content_link: string; media_url: string; delivered_at?: string | null; option_index?: number | null };
const blankDelivery = (option_index: number | null = null, is_universal = false): Delivery => ({ order_key: newDeliveryKey(), content_text: "", content_link: "", media_url: "", option_index, is_universal });

type AdForm = {
  id?: string;
  media_url: string;
  media_type: string;
  title: string;
  subtitle: string;
  button_label: string;
  button_url: string;
  active: boolean;
};

const emptyAd: AdForm = { media_url: "", media_type: "image", title: "", subtitle: "", button_label: "", button_url: "", active: true };

type ProductForm = {
  id?: string;
  name: string;
  description: string;
  category: string;
  image_url: string;
  gallery: string[];
  price: string;
  promo_price: string;
  promo_ends_at: string;
  stock: string;
  seller_whatsapp: string;
  allow_discount?: boolean;
  maintenance?: boolean;
  hide_stock?: boolean;
  vip_discount?: boolean;
  require_question?: boolean;
  buyer_question?: string;
  options_enabled: boolean;
  option_prices: string[];
  option_names: string[];
  delivery_mode: DeliveryMode;
  deliveries: Delivery[];
};

const empty: ProductForm = { name: "", description: "", category: "Mais", image_url: "", gallery: [], price: "", promo_price: "", promo_ends_at: "", stock: "1", seller_whatsapp: "", allow_discount: false, maintenance: false, hide_stock: false, vip_discount: false, require_question: false, buyer_question: "", options_enabled: false, option_prices: [], option_names: [], delivery_mode: "individual", deliveries: [] };
const productMedia = (f: ProductForm) => f.gallery;

const Admin = () => {
  const { user: currentUser } = useAuth();
  const [tab, setTab] = useState<Tab | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [userSort, setUserSort] = useState<UserSort>("newest");
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [usersError, setUsersError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [historyFilter, setHistoryFilter] = useState("all");
  const [confirmStatus, setConfirmStatus] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const historyRequest = useRef(0);
  const historyPanelRef = useRef<HTMLDivElement | null>(null);
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [userHistory, setUserHistory] = useState<UserHistory[]>([]);
  const [loadingUserHistory, setLoadingUserHistory] = useState(false);
  useEffect(() => {
    if (selectedUser) historyPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selectedUser?.user_id]);
  const [editing, setEditing] = useState<ProductForm | null>(null);
  const [deliveryOption, setDeliveryOption] = useState(0);
  const [stats, setStats] = useState({ total: 0, last24: 0, last7: 0, unique: 0 });
  const [recentVisits, setRecentVisits] = useState<any[]>([]);
  const [ad, setAd] = useState<AdForm>(emptyAd);
  const [adSaving, setAdSaving] = useState(false);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [prizes, setPrizes] = useState<Record<number, PrizeContent>>({});
  const [rules, setRules] = useState<Record<number, Rule>>({});
  const [codes, setCodes] = useState<Code[]>([]);
  const [codeAmount, setCodeAmount] = useState("10");
  const [codeKind, setCodeKind] = useState<"recharge" | "discount">("recharge");
  const [codePercent, setCodePercent] = useState("10");
  const [codeValidity, setCodeValidity] = useState("30");
  const [codeCustomDate, setCodeCustomDate] = useState("");
  const [discounts, setDiscounts] = useState<any[]>([]);
  const [progress, setProgress] = useState<{ label: string; percent: number } | null>(null);
  const [available, setAvailable] = useState<Record<string, number>>({});
  const [savingProduct, setSavingProduct] = useState(false);
  const [musicPanelOpen, setMusicPanelOpen] = useState(false);
  const [broadcastMusicUrl, setBroadcastMusicUrl] = useState("");
  const [broadcastMusicName, setBroadcastMusicName] = useState("");
  const [broadcastPlaying, setBroadcastPlaying] = useState(false);
  const [musicBusy, setMusicBusy] = useState(false);
  const [musicProgress, setMusicProgress] = useState(0);
  const [p2pMinBuy, setP2pMinBuy] = useState("0");
  const [p2pMinPrice, setP2pMinPrice] = useState("0");
  const [p2pSaving, setP2pSaving] = useState(false);

  useEffect(() => {
    if (tab !== "p2p") return;
    (supabase as any).from("p2p_settings").select("min_buy_vb,min_price_per_vb").eq("id", 1).maybeSingle()
      .then(({ data }: any) => {
        if (data) { setP2pMinBuy(String(data.min_buy_vb)); setP2pMinPrice(String(data.min_price_per_vb)); }
      });
  }, [tab]);

  const saveP2pSettings = async () => {
    const minBuy = Number(p2pMinBuy), minPrice = Number(p2pMinPrice);
    if (!Number.isFinite(minBuy) || minBuy < 0 || !Number.isFinite(minPrice) || minPrice < 0) {
      toast.error("Indique valores válidos (0 ou mais)."); return;
    }
    setP2pSaving(true);
    const { error } = await (supabase as any).from("p2p_settings").upsert({ id: 1, min_buy_vb: minBuy, min_price_per_vb: minPrice, updated_at: new Date().toISOString() });
    setP2pSaving(false);
    if (error) { toast.error(error.message || "Não foi possível guardar as regras."); return; }
    toast.success("Regras P2P guardadas.");
  };

  const uploadImage = async (file: File, label = "A carregar"): Promise<string | null> => {
    setProgress({ label: `${label}: ${file.name}`, percent: 0 });
    const { url, error } = await uploadWithProgress("products", file, (percent) =>
      setProgress({ label: `${label}: ${file.name}`, percent }),
    );
    setProgress(null);
    if (error) { toast.error(error); return null; }
    toast.success("Ficheiro carregado");
    return url;
  };

  const loadAd = async () => {
    const { data } = await supabase.from("announcements").select("*")
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (data) setAd({
      id: (data as any).id,
      media_url: (data as any).media_url || "",
      media_type: (data as any).media_type || "image",
      title: (data as any).title || "",
      subtitle: (data as any).subtitle || "",
      button_label: (data as any).button_label || "",
      button_url: (data as any).button_url || "",
      active: !!(data as any).active,
    });
  };

  const onAdMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    const url = await uploadImage(f);
    if (url) setAd(a => ({ ...a, media_url: url, media_type: f.type.startsWith("video") ? "video" : "image" }));
  };

  const saveAd = async () => {
    setAdSaving(true);
    const payload = {
      media_url: ad.media_url || null,
      media_type: ad.media_type,
      title: ad.title || null,
      subtitle: ad.subtitle || null,
      button_label: ad.button_label || null,
      button_url: ad.button_url || null,
      active: ad.active,
      updated_at: new Date().toISOString(),
    };
    const { error } = ad.id
      ? await supabase.from("announcements").update(payload).eq("id", ad.id)
      : await supabase.from("announcements").insert(payload);
    setAdSaving(false);
    if (error) { toast.error("Erro: " + error.message); return; }
    toast.success("Anúncio salvo");
    loadAd();
  };

  const [productSearch, setProductSearch] = useState("");
  const setFeatured = async (p: Product, rank: number | null) => {
    if (rank) {
      const holder = products.find(x => x.featured_rank === rank && x.id !== p.id);
      if (holder) { const { error } = await supabase.from("products").update({ featured_rank: null } as any).eq("id", holder.id); if (error) { toast.error(error.message); return; } }
    }
    const { error } = await supabase.from("products").update({ featured_rank: rank } as any).eq("id", p.id);
    if (error) { toast.error(error.message); return; }
    toast.success(rank ? `Produto fixado no Top ${rank}` : "Destaque removido");
    loadProducts();
  };

  const loadProducts = async () => {
    const { data } = await supabase.from("products").select("*").order("created_at", { ascending: false });
    setProducts((data as Product[]) || []);
    const { data: contents } = await supabase.from("product_contents").select("product_id,delivered_at,is_universal").is("delivered_at", null);
    const modes = Object.fromEntries((data || []).map(p => [p.id, p.delivery_mode]));
    setAvailable((contents || []).reduce<Record<string, number>>((counts, row) => {
      if (row.is_universal !== (modes[row.product_id] === "universal")) return counts;
      counts[row.product_id] = (counts[row.product_id] || 0) + 1;
      return counts;
    }, {}));
  };

  const loadAdminUsers = async () => {
    setLoadingUsers(true);
    setUsersError("");
    const { data, error } = await (supabase as any).rpc("admin_list_users");
    setLoadingUsers(false);
    if (error) { setUsersError("Não foi possível carregar os utilizadores. Tenta novamente."); toast.error("Não foi possível carregar os utilizadores: " + error.message); return; }
    setAdminUsers((data || []) as AdminUser[]);
    setSelectedUser(previous => previous ? ((data || []) as AdminUser[]).find(u => u.user_id === previous.user_id) || null : null);
  };

  const openUserHistory = async (user: AdminUser) => {
    const request = ++historyRequest.current;
    setSelectedUser(user);
    setUserHistory([]);
    setHistoryError("");
    setHistoryFilter("all");
    setLoadingUserHistory(true);
    const { data, error } = await (supabase as any).rpc("admin_user_history", { _user_id: user.user_id });
    if (request !== historyRequest.current) return;
    setLoadingUserHistory(false);
    if (error) { setHistoryError("Não foi possível carregar os movimentos. Tenta novamente."); toast.error("Não foi possível carregar o histórico: " + error.message); return; }
    setUserHistory((data || []) as UserHistory[]);
  };

  const changeUserStatus = async () => {
    if (!selectedUser || statusBusy) return;
    setStatusBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-user-status", { body: { user_id: selectedUser.user_id, banned: !selectedUser.is_banned } });
      if (error || !data?.success) {
        let message = data?.error || "Não foi possível alterar o estado da conta.";
        if (error && "context" in error && error.context instanceof Response) {
          const details = await error.context.json().catch(() => null);
          message = details?.error || message;
        }
        toast.error(message);
        return;
      }
      const updated = { ...selectedUser, is_banned: data.is_banned };
      setSelectedUser(updated);
      setAdminUsers(previous => previous.map(u => u.user_id === updated.user_id ? updated : u));
      setConfirmStatus(false);
      toast.success(updated.is_banned ? "Conta banida" : "Conta desbloqueada");
      await loadAdminUsers();
    } catch { toast.error("Não foi possível alterar o estado da conta. Tenta novamente."); }
    finally { setStatusBusy(false); }
  };

  const loadVisits = async () => {
    const now = Date.now();
    const d24 = new Date(now - 24 * 3600 * 1000).toISOString();
    const d7 = new Date(now - 7 * 24 * 3600 * 1000).toISOString();
    const [total, last24, last7, recent] = await Promise.all([
      supabase.from("site_visits").select("*", { count: "exact", head: true }),
      supabase.from("site_visits").select("*", { count: "exact", head: true }).gte("created_at", d24),
      supabase.from("site_visits").select("*", { count: "exact", head: true }).gte("created_at", d7),
      supabase.from("site_visits").select("*").order("created_at", { ascending: false }).limit(50),
    ]);
    const failed = [total, last24, last7, recent].find((result: any) => result.error);
    if (failed?.error) {
      toast.error("Não foi possível carregar as visitas: " + failed.error.message);
      return;
    }
    setStats({
      total: total.count || 0,
      last24: last24.count || 0,
      last7: last7.count || 0,
      unique: new Set((recent.data || []).map((v: any) => v.user_id || v.user_agent)).size,
    });
    setRecentVisits(recent.data || []);
  };

  const loadSlots = async () => {
    const { data } = await (supabase as any).from("roulette_slots").select("*").order("position");
    setSlots(data || []);
    const { data: details } = await (supabase as any).from("roulette_prize_content").select("position,prize_text,prize_link,prize_video_url");
    setPrizes(Object.fromEntries((details || []).map((detail: PrizeContent) => [detail.position, detail])));
    const { data: rr } = await (supabase as any).from("roulette_rules").select("*");
    setRules(Object.fromEntries((rr || []).map((r: Rule) => [r.position, r])));
  };
  const ruleOf = (position: number): Rule => ({ ...defaultRule(position), ...rules[position] });
  const totalWeight = slots.reduce((sum, s) => { const r = ruleOf(s.position); return sum + (r.enabled && r.mode === "percent" ? Number(r.weight) || 0 : 0); }, 0);
  const saveRule = async (position: number) => {
    const r = ruleOf(position);
    const { error } = await (supabase as any).from("roulette_rules").upsert({
      position, enabled: r.enabled, mode: r.mode, weight: Math.max(0, r.weight || 0),
      goal_spins: Math.max(1, Math.floor(r.goal_spins || 1)), min_user_spins: Math.max(0, Math.floor(r.min_user_spins || 0)),
      deliveries_total: Math.max(1, Math.floor(r.deliveries_total || 1)), eligible_active: r.eligible_active,
      discount_percent: r.discount_percent && r.discount_percent >= 1 ? Math.min(100, Math.floor(r.discount_percent)) : null,
      discount_days: r.discount_days && r.discount_days > 0 ? Math.floor(r.discount_days) : null,
    });
    if (error) toast.error("Erro: " + error.message); else { toast.success(`Regra do quadrado ${position + 1} guardada`); loadSlots(); }
  };
  const loadCodes = async () => {
    const { data } = await (supabase as any).from("recharge_codes").select("*").order("created_at", { ascending: false }).limit(100);
    setCodes(data || []);
    const { data: ds } = await (supabase as any).from("discount_codes").select("*").order("created_at", { ascending: false }).limit(100);
    setDiscounts(ds || []);
  };
  const saveSlot = async (sl: Slot) => {
    const { error } = await (supabase as any).from("roulette_slots").update({ image_url: sl.image_url, label: sl.label, updated_at: new Date().toISOString() }).eq("position", sl.position);
    if (error) toast.error("Erro: " + error.message); else toast.success(`Quadrado ${sl.position + 1} salvo`);
  };
  const updatePrize = (position: number, changes: Partial<PrizeContent>) => {
    setPrizes(current => ({ ...current, [position]: { position, prize_text: "", prize_link: "", prize_video_url: "", ...current[position], ...changes } }));
  };
  const savePrize = async (position: number, changes?: Partial<PrizeContent>) => {
    const prize = { position, prize_text: "", prize_link: "", prize_video_url: "", ...prizes[position], ...changes };
    const link = prize.prize_link.trim();
    if (link && !/^https?:\/\//i.test(link)) { toast.error("O link deve começar com https:// ou http://"); return; }
    const { error } = await (supabase as any).from("roulette_prize_content").upsert({ position, prize_text: prize.prize_text, prize_link: link || null, prize_video_url: prize.prize_video_url || null });
    if (error) toast.error("Erro: " + error.message); else toast.success(`Conteúdo do quadrado ${position + 1} salvo`);
  };
  const onPrizeVideo = async (position: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    const url = await uploadImage(file);
    if (url) { updatePrize(position, { prize_video_url: url }); await savePrize(position, { prize_video_url: url }); }
  };
  const onSlotImg = async (position: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = ""; if (!f) return;
    const url = await uploadImage(f);
    if (!url) return;
    const next = slots.map(s => s.position === position ? { ...s, image_url: url } : s);
    setSlots(next);
    const updated = next.find(s => s.position === position);
    if (updated) saveSlot(updated);
  };
  const genCode = async () => {
    let expires_at: string | null = null;
    if (codeValidity === "custom") {
      if (!codeCustomDate) { toast.error("Escolha a data de validade"); return; }
      expires_at = new Date(codeCustomDate).toISOString();
    } else if (codeValidity !== "none") {
      expires_at = new Date(Date.now() + Number(codeValidity) * 86400000).toISOString();
    }
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const rnd = crypto.getRandomValues(new Uint32Array(12));
    const body = Array.from(rnd, n => chars[n % chars.length]).join("").replace(/(.{4})(?=.)/g, "$1-");
    let code: string; let error: any;
    if (codeKind === "recharge") {
      const amount = Number(codeAmount);      if (!(amount > 0) || amount > 100000) { toast.error("Valor inválido"); return; }
      code = "VB-" + body;
      ({ error } = await (supabase as any).from("recharge_codes").insert({ code, amount, expires_at }));
    } else {
      const percent = Math.floor(Number(codePercent));
      if (!(percent >= 1 && percent <= 100)) { toast.error("Desconto deve ser entre 1 e 100%"); return; }
      code = "DS-" + body;
      ({ error } = await (supabase as any).from("discount_codes").insert({ code, percent, expires_at }));
    }
    if (error) { toast.error("Erro: " + error.message); return; }
    navigator.clipboard?.writeText(code).catch(() => {});
    toast.success(`Código ${code} criado e copiado`);
    loadCodes();
  };

  const loadBroadcastMusic = async () => {
    const { data } = await (supabase as any).from("site_music_broadcast").select("music_url,music_name,is_playing").eq("id", 1).maybeSingle();
    if (data) { setBroadcastMusicUrl(data.music_url || ""); setBroadcastMusicName(data.music_name || ""); setBroadcastPlaying(!!data.is_playing); }
  };
  const uploadBroadcastMusic = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("audio/")) { toast.error("Escolhe um ficheiro de áudio."); return; }
    if (file.size > 20 * 1024 * 1024) { toast.error("O ficheiro deve ter no máximo 20 MB."); return; }
    setMusicBusy(true); setMusicProgress(0);
    const result = await uploadWithProgress("products", file, setMusicProgress);
    setMusicBusy(false);
    if (result.error || !result.url) { toast.error(result.error || "Falha ao carregar música."); return; }
    const { error } = await (supabase as any).from("site_music_broadcast").upsert({ id: 1, music_url: result.url, music_name: file.name, is_playing: true, updated_at: new Date().toISOString() });
    if (error) { toast.error("Música carregada, mas não foi possível activar: " + error.message); return; }
    setBroadcastMusicUrl(result.url); setBroadcastMusicName(file.name); setBroadcastPlaying(true);
    toast.success("Música definida para os utilizadores.");
  };
  const toggleBroadcastMusic = async () => {
    if (!broadcastMusicUrl) { toast.error("Carrega primeiro uma música."); return; }
    const next = !broadcastPlaying;
    const { error } = await (supabase as any).from("site_music_broadcast").upsert({ id: 1, music_url: broadcastMusicUrl, music_name: broadcastMusicName, is_playing: next, updated_at: new Date().toISOString() });
    if (error) { toast.error("Não foi possível actualizar a música: " + error.message); return; }
    setBroadcastPlaying(next); toast.success(next ? "Música activada para o site." : "Música pausada para o site.");
  };
  const clearBroadcastMusic = async () => {
    const { error } = await (supabase as any).from("site_music_broadcast").upsert({ id: 1, music_url: null, music_name: null, is_playing: false, updated_at: new Date().toISOString() });
    if (error) { toast.error(error.message); return; }
    setBroadcastMusicUrl(""); setBroadcastMusicName(""); setBroadcastPlaying(false); toast.success("Música removida.");
  };

  useEffect(() => { loadProducts(); loadVisits(); loadAd(); loadSlots(); loadCodes(); loadAdminUsers(); loadBroadcastMusic(); }, []);

  const startEdit = async (p?: Product) => {
    setDeliveryOption(0);
    if (p) {
      const { data, error } = await supabase.from("product_contents").select("order_key,delivery_order,product_id,content_text,content_link,media_url,delivered_at,option_index,is_universal").eq("product_id", p.id).order("delivery_order");
      if (error) { toast.error("Não foi possível carregar os conteúdos"); return; }
      setEditing({
        id: p.id, name: p.name, description: p.description, category: (p as any).category || "Mais",
        image_url: p.image_url || "",
        gallery: Array.isArray(p.gallery) ? p.gallery : [],
        price: String(p.price), promo_price: p.promo_price != null ? String(p.promo_price) : "",
        promo_ends_at: p.promo_ends_at ? p.promo_ends_at.slice(0, 16) : "",
        stock: String(p.stock), seller_whatsapp: p.seller_whatsapp, allow_discount: !!(p as any).allow_discount, maintenance: !!(p as any).maintenance, hide_stock: !!(p as any).hide_stock, vip_discount: !!(p as any).vip_discount, require_question: !!(p as any).require_question, buyer_question: (p as any).buyer_question || "",
        delivery_mode: p.delivery_mode || "individual",
        options_enabled: !!(p as any).options_enabled,
        option_prices: Array.isArray((p as any).option_prices) ? (p as any).option_prices.map((v: any) => v == null ? "" : String(v)) : [],
        option_names: Array.isArray(p.option_names) ? p.option_names : [],
        deliveries: (data || []).map(d => ({ ...d, content_link: d.content_link || "", media_url: d.media_url || "" })),
      });
    } else setEditing({ ...empty });
  };

  const save = async () => {
    if (!editing || savingProduct) return;
    if (!editing.name.trim() || (!editing.options_enabled && !editing.price) || !editing.seller_whatsapp) {
      toast.error("Nome, preço e WhatsApp são obrigatórios"); return;
    }
    const activeDeliveries = deliveriesForMode(editing.deliveries, editing.delivery_mode);
    if (activeDeliveries.some(d => !d.delivered_at && (!d.content_text.trim() && !d.content_link.trim() && !d.media_url.trim() || d.content_link && !/^https?:\/\//i.test(d.content_link)))) {
      toast.error("Cada entrega precisa de texto, link válido ou ficheiro"); return;
    }
    const optionCount = productMedia(editing).length;
    if (editing.options_enabled) {
      if (!optionCount) { toast.error("Adicione imagens na galeria para criar opções; a capa não é uma opção"); return; }
      for (let i = 0; i < optionCount; i++) {
        const v = editing.option_prices[i];
        if (v === undefined || v === "" || Number(v) < 0 || isNaN(Number(v))) { toast.error(`Defina o preço da opção ${i + 1}`); return; }
      }
      if (activeDeliveries.some(d => !d.delivered_at && (d.option_index == null || d.option_index >= optionCount))) { toast.error("Cada conteúdo precisa de uma opção válida"); return; }
    }
    if (editing.delivery_mode === "universal") {
      const options = editing.options_enabled ? Array.from({ length: optionCount }, (_, i) => i) : [null];
      if (options.some(option => activeDeliveries.filter(d => (d.option_index ?? null) === option).length !== 1)) {
        toast.error("Configure uma entrega universal para cada opção do produto"); return;
      }
    }
    setSavingProduct(true);
    const payload = {
      name: editing.name.trim(),
      description: editing.description,
      category: editing.category,
      image_url: editing.image_url || null,
      gallery: editing.gallery,
      price: editing.options_enabled ? Math.min(...editing.option_prices.slice(0, optionCount).map(Number)) : Number(editing.price),
      promo_price: !editing.options_enabled && editing.promo_price ? Number(editing.promo_price) : null,
      promo_ends_at: editing.promo_ends_at ? new Date(editing.promo_ends_at).toISOString() : null,
      stock: parseInt(editing.stock) || 0,
      seller_whatsapp: editing.seller_whatsapp.trim(),
      allow_discount: !!editing.allow_discount,
      maintenance: !!editing.maintenance,
      hide_stock: !!editing.hide_stock,
      vip_discount: !!editing.vip_discount,
      require_question: !!editing.require_question && !!editing.buyer_question?.trim(),
      buyer_question: editing.buyer_question?.trim() || null,
      delivery_mode: editing.delivery_mode,
      options_enabled: editing.options_enabled,
      option_prices: editing.options_enabled ? Array.from({ length: optionCount }, (_, i) => Number(editing.option_prices[i])) : [],
      option_names: Array.from({ length: optionCount }, (_, i) => optionName(editing.option_names, i)),
    };
    const result = editing.id
      ? await supabase.from("products").update(payload as any).eq("id", editing.id).select("id").single()
      : await supabase.from("products").insert(payload as any).select("id").single();
    if (result.error || !result.data) { toast.error("Erro: " + (result.error?.message || "Produto indisponível")); setSavingProduct(false); return; }
    const productId = result.data.id;
    setEditing(current => current ? { ...current, id: productId } : current);
    const pending = activeDeliveries.filter(d => !d.delivered_at);
    for (const d of pending) {
      const { data: deliveryOrder, error } = await supabase.rpc(d.is_universal ? "admin_save_universal_content" : "admin_save_product_content", {
        _order_key: d.order_key, _product_id: productId, _text: d.content_text.trim(),
        _link: d.content_link.trim() || null, _media: d.media_url || null,
        _option: editing.options_enabled ? d.option_index ?? 0 : null,
      });
      if (error) { toast.error("Produto guardado, mas falhou uma entrega: " + error.message); setSavingProduct(false); loadProducts(); return; }
      if (deliveryOrder !== null) setEditing(current => current ? { ...current, deliveries: current.deliveries.map(item => item.order_key === d.order_key ? { ...item, delivery_order: deliveryOrder } : item) } : current);
    }
    setSavingProduct(false);
    toast.success("Produto salvo");
    setEditing(null);
    loadProducts();
  };

  const remove = async (id: string) => {
    if (!confirm("Apagar este produto?")) return;
    await supabase.from("products").delete().eq("id", id);
    loadProducts();
  };

  const onMainImg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    const urls: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const url = await uploadImage(files[i], `A carregar ${i + 1}/${files.length}`);
      if (url) urls.push(url);
    }
    if (urls.length) setEditing(current => current ? {
      ...current,
      image_url: urls[0],
      gallery: [...current.gallery, ...urls.slice(1)],
    } : current);
  };
  const onGallery = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    const urls: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const u = await uploadImage(files[i], `A carregar ${i + 1}/${files.length}`);
      if (u) urls.push(u);
    }
    if (urls.length) setEditing(current => current ? { ...current, gallery: [...current.gallery, ...urls] } : current);
  };

  const updateDelivery = (index: number, changes: Partial<Delivery>) => setEditing(current => current ? ({ ...current, deliveries: current.deliveries.map((d, i) => i === index ? { ...d, ...changes } : d) }) : current);
  const removeDelivery = async (index: number) => {
    const delivery = editing?.deliveries[index];
    if (!delivery) return;
    if (delivery.delivered_at && !confirm("Apagar este conteúdo já entregue? O comprador mantém a cópia no Correio.")) return;
    if (delivery.delivery_order) {
      const q = supabase.from("product_contents").delete().eq("delivery_order", delivery.delivery_order);
      const { error } = await (delivery.delivered_at ? q.not("delivered_at", "is", null) : q.is("delivered_at", null));
      if (error) { toast.error(error.message); return; }
    }
    setEditing(current => current ? { ...current, deliveries: current.deliveries.filter((_, i) => i !== index) } : current);
  };
  const onDeliveryMedia = async (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file || !/^(video|image)\//.test(file.type)) return;
    const url = await uploadImage(file);
    if (url) updateDelivery(index, { media_url: url });
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 bg-background/85 backdrop-blur border-b border-border">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-3">
          {tab ? <Button variant="ghost" size="icon" aria-label="Voltar às funções" onClick={() => setTab(null)}><ArrowLeft size={18}/></Button> : <Button asChild variant="ghost" size="icon" aria-label="Voltar à loja"><Link to="/"><ArrowLeft size={18}/></Link></Button>}
          <h1 className="font-display font-semibold">Painel Admin</h1>
        </div>
      </header>

      <main className={tab ? "w-full px-4 py-6" : "max-w-6xl mx-auto px-4 py-6"}>
        {!tab && <AdminHome onSelect={setTab} onMusic={() => setMusicPanelOpen(true)} />}
        {tab === "wallet" && <SiteWalletAdmin />}
        {tab === "referrals" && <ReferralAdmin />}
        {tab === "orders" && <ProductOrdersAdmin />}
        {tab === "products" && (
          <>
            <div className="flex justify-between items-center mb-4">
              <p className="text-sm text-muted-foreground">{products.length} produto(s) · Destaques {products.filter(p => p.featured_rank).length}/3</p>
              <button onClick={() => startEdit()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold">
                <Plus size={16}/> Novo
              </button>
            </div>
            <input type="search" value={productSearch} onChange={e => setProductSearch(e.target.value)} placeholder="Pesquisar produto pelo nome" aria-label="Pesquisar produto pelo nome" className="mb-3 w-full p-2.5 border border-border rounded-lg bg-background text-sm" />
            <div className="space-y-2">
              {[...products].filter(p => p.name.toLowerCase().includes(productSearch.trim().toLowerCase())).sort((a, b) => (a.featured_rank || 9) - (b.featured_rank || 9)).map(p => (
                <div key={p.id} className="bg-card border border-border rounded-xl p-3 flex gap-3 items-center">
                  {p.image_url ? isVideo(p.image_url) ? <video src={p.image_url} className="w-14 h-14 rounded-lg object-contain" muted preload="metadata"/> : <img src={p.image_url} className="w-14 h-14 rounded-lg object-cover"/> : <div className="w-14 h-14 rounded-lg bg-muted grid place-items-center"><ImageIcon size={18} className="text-muted-foreground"/></div>}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{p.name}</p>
                    <p className="text-xs text-muted-foreground">{formatMt(Number(p.price))} · Estoque {p.stock}{(p as any).maintenance ? " · Em manutenção" : ""} · {p.delivery_mode === "universal" ? "Entrega universal" : `Entregas livres ${available[p.id] || 0}`}</p>
                    {p.stock > 0 && !available[p.id] && <p className="text-xs text-destructive">Sem conteúdos para entrega em vb$</p>}
                  </div>
                  <select aria-label={`Destaque de ${p.name}`} value={p.featured_rank || ""} onChange={e => void setFeatured(p, e.target.value ? Number(e.target.value) : null)} className="p-1.5 border border-border rounded-md bg-background text-xs">
                    <option value="">Sem destaque</option>
                    {[1, 2, 3].map(r => <option key={r} value={r}>Top {r}</option>)}
                  </select>
                  <Button variant="ghost" size="icon" aria-label={`Editar ${p.name}`} onClick={() => startEdit(p)}><Pencil size={14}/></Button>
                  <button onClick={() => remove(p.id)} className="p-2 rounded-lg hover:bg-destructive/10 text-destructive"><Trash2 size={14}/></button>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === "users" && (
          <section className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-border bg-card p-3"><p className="text-xs text-muted-foreground">Total de contas</p><p className="text-2xl font-bold">{adminUsers.length}</p></div>
              <div className="rounded-xl border border-border bg-card p-3"><p className="text-xs text-muted-foreground">Saldo total vb$</p><p className="text-2xl font-bold">{adminUsers.reduce((sum, u) => sum + Number(u.balance || 0), 0).toLocaleString("pt-MZ")}</p></div>
              <div className="rounded-xl border border-border bg-card p-3 col-span-2 sm:col-span-1"><p className="text-xs text-muted-foreground">Contas banidas</p><p className="text-2xl font-bold">{adminUsers.filter(u => u.is_banned).length}</p></div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input aria-label="Pesquisar utilizadores" value={userSearch} onChange={e => setUserSearch(e.target.value)} placeholder="Pesquisar por nome, email ou ID..." className="min-w-0 flex-1 basis-60 rounded-lg border border-border bg-background p-3 text-sm" />
              <div className="w-48"><Select value={userSort} onValueChange={value => setUserSort(value as UserSort)}><SelectTrigger aria-label="Ordenar utilizadores"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="newest">Novas primeiro</SelectItem><SelectItem value="name-asc">Nome A–Z</SelectItem><SelectItem value="name-desc">Nome Z–A</SelectItem><SelectItem value="balance-desc">Maior saldo</SelectItem><SelectItem value="balance-asc">Menor saldo</SelectItem></SelectContent></Select></div>
              <Button variant="outline" size="icon" title="Atualizar utilizadores" aria-label="Atualizar utilizadores" disabled={loadingUsers} onClick={() => void loadAdminUsers()}><RefreshCw size={16} className={loadingUsers ? "animate-spin" : ""}/></Button>
            </div>
            <div className="space-y-2">
              {filterAndSortUsers(adminUsers, userSearch, userSort).map(user => (
                <div key={user.user_id} className="space-y-2">
                <Button variant="ghost" onClick={() => void openUserHistory(user)} className={`h-auto w-full whitespace-normal rounded-xl border p-3 text-left font-normal ${selectedUser?.user_id === user.user_id ? "border-primary bg-primary/5" : "border-border bg-card"}`}>
                  <div className="flex w-full items-start gap-3">
                    <div className="size-12 shrink-0 overflow-hidden rounded-full border border-border bg-secondary grid place-items-center">
                      {user.avatar_url ? <img src={user.avatar_url} alt={`Foto de ${user.display_name || "utilizador"}`} className="size-full object-cover" /> : <span className="text-sm font-semibold text-muted-foreground">{(user.display_name || user.user_code || "?").slice(0, 1).toUpperCase()}</span>}
                    </div>
                    <div className="min-w-0 flex-1"><p className="font-semibold truncate">{user.display_name || "Sem nome"} {user.is_vip && <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600"><Crown size={10}/> VIP</span>}</p><p className="text-xs text-muted-foreground truncate">{user.email || "Sem email"}</p><p className="font-mono text-xs text-primary mt-1 break-all">ID: {user.user_code || "Pendente"}</p><p className={`text-xs mt-1 ${user.is_banned ? "text-destructive" : "text-muted-foreground"}`}>{user.is_banned ? "Banida" : "Ativa"}</p></div>
                    <div className="min-w-0 max-w-[40%] text-right"><p className="font-semibold break-words">{Number(user.balance || 0).toLocaleString("pt-MZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} vb$</p><p className="text-xs text-muted-foreground">{user.tickets} bilhete(s)</p><p className="text-[11px] text-muted-foreground mt-1">{new Date(user.account_created_at).toLocaleDateString("pt-MZ")}</p></div>
                  </div>
                </Button>
                {selectedUser?.user_id === user.user_id && (
              <div ref={historyPanelRef} className="scroll-mt-4 rounded-xl border-2 border-primary/30 bg-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="font-semibold">{selectedUser.display_name || "Sem nome"}</h3><p className="text-xs text-muted-foreground break-all">{selectedUser.user_code} · {selectedUser.email}</p><p className="mt-1 font-semibold">{Number(selectedUser.balance).toFixed(2)} vb$ · {selectedUser.is_banned ? "Banida" : "Ativa"}</p></div><Button variant="outline" size="sm" disabled={statusBusy} onClick={() => { ++historyRequest.current; setSelectedUser(null); setUserHistory([]); }}>Fechar</Button></div>
                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <div className="w-48"><Select value={historyFilter} onValueChange={setHistoryFilter}><SelectTrigger aria-label="Filtrar movimentos"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todos os movimentos</SelectItem><SelectItem value="deposits">Depósitos</SelectItem><SelectItem value="p2p">Compras P2P</SelectItem></SelectContent></Select></div>
                  <Button variant={selectedUser.is_banned ? "outline" : "destructive"} size="sm" disabled={selectedUser.user_id === currentUser?.id || statusBusy} onClick={() => setConfirmStatus(true)}>{selectedUser.is_banned ? "Desbloquear" : "Banir conta"}</Button>
                </div>
                <div className="rounded-lg border border-border bg-background p-3"><p className="text-xs text-muted-foreground">Total de vb$ comprado no P2P</p><p className="mt-1 font-semibold">{userHistory.filter(event => event.event_type === "Compra P2P").reduce((total, event) => total + Number(event.amount || 0), 0).toLocaleString("pt-MZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} vb$</p></div>
                <h3 className="font-semibold">Movimentos financeiros</h3>
                {historyError ? <div role="alert" className="text-sm text-destructive">{historyError}<Button variant="outline" size="sm" className="ml-2" onClick={() => void openUserHistory(selectedUser)}>Tentar novamente</Button></div> : loadingUserHistory ? <p className="text-sm text-muted-foreground">A carregar histórico...</p> : userHistory.filter(event => historyFilter === "all" || (historyFilter === "deposits" ? event.event_type === "Depósito" : event.event_type === "Compra P2P")).length ? userHistory.filter(event => historyFilter === "all" || (historyFilter === "deposits" ? event.event_type === "Depósito" : event.event_type === "Compra P2P")).map((event, i) => (
                  <div key={i} className="border-t border-border pt-2 flex items-start justify-between gap-3">
                    <div className="min-w-0"><p className="text-sm font-medium">{event.event_type}</p><p className="text-xs text-muted-foreground break-words">{event.description}</p><p className="text-[11px] text-muted-foreground">{new Date(event.event_at).toLocaleString("pt-MZ")}</p></div>
                    {event.amount !== null && <p className={`shrink-0 text-sm font-semibold ${Number(event.amount) < 0 ? "text-destructive" : "text-primary"}`}>{Number(event.amount) > 0 ? "+" : ""}{Number(event.amount).toLocaleString("pt-MZ")} vb$</p>}
                  </div>
                )) : <p className="text-sm text-muted-foreground">{historyFilter === "deposits" ? "Ainda não há depósitos registados." : "Ainda não há movimentos registados para este utilizador."}</p>}
              </div>
            )}
              </div>
              ))}
              {usersError ? <p role="alert" className="text-sm text-destructive">{usersError}</p> : loadingUsers && !adminUsers.length ? <p className="text-sm text-muted-foreground">A carregar utilizadores...</p> : !filterAndSortUsers(adminUsers, userSearch, userSort).length && <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">{adminUsers.length ? "Nenhuma conta corresponde à pesquisa." : "Ainda não há contas."}</p>}
            </div>
            <AlertDialog open={confirmStatus} onOpenChange={open => { if (!statusBusy) setConfirmStatus(open); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{selectedUser?.is_banned ? "Desbloquear conta?" : "Banir conta?"}</AlertDialogTitle><AlertDialogDescription>{selectedUser?.user_code}: {selectedUser?.is_banned ? "O utilizador poderá voltar a iniciar sessão e usar a conta." : "O utilizador deixará de poder iniciar sessão e realizar operações. Os dados e o saldo serão preservados."}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={statusBusy}>Cancelar</AlertDialogCancel><Button variant={selectedUser?.is_banned ? "default" : "destructive"} disabled={statusBusy} onClick={() => void changeUserStatus()}>{statusBusy ? "A guardar..." : "Confirmar"}</Button></AlertDialogFooter></AlertDialogContent></AlertDialog>
          </section>
        )}

        {tab === "visits" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: "Total", value: stats.total },
                { label: "Últ. 24h", value: stats.last24 },
                { label: "Últ. 7d", value: stats.last7 },
                { label: "Únicos (50)", value: stats.unique },
              ].map(s => (
                <div key={s.label} className="bg-card border border-border rounded-xl p-4">
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                  <p className="text-2xl font-display font-bold">{s.value}</p>
                </div>
              ))}
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">Últimas visitas</p>
                <Button type="button" size="sm" variant="outline" onClick={() => void loadVisits()}><RefreshCw size={14} className="mr-1.5"/>Atualizar</Button>
              </div>
              <p className="mb-2 text-xs text-muted-foreground">Registos de páginas visitadas neste site. Utilizadores identificados aparecem pelo ID da conta; visitantes sem sessão aparecem como anónimos.</p>
              <div className="space-y-1.5">
                {recentVisits.length ? recentVisits.map((v, i) => (
                  <div key={v.id || `${v.created_at}-${i}`} className="bg-card border border-border rounded-lg p-3 text-xs space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Eye size={13} className="text-muted-foreground shrink-0"/>
                      <span className="text-muted-foreground">{v.created_at ? new Date(v.created_at).toLocaleString("pt-MZ") : "Data indisponível"}</span>
                      <span className="ml-auto rounded bg-secondary px-1.5 py-0.5">{v.user_id ? "Utilizador" : "Anónimo"}</span>
                    </div>
                    <p className="font-mono break-all">Página: {v.path || "—"}</p>
                    {v.user_id && <p className="break-all text-muted-foreground">ID da conta: {v.user_id}</p>}
                    {v.user_agent && <p className="break-words text-muted-foreground">Dispositivo/navegador: {v.user_agent}</p>}
                  </div>
                )) : <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">Ainda não há visitas registadas ou não foi possível carregar registos.</p>}
              </div>
            </div>
          </div>
        )}

        {tab === "ad" && (
          <div className="max-w-lg space-y-3">
            <p className="text-sm text-muted-foreground">Quando ativo, este anúncio aparece no topo da loja.</p>

            <div className="space-y-2">
              <label className="text-xs font-medium">Imagem ou vídeo do anúncio</label>
              {ad.media_url && (ad.media_type === "video"
                ? <video src={ad.media_url} className="w-full max-w-xs rounded-lg" controls muted />
                : <img src={ad.media_url} className="w-full max-w-xs rounded-lg object-cover" />)}
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-secondary text-xs font-medium cursor-pointer hover:bg-accent">
                <Upload size={12}/> Enviar ficheiro
                <input type="file" accept="image/*,video/*" className="hidden" onChange={onAdMedia}/>
              </label>
            </div>

            {[
              { k: "title", label: "Título (opcional)" },
              { k: "subtitle", label: "Subtítulo (opcional)" },
              { k: "button_label", label: "Nome do botão (ex: Ver mais)" },              { k: "button_url", label: "Link do botão (https://...)" },
            ].map(f => (
              <div key={f.k} className="space-y-1">
                <label className="text-xs font-medium">{f.label}</label>
                <input value={(ad as any)[f.k]}
                  onChange={e => setAd({ ...ad, [f.k]: e.target.value } as AdForm)}
                  className="w-full p-2.5 rounded-lg bg-background border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary"/>
              </div>
            ))}

            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={ad.active} onChange={e => setAd({ ...ad, active: e.target.checked })}/>
              Mostrar anúncio no site
            </label>

            <button onClick={saveAd} disabled={adSaving}
              className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-60">
              {adSaving ? "A guardar..." : "Salvar anúncio"}
            </button>
          </div>
        )}
        {tab === "ad" && <NewsModeration />}
        {tab === "roleta" && (
          <div className="space-y-3">
            <RouletteAdmin onReset={loadSlots} />
            <p className="text-sm text-muted-foreground">Coloque uma imagem e o nome do prémio em cada um dos 10 quadrados da roleta (o 1 fica no topo, seguindo no sentido do relógio).</p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {slots.map(sl => (
                <div key={sl.position} className="bg-card border border-border rounded-xl p-2 space-y-2">
                  <p className="text-xs font-semibold">Quadrado {sl.position + 1}</p>
                  <label className="block aspect-square rounded-lg border-2 border-dashed border-border bg-muted cursor-pointer overflow-hidden grid place-items-center hover:border-primary">
                    {sl.image_url ? <img src={sl.image_url} className="size-full object-contain" /> : <Upload size={18} className="text-muted-foreground" />}
                    <input type="file" accept="image/*" className="hidden" onChange={e => onSlotImg(sl.position, e)} />
                  </label>
                  <input value={sl.label} maxLength={60} placeholder="Nome do prémio"
                    onChange={e => setSlots(slots.map(s => s.position === sl.position ? { ...s, label: e.target.value } : s))}
                    onBlur={() => saveSlot(sl)}
                    className="w-full p-1.5 rounded-md bg-background border border-border text-xs" />
                  {sl.image_url && <button onClick={() => { const n = { ...sl, image_url: null }; setSlots(slots.map(s => s.position === sl.position ? n : s)); saveSlot(n); }} className="text-xs text-destructive">Remover imagem</button>}
                  <textarea value={prizes[sl.position]?.prize_text || ""} maxLength={4000} rows={3} placeholder="Texto enviado ao vencedor" aria-label={`Texto do prémio ${sl.position + 1}`}
                    onChange={e => updatePrize(sl.position, { prize_text: e.target.value })} className="w-full p-1.5 rounded-md bg-background border border-border text-xs" />
                  <input type="url" value={prizes[sl.position]?.prize_link || ""} placeholder="Link https://..." aria-label={`Link do prémio ${sl.position + 1}`}
                    onChange={e => updatePrize(sl.position, { prize_link: e.target.value })} className="w-full p-1.5 rounded-md bg-background border border-border text-xs" />
                  {prizes[sl.position]?.prize_video_url && <video src={prizes[sl.position].prize_video_url} controls preload="metadata" className="w-full aspect-video object-contain rounded-md" />}
                  <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer text-primary"><Upload size={12} /> Vídeo do prémio<input type="file" accept="video/*" className="hidden" onChange={e => onPrizeVideo(sl.position, e)} /></label>
                  {prizes[sl.position]?.prize_video_url && <button onClick={() => { updatePrize(sl.position, { prize_video_url: "" }); savePrize(sl.position, { prize_video_url: "" }); }} className="text-xs text-destructive">Remover vídeo</button>}
                  <button onClick={() => savePrize(sl.position)} className="w-full p-1.5 rounded-md bg-primary text-primary-foreground text-xs font-semibold">Guardar conteúdo</button>
                  {(() => { const r = ruleOf(sl.position); const set = (c: Partial<Rule>) => setRules(cur => ({ ...cur, [sl.position]: { ...ruleOf(sl.position), ...c } }));
                    const inp = "w-full p-1.5 rounded-md bg-background border border-border text-xs";
                    return (
                    <div className="border-t border-border pt-2 space-y-1.5 text-xs">
                      <p className="font-semibold">Regra do prémio</p>
                      <label className="flex items-center gap-1.5"><input type="checkbox" checked={r.enabled} onChange={e => set({ enabled: e.target.checked })}/> Prémio ligado</label>
                      <select aria-label={`Tipo de regra ${sl.position + 1}`} value={r.mode} onChange={e => set({ mode: e.target.value as Rule["mode"] })} className={inp}>
                        <option value="percent">Percentagem</option>
                        <option value="goal">Meta de giros</option>
                        <option value="eligible">Utilizador elegível</option>
                      </select>
                      {r.mode === "percent" && <label className="block">Percentagem (%)<input type="number" min={0} step="0.1" value={r.weight} onChange={e => set({ weight: Number(e.target.value) })} className={inp}/>
                        <span className="text-muted-foreground">≈ {totalWeight > 0 && r.enabled ? ((r.weight / totalWeight) * 100).toFixed(1) : "0"}% real</span></label>}
                      {r.mode === "goal" && <>
                        <label className="block">Meta global de giros<input type="number" min={1} value={r.goal_spins} onChange={e => set({ goal_spins: Number(e.target.value) })} className={inp}/></label>
                        <label className="block">Nº de entregas<input type="number" min={1} value={r.deliveries_total} onChange={e => set({ deliveries_total: Number(e.target.value) })} className={inp}/></label>
                        <p className="text-muted-foreground">Contagem: {r.goal_counter}/{r.goal_spins} · Entregues: {r.deliveries_done}/{r.deliveries_total}</p>
                      </>}
                      {(r.mode === "goal" || r.mode === "eligible") && <label className="block">Mínimo de giros do utilizador<input type="number" min={0} value={r.min_user_spins} onChange={e => set({ min_user_spins: Number(e.target.value) })} className={inp}/></label>}
                      {r.mode === "eligible" && <label className="flex items-center gap-1.5"><input type="checkbox" checked={r.eligible_active} onChange={e => set({ eligible_active: e.target.checked })}/> Ativo para o próximo elegível</label>}
                      <label className="block">Código de desconto (%)<input type="number" min={0} max={100} placeholder="Sem código" value={r.discount_percent ?? ""} onChange={e => set({ discount_percent: e.target.value ? Number(e.target.value) : null })} className={inp}/></label>
                      {!!r.discount_percent && <label className="block">Validade (dias, vazio = sem expiração)<input type="number" min={1} value={r.discount_days ?? ""} onChange={e => set({ discount_days: e.target.value ? Number(e.target.value) : null })} className={inp}/></label>}
                      <button onClick={() => saveRule(sl.position)} className="w-full p-1.5 rounded-md border border-primary text-primary font-semibold">Guardar regra</button>
                    </div>); })()}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "codes" && (
          <div className="max-w-lg space-y-4">
            <div className="flex gap-2">
              {(["recharge", "discount"] as const).map(k => (
                <button key={k} onClick={() => setCodeKind(k)}
                  className={`flex-1 py-2 rounded-lg text-sm font-semibold border ${codeKind === k ? "bg-primary text-primary-foreground border-primary" : "border-border"}`}>
                  {k === "recharge" ? "Recarga vb$" : "Desconto %"}
                </button>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">
              {codeKind === "recharge" ? "O cliente resgata no Perfil e o valor entra no saldo vb$." : "O cliente usa ao pagar um produto que aceite desconto. Cada código serve uma vez."}
            </p>
            <div className="grid grid-cols-2 gap-2 items-end">
              <div className="space-y-1">
                <label className="text-xs font-medium">{codeKind === "recharge" ? "Valor (vb$)" : "Desconto (%)"}</label>
                <input type="number" min="1" step={codeKind === "recharge" ? "0.01" : "1"} max={codeKind === "discount" ? 100 : undefined}
                  value={codeKind === "recharge" ? codeAmount : codePercent}
                  onChange={e => codeKind === "recharge" ? setCodeAmount(e.target.value) : setCodePercent(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-background border border-border text-sm" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Validade</label>
                <select value={codeValidity} onChange={e => setCodeValidity(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-background border border-border text-sm">
                  <option value="1">1 dia</option>
                  <option value="7">7 dias</option>
                  <option value="30">30 dias</option>
                  <option value="90">90 dias</option>
                  <option value="custom">Escolher data</option>
                  <option value="none">Sem validade</option>
                </select>
              </div>
              {codeValidity === "custom" && (
                <input type="datetime-local" value={codeCustomDate} onChange={e => setCodeCustomDate(e.target.value)}
                  className="col-span-2 w-full p-2.5 rounded-lg bg-background border border-border text-sm" />
              )}
              <button onClick={genCode} className="col-span-2 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold">Gerar código</button>
            </div>
            <div className="space-y-1.5">
              {(codeKind === "recharge" ? codes : discounts).map((c: any) => {
                const used = c.redeemed_by || c.used_by;
                const expired = !used && c.expires_at && new Date(c.expires_at) < new Date();
                return (
                  <div key={c.id} className="bg-card border border-border rounded-lg p-2.5 text-sm flex items-center gap-2">
                    <button className="font-mono truncate" onClick={() => { navigator.clipboard?.writeText(c.code); toast.success("Copiado"); }}>{c.code}</button>
                    <span className="ml-auto shrink-0">{codeKind === "recharge" ? `${Number(c.amount).toFixed(2)} vb$` : `${c.percent}%`}</span>
                    <span className="text-xs shrink-0 text-muted-foreground">{c.expires_at ? `até ${new Date(c.expires_at).toLocaleDateString()}` : "sem validade"}</span>
                    <span className={`text-xs shrink-0 ${used || expired ? "text-muted-foreground" : "text-primary"}`}>{used ? "usado" : expired ? "expirado" : "livre"}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === "p2p" && (
          <div className="max-w-lg space-y-4">
            <div>
              <h2 className="font-semibold">Regras do mercado P2P</h2>
              <p className="mt-1 text-sm text-muted-foreground">Estas regras aplicam-se imediatamente a novas ofertas e pedidos. Use 0 para desativar cada limite.</p>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Compra mínima por pedido (vb$)</label>
              <input type="number" min="0" step="0.01" value={p2pMinBuy} onChange={e => setP2pMinBuy(e.target.value)}
                className="w-full p-2.5 rounded-lg bg-background border border-border text-sm" />
              <p className="text-xs text-muted-foreground">O comprador não pode reservar menos do que esta quantidade de vb$.</p>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Preço mínimo por vb$ (MT)</label>
              <input type="number" min="0" step="0.01" value={p2pMinPrice} onChange={e => setP2pMinPrice(e.target.value)}
                className="w-full p-2.5 rounded-lg bg-background border border-border text-sm" />
              <p className="text-xs text-muted-foreground">O vendedor VIP não pode anunciar vb$ abaixo deste preço em meticais.</p>
            </div>
            <button onClick={saveP2pSettings} disabled={p2pSaving}
              className="px-4 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-60">
              {p2pSaving ? "A guardar..." : "Guardar regras"}
            </button>
          </div>
        )}
      </main>

      {progress && (
        <div className="fixed inset-0 z-[60] bg-background/80 backdrop-blur grid place-items-center p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-sm p-5 space-y-3">
            <p className="text-sm font-medium truncate">{progress.label}</p>
            <div className="h-2.5 w-full rounded-full bg-secondary overflow-hidden">
              <div className="h-full bg-primary transition-all duration-200" style={{ width: `${progress.percent}%` }} />
            </div>
            <p className="text-xs text-muted-foreground text-center">
              {progress.percent}% {progress.percent >= 100 ? "— a finalizar..." : "carregado"}
            </p>
          </div>
        </div>
      )}




      {/* Editor modal */}
          {musicPanelOpen && <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-3" onClick={() => setMusicPanelOpen(false)}>
            <section role="dialog" aria-modal="true" aria-label="Música global do site" onClick={e => e.stopPropagation()} className="w-full max-w-md rounded-2xl border border-border bg-background p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between"><h2 className="font-semibold text-lg flex items-center gap-2"><Music size={20}/> Música do Site</h2><button onClick={() => setMusicPanelOpen(false)} aria-label="Fechar"><X size={20}/></button></div>
              <p className="text-sm text-muted-foreground">A música toca em ciclo para os utilizadores que iniciarem a reprodução no site. Carregar outra música substitui a actual; pausar interrompe a transmissão global.</p>
              <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-border p-4 cursor-pointer hover:bg-secondary">
                <Upload size={18}/>{musicBusy ? `A carregar ${musicProgress}%` : "Carregar música do dispositivo"}
                <input type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac" className="hidden" disabled={musicBusy} onChange={uploadBroadcastMusic}/>
              </label>
              {broadcastMusicName && <div className="rounded-xl bg-secondary/60 p-3 space-y-2"><p className="text-sm font-medium break-all">{broadcastMusicName}</p><audio src={broadcastMusicUrl} controls loop preload="metadata" className="w-full"/><div className="flex gap-2"><Button onClick={toggleBroadcastMusic} className="flex-1">{broadcastPlaying ? <><Pause size={16} className="mr-2"/>Pausar para todos</> : <><Play size={16} className="mr-2"/>Tocar para todos</>}</Button><Button variant="outline" onClick={clearBroadcastMusic}>Remover</Button></div></div>}
              <p className="text-xs text-muted-foreground">A reprodução automática depende das regras do navegador: cada utilizador poderá ter de tocar em Reproduzir uma vez. A música fica em repetição contínua.</p>
            </section>
          </div>}

      {editing && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur grid place-items-center p-4 overflow-y-auto">
          <div className="bg-card border border-border rounded-2xl w-full max-w-lg p-5 space-y-3 my-8">
            <div className="flex justify-between items-center">
              <h2 className="font-display font-semibold text-lg">{editing.id ? "Editar" : "Novo"} produto</h2>
              <button onClick={() => setEditing(null)} className="p-1.5 rounded hover:bg-secondary"><X size={16}/></button>
            </div>

            <div className="space-y-2">
               <label className="text-xs font-medium">Capa do produto · sem preço próprio</label>
              {editing.image_url && <div className="relative size-24 rounded-md overflow-hidden bg-muted">
                {isVideo(editing.image_url) ? <video src={editing.image_url} controls preload="metadata" className={`size-full object-contain${editing.maintenance ? " grayscale" : ""}`}/> : <img src={editing.image_url} alt="Capa" className={`size-full object-contain${editing.maintenance ? " grayscale" : ""}`}/>}
                {editing.maintenance && <span className="absolute inset-0 grid place-items-center bg-background/70 text-xs font-semibold pointer-events-none">Manutenção</span>}
              </div>}
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-secondary text-xs font-medium cursor-pointer hover:bg-accent">
                <Upload size={12}/> Enviar
                 <input type="file" accept="image/*,video/*" multiple className="hidden" onChange={onMainImg}/>
              </label>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium">Imagens e vídeos de detalhes (galeria)</label>
              <div className="flex flex-wrap gap-2">
                {editing.gallery.map((g, i) => (
                  <div key={i} className="relative">
                    {isVideo(g) ? <video src={g} muted preload="metadata" className={`w-16 h-16 rounded-md object-contain${editing.maintenance || (editing.options_enabled && !deliveriesForMode(editing.deliveries, editing.delivery_mode).some(d => !d.delivered_at && d.option_index === i)) ? " grayscale" : ""}`} /> : <img src={g} alt="" className={`w-16 h-16 rounded-md object-contain${editing.maintenance || (editing.options_enabled && !deliveriesForMode(editing.deliveries, editing.delivery_mode).some(d => !d.delivered_at && d.option_index === i)) ? " grayscale" : ""}`}/>}
                    {editing.maintenance && <span className="absolute inset-0 grid place-items-center bg-background/70 text-[8px] font-semibold pointer-events-none">Manutenção</span>}
                    <button onClick={() => {
                      if (editing.options_enabled && editing.deliveries.some(d => d.option_index != null && d.option_index >= i)) {
                        toast.error("Remova primeiro as entregas desta opção e das seguintes para não alterar a correspondência."); return;
                      }
                      setEditing({ ...editing, gallery: editing.gallery.filter((_, j) => j !== i), option_prices: editing.option_prices.filter((_, j) => j !== i), option_names: editing.option_names.filter((_, j) => j !== i) });
                      setDeliveryOption(0);
                    }}
                      className="absolute -top-1 -right-1 p-0.5 rounded-full bg-destructive text-destructive-foreground"><X size={10}/></button>
                  </div>
                ))}
                <label className="w-16 h-16 rounded-lg border-2 border-dashed border-border grid place-items-center cursor-pointer hover:border-primary">
                  <Upload size={14} className="text-muted-foreground"/>
                  <input type="file" accept="image/*,video/*" multiple className="hidden" onChange={onGallery}/>
                </label>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium" htmlFor="product-category">Categoria do produto</label>
              <select id="product-category" value={editing.category} onChange={e => setEditing({ ...editing, category: e.target.value })}
                className="w-full p-2.5 rounded-lg bg-background border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary">
                {["MODs", "Jogos", "Eletrónicos", "Pro Digital", "Mais"].map(category => <option key={category} value={category}>{category}</option>)}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={!!editing.maintenance} onChange={e => setEditing({ ...editing, maintenance: e.target.checked })} />
              Em manutenção (indisponível)
            </label>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={!!editing.hide_stock} onChange={e => setEditing({ ...editing, hide_stock: e.target.checked })} />
              Ocultar stock disponível
            </label>
            <p className="-mt-2 pl-6 text-xs text-muted-foreground">O comprador vê apenas “Disponível” ou “Esgotado”, sem a quantidade.</p>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={!!editing.allow_discount} onChange={e => setEditing({ ...editing, allow_discount: e.target.checked })} />
              Aceitar código de desconto
            </label>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={!!editing.vip_discount} onChange={e => setEditing({ ...editing, vip_discount: e.target.checked })} />
              Desconto VIP (30%)
            </label>
            <section className="space-y-3 border-t border-border pt-3">
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={editing.options_enabled} onChange={e => setEditing({ ...editing, options_enabled: e.target.checked, deliveries: editing.deliveries.map(d => d.delivered_at ? d : { ...d, option_index: e.target.checked ? d.option_index ?? 0 : null }) })} />
                Entrega automática por opção/imagem
              </label>
              {editing.options_enabled && productMedia(editing).map((m, o) => {
                const left = deliveriesForMode(editing.deliveries, editing.delivery_mode).filter(d => !d.delivered_at && (d.option_index ?? 0) === o).length;
                return (
                  <div key={o} className="grid grid-cols-[4rem_minmax(0,1fr)] gap-3 border-b border-border pb-3">
                    <div className="relative size-16 bg-muted overflow-hidden rounded-md">
                      {isVideo(m) ? <video src={m} muted className={`size-full object-contain${editing.maintenance || !left ? " grayscale" : ""}`}/> : <img src={m} alt="" className={`size-full object-contain${editing.maintenance || !left ? " grayscale" : ""}`}/>}
                      {editing.maintenance && <span className="absolute inset-0 grid place-items-center bg-background/70 text-[8px] font-semibold">Manutenção</span>}
                    </div>
                    <div className="min-w-0 space-y-2">
                      <input aria-label={`Nome da opção ${o + 1}`} maxLength={80} placeholder={`Opção ${o + 1}`} value={editing.option_names[o] ?? ""} onChange={e => { const next = [...editing.option_names]; next[o] = e.target.value; setEditing({ ...editing, option_names: next }); }} className="w-full p-2 rounded-md bg-background border border-border text-sm"/>
                      <input aria-label={`Preço da opção ${o + 1}`} type="number" min="0" placeholder="Preço MZN" value={editing.option_prices[o] ?? ""} onChange={e => { const next = [...editing.option_prices]; next[o] = e.target.value; setEditing({ ...editing, option_prices: next }); }} className="w-full p-2 rounded-md bg-background border border-border text-sm"/>
                      <Button type="button" variant={deliveryOption === o ? "secondary" : "ghost"} size="sm" className="w-full text-xs" onClick={() => setDeliveryOption(o)}>{editing.delivery_mode === "universal" ? (left ? "Universal configurada" : "Configurar universal") : `Entregas · ${left} disponíveis`}</Button>
                    </div>
                  </div>
                );
              })}
            </section>
            <section className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-3">
              <label className="flex items-start gap-3 text-sm font-semibold">
                <input type="checkbox" className="mt-1 size-4 accent-primary" checked={!!editing.require_question} onChange={e => setEditing({ ...editing, require_question: e.target.checked })} />
                <span>Pergunta obrigatória antes do pagamento
                  <span className="mt-1 block text-xs font-normal text-muted-foreground">Ative para mostrar uma pergunta ao cliente antes de pagar com vb$.</span>
                </span>
              </label>
              <label className="block space-y-1 text-xs font-medium">Pergunta para o cliente
                <textarea rows={3} maxLength={500} value={editing.buyer_question || ""} onChange={e => setEditing({ ...editing, buyer_question: e.target.value })} placeholder="Escreva aqui a pergunta que o cliente deverá responder..." className="w-full rounded-lg border border-border bg-background p-2.5 text-sm font-normal" />
              </label>
            </section>
            {[
              { k: "name", label: "Nome", placeholder: "Nome do produto" },
              { k: "description", label: "Descrição", placeholder: "Descrição completa", textarea: true },
              { k: "price", label: "Preço (MZN)", placeholder: "1500", type: "number" },
              { k: "stock", label: "Quantidade disponível", placeholder: "10", type: "number" },
              { k: "promo_price", label: "Preço promocional (opcional)", placeholder: "999", type: "number" },
              { k: "promo_ends_at", label: "Fim da promoção", type: "datetime-local" },
              { k: "seller_whatsapp", label: "WhatsApp do vendedor (ex: +258841234567)", placeholder: "+258841234567" },
            ].filter(f => !editing.options_enabled || !["price", "promo_price", "promo_ends_at", ...(editing.delivery_mode === "individual" ? ["stock"] : [])].includes(f.k)).map((f: any) => (
              <div key={f.k} className="space-y-1">
                <label className="text-xs font-medium">{f.label}</label>
                {f.textarea ? (
                  <textarea rows={3} value={(editing as any)[f.k]}
                    onChange={e => setEditing({ ...editing, [f.k]: e.target.value } as any)}
                    placeholder={f.placeholder}
                    className="w-full p-2.5 rounded-lg bg-background border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary"/>
                ) : (
                  <input type={f.type || "text"} value={(editing as any)[f.k]}
                    onChange={e => setEditing({ ...editing, [f.k]: e.target.value } as any)}
                    placeholder={f.placeholder}
                    className="w-full p-2.5 rounded-lg bg-background border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary"/>
                )}
              </div>
            ))}

            <section className="space-y-3 border-t border-border pt-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display font-semibold">Conteúdo depois do pagamento</h3>
                <Button type="button" size="sm" variant="outline" disabled={editing.options_enabled && !editing.gallery.length || !canAddDelivery(editing.deliveries, editing.delivery_mode, editing.options_enabled ? deliveryOption : null)} onClick={() => setEditing({ ...editing, deliveries: [...editing.deliveries, blankDelivery(editing.options_enabled ? deliveryOption : null, editing.delivery_mode === "universal")] })}><Plus size={16} className="mr-1"/> Adicionar</Button>
              </div>
              <label className="block space-y-1 text-sm font-medium">Tipo de entrega
                <Select value={editing.delivery_mode} onValueChange={value => setEditing({ ...editing, delivery_mode: value as DeliveryMode })}>
                  <SelectTrigger aria-label="Tipo de entrega"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="individual">Full Entregas · conteúdo diferente</SelectItem>
                    <SelectItem value="universal">Entrega universal · mesmo conteúdo</SelectItem>
                  </SelectContent>
                </Select>
              </label>
              <p className="text-xs text-muted-foreground">{editing.delivery_mode === "universal" ? "Adicione apenas uma entrega por produto ou opção. O mesmo conteúdo é enviado a todos os compradores, sem ser consumido. A quantidade disponível continua a limitar as vendas." : "Cada compra recebe um conteúdo diferente, pela ordem das entregas disponíveis."} Alterar o tipo não apaga os conteúdos do outro modo nem as cópias já recebidas.</p>
              {editing.options_enabled && <label className="block space-y-1 text-sm font-medium">Entregas para
                <Select value={String(deliveryOption)} onValueChange={value => setDeliveryOption(Number(value))}>
                  <SelectTrigger aria-label="Selecionar opção das entregas"><SelectValue placeholder="Escolher opção"/></SelectTrigger>
                  <SelectContent>{productMedia(editing).map((_, o) => <SelectItem key={o} value={String(o)}>{optionName(editing.option_names, o)}</SelectItem>)}</SelectContent>
                </Select>
              </label>}
              {editing.deliveries.map((d, i) => ({ d, i })).filter(({ d }) => !!d.is_universal === (editing.delivery_mode === "universal") && (!editing.options_enabled || d.option_index === deliveryOption)).sort((a, b) => Number(!!a.d.delivered_at) - Number(!!b.d.delivered_at)).map(({ d, i }) => (
                <div key={d.delivery_order || `new-${i}`} className={`border-b border-border pb-3 space-y-2 ${d.delivered_at ? "opacity-70" : ""}`}>
                  <div className="flex justify-between items-center text-sm font-medium"><span>{d.is_universal ? "Entrega universal" : `Entrega ${i + 1}`} {d.delivered_at ? <span className="ml-1 inline-flex items-center rounded-full bg-primary/15 text-primary px-2 py-0.5 text-xs font-semibold">Entregue ✔️</span> : "· disponível"}</span>
                    {<Button type="button" size="icon" variant="ghost" aria-label={`Remover entrega ${i + 1}`} onClick={() => removeDelivery(i)}><Trash2 size={15}/></Button>}
                  </div>
                  {editing.options_enabled && <p className="text-xs text-muted-foreground">{optionName(editing.option_names, d.option_index ?? 0)}</p>}
                  <textarea aria-label={`Texto da entrega ${i + 1}`} disabled={!!d.delivered_at} maxLength={4000} rows={2} value={d.content_text} onChange={e => updateDelivery(i, { content_text: e.target.value })} placeholder="Texto, código, conta ou link da entrega" className="w-full p-2 border border-border rounded-md bg-background text-sm" />
                  <input aria-label={`Link da entrega ${i + 1}`} disabled={!!d.delivered_at} maxLength={2048} type="url" value={d.content_link} onChange={e => updateDelivery(i, { content_link: e.target.value })} placeholder="Link https://..." className="w-full p-2 border border-border rounded-md bg-background text-sm" />
                  {d.media_url && (isVideo(d.media_url) ? <video src={d.media_url} controls className="w-full max-h-40 object-contain" /> : <img src={d.media_url} alt="Conteúdo" className="w-full max-h-40 object-contain" />)}
                  {!d.delivered_at && <label className="flex items-center gap-2 text-sm text-primary cursor-pointer"><Upload size={16}/> Carregar imagem ou vídeo<input type="file" accept="image/*,video/*" className="hidden" onChange={e => onDeliveryMedia(i, e)}/></label>}
                </div>
              ))}
            </section>

            <div className="flex gap-2 pt-2">
              <button onClick={() => setEditing(null)} className="flex-1 py-2.5 rounded-lg bg-secondary text-sm font-semibold">Cancelar</button>
              <Button onClick={save} disabled={savingProduct} className="flex-1">{savingProduct ? "A guardar..." : "Salvar"}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Admin;