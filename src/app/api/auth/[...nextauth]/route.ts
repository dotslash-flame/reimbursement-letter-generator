import NextAuth, { type NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";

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
          // Hint to Google to use your workspace domain; we will still enforce in callback
          ...(allowedDomain ? { hd: allowedDomain } : {}),
        },
      },
    }),
  ],
  callbacks: {
    async signIn({ account, profile }) {
      if (!allowedDomain) return true;
      const email = (profile as any)?.email as string | undefined;
      if (!email) return false;
      const domain = email.split("@").pop();
      return domain?.toLowerCase() === allowedDomain.toLowerCase();
    },
    async session({ session, token }) {
      // Expose token.sub (user id) if needed later
      if (session.user && token.sub) {
        (session.user as any).id = token.sub;
      }
      return session;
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
