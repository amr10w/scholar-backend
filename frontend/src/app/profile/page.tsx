import { Suspense } from "react";
import type { Metadata } from "next";
import ProfilePageClient from "@/src/features/profile/components/ProfilePageClient";

export const metadata: Metadata = {
  title: "Profile | NEXUS",
  description: "Manage your Scholar NEXUS academic and professional profile.",
};

export default function ProfilePage() {
  return (
    <main className="min-h-screen bg-background px-6 pt-32 pb-20 sm:px-10 lg:px-26">
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-4xl space-y-6">
            <div className="h-36 rounded-3xl border border-neutral-600/60 bg-overlay/10 motion-safe:animate-pulse" />
            <div className="h-64 rounded-3xl border border-neutral-600/60 bg-overlay/10 motion-safe:animate-pulse" />
          </div>
        }
      >
        <ProfilePageClient />
      </Suspense>
    </main>
  );
}
