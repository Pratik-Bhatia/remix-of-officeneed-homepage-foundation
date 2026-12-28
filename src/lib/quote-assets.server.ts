// Quote/Buy Now artwork lives in a PRIVATE bucket; links are time-limited signed URLs.
export const QUOTE_ASSET_BUCKET = "corporate-quote-assets";
/** Links may only be issued after an admin authorization check. */
export const QUOTE_ASSET_LINK_SECONDS = 5 * 60;

/** Private reference, not a usable download link; existing URL columns remain compatible. */
export function privateQuoteAssetRef(path: string): string {
  return `quote-asset:${encodeURIComponent(path)}`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function signQuoteAsset(client: any, path: string, seconds = QUOTE_ASSET_LINK_SECONDS): Promise<string | null> {
  const { data, error } = await client.storage.from(QUOTE_ASSET_BUCKET).createSignedUrl(path, seconds);
  if (error || !data?.signedUrl) {
    console.error("[quote-assets] could not sign asset link", error);
    return null;
  }
  return data.signedUrl as string;
}

/** Extracts the object path from a public or signed link to this bucket, if it is one. */
export function quoteAssetPathFromUrl(url: string): string | null {
  if (url.startsWith("quote-asset:")) return decodeURIComponent(url.slice("quote-asset:".length));
  const m = url.match(/\/storage\/v1\/object\/(?:public|sign)\/corporate-quote-assets\/([^?#]+)/);
  return m?.[1] ? decodeURIComponent(m[1]) : null;
}
