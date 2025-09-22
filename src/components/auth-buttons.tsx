"use client";

import { useSession, signIn, signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";

export function AuthButtons() {
  const { data: session, status } = useSession();

  if (status === "loading") {
    return <div className="text-sm text-neutral-500">Checking auth…</div>;
  }

  if (!session) {
    return (
      <Button size="sm" variant="outline" onClick={() => signIn("google")}>Sign in</Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-neutral-600 dark:text-neutral-300 truncate max-w-[200px]">
        {session.user?.email}
      </span>
      <Button size="sm" variant="outline" onClick={() => signOut()}>Sign out</Button>
    </div>
  );
}
