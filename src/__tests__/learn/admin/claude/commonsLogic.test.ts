import { describe, expect, it } from "vitest";
import { formatCommonsHits, isAllowedLicense, parseCommonsHits, stripHtml } from "@/app/learn/admin/claude/_tools/commonsLogic";

function page({ title, index, license, thumb = "https://upload.wikimedia.org/t.jpg", desc = "A weevil" }: {
  title: string;
  index: number;
  license: string;
  thumb?: string;
  desc?: string;
}) {
  return {
    title,
    index,
    imageinfo: [
      {
        thumburl: thumb,
        thumbwidth: 640,
        thumbheight: 480,
        descriptionurl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(title)}`,
        extmetadata: {
          LicenseShortName: { value: license },
          Artist: { value: '<a href="x">Jane</a> &amp; Co' },
          ImageDescription: { value: desc },
        },
      },
    ],
  };
}

describe("isAllowedLicense", () => {
  it("accepts free licenses and rejects the rest", () => {
    expect(isAllowedLicense("CC BY-SA 4.0")).toBe(true);
    expect(isAllowedLicense("CC0")).toBe(true);
    expect(isAllowedLicense("Public domain")).toBe(true);
    expect(isAllowedLicense("CC BY-NC 4.0")).toBe(false);
    expect(isAllowedLicense("Fair use")).toBe(false);
    expect(isAllowedLicense("")).toBe(false);
  });
});

describe("stripHtml", () => {
  it("removes tags and decodes common entities", () => {
    expect(stripHtml('<a href="x">Jane</a> &amp; Co')).toBe("Jane & Co");
  });
});

describe("parseCommonsHits", () => {
  it("orders by search rank, drops non-free licenses and non-Wikimedia hosts", () => {
    const json = {
      query: {
        pages: {
          "1": page({ title: "File:B.jpg", index: 2, license: "CC BY 3.0" }),
          "2": page({ title: "File:A.jpg", index: 1, license: "CC0" }),
          "3": page({ title: "File:C.jpg", index: 3, license: "CC BY-NC 2.0" }),
          "4": page({ title: "File:D.jpg", index: 4, license: "CC0", thumb: "https://evil.example/x.jpg" }),
        },
      },
    };
    const hits = parseCommonsHits(json);
    expect(hits.map((hit) => hit.title)).toEqual(["File:A.jpg", "File:B.jpg"]);
    expect(hits[0].author).toBe("Jane & Co");
  });

  it("drops thumbnails the store cannot take, and keeps the thumbnail size", () => {
    const json = {
      query: {
        pages: {
          "1": page({ title: "File:G.gif", index: 1, license: "CC0", thumb: "https://upload.wikimedia.org/640px-G.gif" }),
          "2": page({ title: "File:J.jpg", index: 2, license: "CC0", thumb: "https://upload.wikimedia.org/640px-J.jpg" }),
        },
      },
    };
    const hits = parseCommonsHits(json);
    expect(hits.map((hit) => hit.title)).toEqual(["File:J.jpg"]);
    expect(hits[0]).toMatchObject({ widthPx: 640, heightPx: 480 });
  });

  it("caps hits and truncates descriptions", () => {
    const pages = Object.fromEntries(
      Array.from({ length: 12 }, (_, i) => [String(i), page({ title: `File:${i}.jpg`, index: i, license: "CC0", desc: "x".repeat(1000) })]),
    );
    const hits = parseCommonsHits({ query: { pages } });
    expect(hits).toHaveLength(6);
    expect(hits[0].description.length).toBeLessThanOrEqual(300);
  });

  it("gives no hits for an unexpected response", () => {
    expect(parseCommonsHits({ nope: true })).toEqual([]);
    expect(parseCommonsHits(null)).toEqual([]);
  });
});

describe("formatCommonsHits", () => {
  it("says so when nothing matched", () => {
    expect(formatCommonsHits({ query: "x", hits: [] })).toContain("No freely licensed");
  });
});
