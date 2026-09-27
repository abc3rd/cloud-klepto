import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";

/**
 * Reads the current user's premium tier from the PremiumStatus entity (which
 * only the Polar webhook / service role can write) so the UI can never be
 * spoofed by a client-side user field change.
 */
export function usePremiumStatus(userEmail) {
  const { data = [], isLoading } = useQuery({
    queryKey: ["premiumStatus", userEmail],
    queryFn: () => base44.entities.PremiumStatus.filter({ user_email: userEmail }),
    enabled: !!userEmail,
  });
  const isPremium = data[0]?.tier === "premium";
  return { isPremium, isLoading };
}