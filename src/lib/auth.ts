import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";

// Public-data-only login: no `scope` requested beyond GitHub's default, so
// this can only ever see what an anonymous visitor could already see. The
// point isn't new access — it's that a logged-in visitor's PR search runs
// on their own GitHub rate limit instead of sharing the server's token.
export const {
  handlers: { GET, POST },
  auth,
  signIn,
  signOut,
} = NextAuth({
  providers: [GitHub],
  callbacks: {
    async jwt({ token, account, profile }) {
      if (account?.access_token) token.accessToken = account.access_token;
      if (profile?.login) token.login = profile.login as string;
      return token;
    },
    async session({ session, token }) {
      if (token.accessToken) session.accessToken = token.accessToken as string;
      if (token.login) session.login = token.login as string;
      return session;
    },
  },
});
