import { execSync } from 'node:child_process';

export const VERSION_ID_RE = /^ver_[a-zA-Z0-9_.-]{1,76}$/;
const GIT_SHA_RE = /^[0-9a-f]{7,40}$/i;

function readGitSha() {
  try {
    const out = execSync('git rev-parse --short=12 HEAD', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return GIT_SHA_RE.test(out) ? out.toLowerCase() : undefined;
  } catch {
    return undefined;
  }
}

export function resolveSiteVersionId(env = process.env, gitSha) {
  const explicit = typeof env.SHIPSITE_VERSION_ID === 'string' ? env.SHIPSITE_VERSION_ID.trim() : '';
  if (explicit && VERSION_ID_RE.test(explicit)) return explicit;

  const envSha = (env.CF_PAGES_COMMIT_SHA || env.GITHUB_SHA || '').trim();
  if (GIT_SHA_RE.test(envSha)) return `ver_mys_${envSha.slice(0, 12).toLowerCase()}`;

  const resolvedGit = typeof gitSha === 'string' ? gitSha.trim() : readGitSha();
  if (resolvedGit && GIT_SHA_RE.test(resolvedGit)) {
    return `ver_mys_${resolvedGit.slice(0, 12).toLowerCase()}`;
  }

  return 'ver_mys_dev';
}

export function injectSiteVersionAttr(html, versionId) {
  if (!VERSION_ID_RE.test(versionId)) {
    throw new Error(`Invalid site_version_id: ${versionId}`);
  }
  if (/\bdata-shipsite-version-id="[^"]*"/i.test(html)) {
    return html.replace(
      /\bdata-shipsite-version-id="[^"]*"/i,
      `data-shipsite-version-id="${versionId}"`,
    );
  }
  return html.replace(/<html\b([^>]*)>/i, `<html$1 data-shipsite-version-id="${versionId}">`);
}
