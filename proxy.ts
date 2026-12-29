import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

export default withAuth(
    async function proxy(req: any) {
        // req.nextauth.token is automatically populated by withAuth
        const token = req.nextauth.token;
        const role = token?.role;
        // console.log(token)
        // console.log(role)
        const pathname = req.nextUrl.pathname;
        const domain = req.nextUrl.hostname;
        
        // console.log('hostname  ',domain)

        const storeSlug = pathname.split("/");

        // console.log('store Slug  ',storeSlug)


        // Handle nexadatagh.com (only allow /store and /lost, preventing infinite redirect loop)
        const isNexaDataGh = domain === "www.nexadatagh.com" || domain === "nexadatagh.com";
        if (isNexaDataGh && !pathname.startsWith("/store") && !pathname.startsWith("/lost")) {
            return NextResponse.redirect(new URL("/lost", req.url));
        }

        // 1. Protect Admin Routes: Redirect non-admins to dashboard
        if (pathname.startsWith("/dashboard/admin") && role !== "admin") {
            return NextResponse.redirect(new URL("/dashboard", req.url));
        }

        // 2. Protect All Dashboard Routes: Redirect unauthenticated users to sign-in
        if (pathname.startsWith("/dashboard") && !token) {
            return NextResponse.redirect(new URL("/auth/signIn", req.url));
        }

        return NextResponse.next();
    },
    {
        callbacks: {
            authorized: ({ token, req }) => {
                const pathname = req.nextUrl.pathname;
                
                // Only require authentication for dashboard routes
                if (pathname.startsWith("/dashboard")) {
                    return !!token;
                }

                // Public routes (storefronts, lost, etc.) do not require login
                return true;
            },
        },
        pages: {
            signIn: "/auth/signIn",
        },
    }
);

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
