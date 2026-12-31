import type { NextConfig } from "next";
const headers = [["X-Content-Type-Options", "nosniff"], ["Referrer-Policy", "strict-origin-when-cross-origin"], ["X-Frame-Options", "DENY"], ["Permissions-Policy", "camera=(self), bluetooth=(self), serial=(self), microphone=(), geolocation=()"]].map(([key, value]) => ({ key: key!, value: value! }));
export default { poweredByHeader: false, headers: async () => [{ source: "/:path*", headers }] } satisfies NextConfig;
