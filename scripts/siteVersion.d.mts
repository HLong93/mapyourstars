export declare const VERSION_ID_RE: RegExp;
export declare function resolveSiteVersionId(
  env?: Record<string, string | undefined>,
  gitSha?: string,
): string;
export declare function injectSiteVersionAttr(html: string, versionId: string): string;
