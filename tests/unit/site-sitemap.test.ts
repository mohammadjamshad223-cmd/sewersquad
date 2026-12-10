import { describe, expect, it } from "vitest";
import { sitemapEntries, sitemapXml } from "@/site/sitemap";
import { pageMeta } from "@/site/schema";

describe("website sitemap", () => {
  it("keeps every page from the old site (69 URLs, no duplicates)", () => {
    const paths = sitemapEntries().map((e) => e.path);
    expect(paths).toHaveLength(69);
    expect(new Set(paths).size).toBe(69);
    expect(paths).toContain("/services/grease-trap-pumping-katy");
  });

  it("uses the www address, like the old sitemap", () => {
    const xml = sitemapXml("2026-12-10");
    expect(xml).toContain("<loc>https://www.sewersquadservices.com/</loc>");
    expect(xml).toContain("<loc>https://www.sewersquadservices.com/services</loc>");
  });

  it("marks ad landing pages noindex and normal pages indexable", () => {
    expect(pageMeta({ title: "t", description: "d", path: "/lp/x", noindex: true }).robots).toMatchObject({ index: false });
    expect(pageMeta({ title: "t", description: "d", path: "/services" }).robots).toMatchObject({ index: true });
  });
});
