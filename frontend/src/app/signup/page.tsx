"use client";

import { Suspense } from "react";
import AuthShell from "@/src/components/auth/AuthShell";
import RegisterFlow from "@/src/features/auth/components/RegisterFlow";

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <AuthShell>
          <div className="h-96 w-full max-w-md rounded-4xl border border-primary-300/30 bg-surface/60 motion-safe:animate-pulse" />
        </AuthShell>
      }
    >
      <AuthShell>
        <RegisterFlow />
      </AuthShell>
    </Suspense>
  );
}
