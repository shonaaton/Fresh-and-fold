import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";
import { PUBLIC_PATHS, isPortalPath, wantsMarkdown } from "@/lib/routes";

// Portal pages require a login. Public pages (About, Contact, Privacy, robots,
// sitemap, llms.txt) are open, and unknown paths fall through to a real 404
// instead of a login redirect. Pages and actions also re-check the user (and
// role) server-side, so this is a first line of defence only.
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Agents asking for Markdown get the public Markdown homepage instead of a login redirect.
  if (pathname === "/" && wantsMarkdown(req.headers.get("accept"))) {
    return NextResponse.rewrite(new URL("/index.md", req.url));
  }

  if (PUBLIC_PATHS.includes(pathname)) return NextResponse.next();

  const user = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);

  if (pathname === "/login") {
    if (req.nextUrl.searchParams.has("expired")) {
      const res = NextResponse.next();
      res.cookies.delete(SESSION_COOKIE);
      return res;
    }
    return user ? NextResponse.redirect(new URL("/", req.url)) : NextResponse.next();
  }

  if (!isPortalPath(pathname)) return NextResponse.next(); // let Next.js answer 404

  if (!user) {
    const url = new URL("/login", req.url);
    if (pathname !== "/") url.searchParams.set("next", pathname);
    const res = NextResponse.redirect(url);
    if (pathname === "/") res.headers.set("Vary", "Accept");
    return res;
  }
  const res = NextResponse.next();
  if (pathname === "/") res.headers.set("Vary", "Accept");
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\.(?:png|jpg|svg|ico)$).*)"],
};
