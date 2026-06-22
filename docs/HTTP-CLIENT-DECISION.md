# HTTP Client Decision — CVE Audit & Migration Report

**Date:** 2026-06-21  
**Decision:** Replace raw `fetch` with `ofetch` (UnJS/Nuxt team)

---

## Candidates Evaluated

| Package | CVEs | Supply Chain Incidents | License | Deps | Bundle Size | Verdict |
|---------|------|----------------------|---------|------|-------------|---------|
| **axios** | **7 CVEs** (CVE-2023-45857, CVE-2024-39338, CVE-2025-27152, CVE-2025-58754, CVE-2026-25639, CVE-2025-62718, CVE-2026-40175) | **March 2026 RAT attack** — North Korean state actor (Sapphire Sleet/UNC1069) hijacked maintainer account, published axios@1.14.1 & 0.30.4 containing `plain-crypto-js` RAT. Microsoft confirmed cross-platform malware delivery. | MIT | 1 (form-data) | ~40KB | ❌ **DISQUALIFIED** |
| **ky** | 0 | 0 | MIT | 0 | ~3.3KB | ✅ Safe but browser-only |
| **ofetch** | 0 | 0 | MIT | 3 (destr, ufo, node-fetch-native) | ~4KB | ✅ **SELECTED** |
| **better-fetch** | No CVE data available | No independent security analysis | MIT | Unknown | Unknown | ❌ Cannot verify |
| **native fetch** | 0 | 0 | N/A (built-in) | 0 | 0 | ✅ Safe but feature-poor |

---

## Axios CVE Detail (Disqualification Evidence)

| CVE | Severity | Category | Affected Versions | Fixed In |
|-----|----------|----------|-------------------|----------|
| CVE-2023-45857 | Moderate | CSRF token exposure on cross-origin | 1.0.0–1.5.1 | 1.6.0 |
| CVE-2024-39338 | High | SSRF via path-relative URL | 1.3.2–1.7.3 | 1.7.4 |
| CVE-2025-27152 | High | SSRF + credential leakage via absolute URL | 1.0.0–1.8.1 | 1.8.2 |
| CVE-2025-58754 | High | DoS via data: URI memory exhaustion | 1.0.0–1.11.0 | 1.12.0 |
| CVE-2026-25639 | High | DoS via `__proto__` in mergeConfig | 1.0.0–1.13.4 | 1.13.5 |
| CVE-2025-62718 | Moderate | NO_PROXY hostname bypass → SSRF | ≤1.14.1 | 1.15.0 |
| CVE-2026-40175 | Moderate | Cloud metadata exfiltration via header injection | ≤1.14.1 | 1.15.0 |

**Plus: March 31, 2026 supply chain attack** — axios@1.14.1 and 0.30.4 contained `plain-crypto-js@4.2.1` with a postinstall RAT dropper. Attributed to North Korea's Sapphire Sleet (UNC1069) by Microsoft Threat Intelligence. Any environment that installed these versions should be treated as fully compromised (credential rotation + incident response required).

**Sources:** [HeroDevs analysis](https://www.herodevs.com/blog-posts/axios-versions-cves-and-safe-upgrade-path-updated-april-2026), [Tenable report](https://www.tenable.com/blog/supply-chain-attack-on-axios-npm-package-scope-impact-and-remediations), [Microsoft Threat Intelligence](https://www.microsoft.com/en-us/security/blog/2026/04/01/mitigating-the-axios-npm-supply-chain-compromise/), [Snyk advisory](https://snyk.io/blog/axios-npm-package-compromised-supply-chain-attack-delivers-cross-platform/)

---

## Why ofetch

### Security Profile
- **Zero CVEs ever published** — no SSRF, no credential leakage, no prototype pollution
- **No supply chain incidents** — maintained by the UnJS/Nuxt team with provenance signing
- **3 transitive dependencies, all MIT, all zero-dep themselves:**
  - `destr@2.0.5` — safe JSON parser (0 deps, 0 CVEs)
  - `ufo@1.6.4` — URL utilities (0 deps, 0 CVEs)
  - `node-fetch-native@1.6.7` — native fetch wrapper for Node.js (not used in browser)
- **Total supply chain surface: 4 packages** (ofetch + 3 deps) vs Axios's 2+ with history of compromise

### Feature Advantages over Raw fetch
| Feature | Raw fetch | ofetch |
|---------|-----------|--------|
| Auto JSON parsing | Manual `response.json()` | Automatic |
| Error throwing on non-2xx | Manual `response.ok` check | Automatic |
| Retry | Manual | Built-in (configurable: count, delay, status codes) |
| Timeout | Manual AbortController | Built-in `timeout` option |
| Base URL | Manual string concat | Built-in `baseURL` option |
| Request/response hooks | Manual wrapper | `onRequest` / `onResponseError` hooks |
| TypeScript generics | Manual casting | Built-in `<T>` support |

### Migration Impact
- **client.ts**: Replaced custom `qmsFetch` wrapper with `createFetch()` from ofetch
- **CSRF injection**: Moved from manual header setting to `onRequest`-style custom fetch (same pattern, cleaner)
- **Hono RPC compatibility**: `hc()` accepts custom fetch — ofetch is drop-in compatible
- **files.ts**: Uses ofetch directly for multipart (no Hono RPC for FormData)
- **Zero changes** to hooks, pages, or API helper files — the `client` export signature is unchanged

### Production Features Gained
1. **Automatic retry** on 408/429/500/502/503/504 (2 retries, 500ms delay) — critical for transient network errors in QMS workflows
2. **30-second timeout** — prevents hanging requests from blocking the UI
3. **Structured error throwing** — `FetchError` with `error.data` for API error responses, consistent with React Query error boundaries
4. **Smart retry skip** — POST/PUT/PATCH/DELETE skip retry by default (avoid side effects)
