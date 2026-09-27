// Shared premium-status lookup. Premium tier lives in the PremiumStatus entity
// (not on the User record) so users cannot elevate themselves via auth.updateMe.
// Only the Polar webhook and the service role write PremiumStatus.
export async function isPremium(base44, userEmail) {
  const email = String(userEmail || '').toLowerCase().trim();
  if (!email) return false;
  try {
    const tiers = await base44.asServiceRole.entities.PremiumStatus.filter({ user_email: email });
    return tiers[0]?.tier === 'premium';
  } catch (_e) {
    return false;
  }
}