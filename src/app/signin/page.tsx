"use client";

import { useEffect, Suspense } from "react";
import { signIn, useSession } from "next-auth/react";
import { useSearchParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

function SignInContent() {
  const { status } = useSession();
  const search = useSearchParams();
  const router = useRouter();

  const callbackUrl = search.get("callbackUrl") || "/";

  useEffect(() => {
    if (status === "authenticated") {
      router.replace(callbackUrl);
    }
  }, [status, router, callbackUrl]);

  return (
    <div className="min-h-screen grid place-items-center p-6">
      <div className="w-full max-w-sm space-y-6 rounded-lg border p-6">
        <div className="space-y-2 text-center">
          <h1 className="text-xl font-semibold">Sign in</h1>
          <p className="text-sm text-neutral-500">Use your FLAME Google account to continue.</p>
        </div>
        <Button
          className="w-full"
          onClick={() => signIn("google", { callbackUrl })}
          disabled={status === "loading"}
        >
          {status === "loading" ? "Checking…" : "Sign in with Google"}
        </Button>
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<div className="min-h-screen grid place-items-center">Loading...</div>}>
      <SignInContent />
    </Suspense>
  );
}
