import { describe, expect, it } from "vitest";
import { filterNews } from "../lib/news-search";

const posts = [
  { author_name: "João Silva", content: "Nova promoção de contas Free Fire" },
  { author_name: "Maria", content: "Torneio amanhã às 18h" },
];

describe("filterNews", () => {
  it("finds posts by author name", () => expect(filterNews(posts, "joao")).toEqual([posts[0]]));
  it("finds posts by a text excerpt", () => expect(filterNews(posts, "torneio amanhã")).toEqual([posts[1]]));
  it("returns nothing for unrelated searches", () => expect(filterNews(posts, "xyz")).toEqual([]));
});
