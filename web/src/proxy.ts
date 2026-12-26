export { proxy } from "@/server/auth/proxy";

export const config = {
  matcher: ["/", "/workspace/:path*", "/simulator-editor/:path*", "/api/:path*"],
};
