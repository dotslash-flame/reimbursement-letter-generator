import NextAuth, { type NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { JWT } from "next-auth/jwt";

export const runtime = "nodejs";

const allowedDomain = process.env.ALLOWED_GOOGLE_DOMAIN;

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
      authorization: {
        params: {
          // Request refresh token on first consent for long-lived sessions if needed later
          access_type: "offline",
          prompt: "consent",
          scope:
            "openid email profile https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.metadata.readonly",
          // Hint to Google to use your workspace domain; we will still enforce in callback
          ...(allowedDomain ? { hd: allowedDomain } : {}),
        },
      },
    }),
  ],
  callbacks: {
    async signIn({ profile }) {
      if (!allowedDomain) return true;
      const email = profile?.email as string | undefined;
      if (!email) return false;
      const domain = email.split("@").pop();
      return domain?.toLowerCase() === allowedDomain.toLowerCase();
    },
    async session({ session, token }) {
      // Expose token.sub (user id) if needed later
      if (session.user && token.sub) {
        (session.user as { id?: string }).id = token.sub;
      }
      // Pass access token info to the client (avoid secrets like refreshToken).
      (session as { accessToken?: string }).accessToken = token.accessToken as string;
      (session as { accessTokenExpires?: number }).accessTokenExpires = token.accessTokenExpires as number;
      return session;
    },
    async jwt({ token, account }) {
      // Initial sign in
      if (account) {
        token.accessToken = account.access_token;
        token.refreshToken = account.refresh_token;
        // expires_at is seconds since epoch
        token.accessTokenExpires = account.expires_at ? account.expires_at * 1000 : Date.now() + 3600 * 1000;
      }

      // If the access token has not expired, return the previous token
      if (token.accessTokenExpires && Date.now() < (token.accessTokenExpires as number) - 60_000) {
        return token;
      }

      // Otherwise, try to refresh it using Google's token endpoint
      if (token.refreshToken) {
        try {
          const params = new URLSearchParams({
            client_id: process.env.GOOGLE_CLIENT_ID || "",
            client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
            grant_type: "refresh_token",
            refresh_token: String(token.refreshToken),
          });

          const res = await fetch("https://oauth2.googleapis.com/token", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: params.toString(),
          });
          const refreshed = await res.json();
          if (!res.ok) throw new Error(refreshed?.error || "Failed to refresh token");

          token.accessToken = refreshed.access_token;
          token.accessTokenExpires = Date.now() + (refreshed.expires_in ? refreshed.expires_in * 1000 : 3600 * 1000);
          if (refreshed.refresh_token) {
            token.refreshToken = refreshed.refresh_token;
          }
        } catch (e) {
          console.error("Error refreshing Google access token:", e);
          // Invalidate tokens so user signs in again
          return { ...token, accessToken: undefined, accessTokenExpires: 0 } as JWT;
        }
      }
      return token;
    },
  },
  session: {
    strategy: "jwt",
  },
  // Use NEXTAUTH_SECRET if provided; Auth.js v4 uses NEXTAUTH_SECRET
  secret: process.env.NEXTAUTH_SECRET,
};

const handler = NextAuth(authOptions);
export { handler as GET, handler as POST };
