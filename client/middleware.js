import { NextResponse } from "next/server";
import { jwtVerify } from "jose";

const toLogin = (req) => {
  const url = new URL("/login", req.url);
  return NextResponse.redirect(url);
};

const verifyToken = async (token) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) return null;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret));
    return payload;
  } catch {
    return null;
  }
};

export async function middleware(req) {
  const { pathname } = req.nextUrl;

  // Admin area: server-side gate. The httpOnly cookie is set by the API at
  // login. If JWT_SECRET is not configured (development), pass through — the
  // API still enforces authorization on every request.
  if (pathname.startsWith("/admin")) {
    if (!process.env.JWT_SECRET) return NextResponse.next();
    const token = req.cookies.get("romepharm_token")?.value;
    if (!token) return toLogin(req);
    const payload = await verifyToken(token);
    if (!payload || payload.role !== "admin") return toLogin(req);
    return NextResponse.next();
  }

  // Logged-in users don't need the login page; send them to their dashboard.
  if (pathname === "/login") {
    if (!process.env.JWT_SECRET) return NextResponse.next();
    const token = req.cookies.get("romepharm_token")?.value;
    if (token) {
      const payload = await verifyToken(token);
      if (payload) {
        return NextResponse.redirect(
          new URL(payload.role === "admin" ? "/admin" : "/", req.url)
        );
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/login"],
};