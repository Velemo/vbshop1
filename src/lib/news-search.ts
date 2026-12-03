const norm = (v: string) => (v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Returns only posts whose author name or text contains every searched word (accent/case-insensitive). */
export function filterNews<T extends { author_name: string; content: string }>(posts: T[], query: string): T[] {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return posts;
  return posts.filter(p => {
    const hay = norm(`${p.author_name} ${p.content}`);
    return words.every(w => hay.includes(w));
  });
}
