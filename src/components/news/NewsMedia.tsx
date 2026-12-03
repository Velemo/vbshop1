/** Mostra foto/vídeo inteiro (sem cortes) em qualquer proporção, com fundo desfocado. */
const NewsMedia = ({ url, type }: { url: string; type: "image" | "video" }) => (
  <div className="relative flex max-h-[32rem] w-full items-center justify-center overflow-hidden bg-muted">
    {type === "image" && <img src={url} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-40 blur-2xl" />}
    {type === "video"
      ? <video src={url} controls playsInline preload="metadata" className="relative max-h-[32rem] w-full object-contain bg-black" />
      : <img src={url} alt="Imagem da notícia" loading="lazy" className="relative max-h-[32rem] w-auto max-w-full object-contain" />}
  </div>
);
export default NewsMedia;
