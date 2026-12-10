import { NextResponse, type NextRequest } from "next/server";

/**
 * 1. Public website: requests on the website host (www.sewersquadservices.com) are served from
 *    /site/* (src/app/site). The bare domain redirects to www.
 * 2. Website preview: on any other host (the portal, a Vercel preview URL, localhost), opening
 *    /site turns on a preview cookie; while it is set, website paths (/, /services, ...) show the
 *    new website, marked noindex so search engines never pick up the preview. /site/exit ends it.
 * 3. Portal: bounce unauthenticated requests for portal pages to /login. Real session validation,
 *    MFA gating and authorization happen server-side on every request.
 */
const PROTECTED = ["/admin", "/customer", "/driver", "/account"];
const SITE_HOSTS = (process.env.SITE_HOSTS ?? "www.sewersquadservices.com").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
const APEX_HOSTS = SITE_HOSTS.filter((h) => h.startsWith("www.")).map((h) => h.slice(4));
const PREVIEW_COOKIE = "ss_site_preview";
/** Top-level website paths (besides "/") that the preview cookie takes over on non-website hosts. */
const SITE_SECTIONS = ["services", "industries", "service-areas", "resources", "who-we-serve", "contact", "privacy-policy", "terms", "lp", "client-portal"];

const isSitePath = (p: string) => p === "/" || SITE_SECTIONS.some((s) => p === `/${s}` || p.startsWith(`/${s}/`));

function rewriteToSite(req: NextRequest, preview: boolean) {
  const url = req.nextUrl.clone();
  url.pathname = `/site${req.nextUrl.pathname === "/" ? "" : req.nextUrl.pathname}`;
  const res = NextResponse.rewrite(url);
  if (preview) res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const host = (req.headers.get("host") ?? "").split(":")[0]!.toLowerCase();

  if (APEX_HOSTS.includes(host)) {
    return NextResponse.redirect(`https://www.${host}${pathname}${search}`, 301);
  }

  if (SITE_HOSTS.includes(host)) {
    // The website's own API (quote form) and Next internals pass through; everything else is a page.
    if (pathname.startsWith("/api/")) return NextResponse.next();
    return rewriteToSite(req, false);
  }

  // Preview on the portal / preview hosts.
  if (pathname === "/site/exit") {
    const res = NextResponse.redirect(new URL("/", req.url));
    res.cookies.delete(PREVIEW_COOKIE);
    return res;
  }
  if (pathname === "/site" || pathname.startsWith("/site/")) {
    const res = NextResponse.redirect(new URL(pathname.slice(5) || "/", req.url));
    res.cookies.set(PREVIEW_COOKIE, "1", { path: "/", sameSite: "lax", secure: req.nextUrl.protocol === "https:", maxAge: 60 * 60 * 24 * 7 });
    return res;
  }
  if (req.cookies.get(PREVIEW_COOKIE)?.value === "1" && isSitePath(pathname)) {
    return rewriteToSite(req, true);
  }

  if (PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`)) && !req.cookies.has("ss_session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

// Everything except Next internals and files with an extension (images, fonts, robots.txt...).
export const config = { matcher: ["/((?!_next/|.*\\.[a-zA-Z0-9]+$).*)"] };
