import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";

// Resolve a list of emails -> { [email]: { kleptokontact, full_name } } via the
// resolveKleptokontact backend function (regular users can't list other users,
// so this must go through a service-role function).
export function useHandleMap(emails) {
  const list = (Array.isArray(emails) ? emails : [emails]).filter(Boolean);
  const key = list.slice().sort().join(",");
  return useQuery({
    queryKey: ["handleMap", key],
    queryFn: async () => {
      if (!list.length) return {};
      const res = await base44.functions.invoke("resolveKleptokontact", { emails: list });
      return res?.data?.map || {};
    },
    enabled: list.length > 0,
    staleTime: 5 * 60 * 1000,
  });
}

// Convenience: resolve a single email -> { handle, name, isLoading }.
export function useHandle(email) {
  const { data = {}, isLoading } = useHandleMap(email ? [email] : []);
  const rec = data[email];
  return { handle: rec?.kleptokontact || null, name: rec?.full_name || null, isLoading };
}

// Prefer @handle when set, else fall back to name, then email.
export function displayParty(handle, name, email) {
  if (handle) return `@${handle}`;
  return name || email;
}