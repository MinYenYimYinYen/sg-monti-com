import { AppError } from "@/lib/errors/AppError";
import { COMMONS_MAX_HITS, COMMONS_THUMBNAIL_WIDTHS_PX } from "@/app/learn/admin/claude/claudeCardsConst";
import { describeCommonsStatus, fetchCommons } from "@/app/learn/admin/claude/_lib/commonsHttp";
import { parseCommonsFile, parseCommonsHits, type CommonsImageHit } from "@/app/learn/admin/claude/_tools/commonsLogic";

const COMMONS_API_URL = "https://commons.wikimedia.org/w/api.php";

/**
 * One request to the Commons API. Server only: the host is fixed, so no input can point it elsewhere, and
 * `imageinfo` is always asked for at a thumbnail width, so the URLs that come back are resized copies.
 */
async function queryCommons({ params, widthPx }: { params: Record<string, string>; widthPx: number }): Promise<unknown> {
  const url = new URL(COMMONS_API_URL);
  url.search = new URLSearchParams({
    action: "query",
    format: "json",
    prop: "imageinfo",
    iiprop: "url|size|extmetadata",
    iiurlwidth: String(widthPx),
    iiextmetadatafilter: "LicenseShortName|Artist|ImageDescription",
    ...params,
  }).toString();

  const response = await fetchCommons({ url, followRedirects: true });
  if (!response.ok) {
    throw new AppError({ message: describeCommonsStatus(response.status), type: "API_ERROR", statusCode: 502 });
  }
  return response.json();
}

/** Searches Wikimedia Commons for photos (bitmap files only), best match first, free licenses only. */
export async function searchCommons(query: string): Promise<CommonsImageHit[]> {
  return parseCommonsHits(
    await queryCommons({
      widthPx: COMMONS_THUMBNAIL_WIDTHS_PX[0],
      params: {
        generator: "search",
        gsrsearch: `${query} filetype:bitmap`,
        gsrnamespace: "6",
        // Extra, because files with other licenses are dropped after the search.
        gsrlimit: String(COMMONS_MAX_HITS * 3),
      },
    }),
  );
}

/**
 * One file by its title, at a thumbnail width, under the same license and type rules as a search hit.
 * Null when it does not exist or may not be used.
 */
export async function lookupCommonsFile({
  fileTitle,
  widthPx,
}: {
  fileTitle: string;
  widthPx: number;
}): Promise<CommonsImageHit | null> {
  return parseCommonsFile(await queryCommons({ widthPx, params: { titles: fileTitle } }));
}
