/** PCT access candidates use *audited trail mile references*, never road or building distance. */
const TYPE_ORDER = { pharmacy: 0, post_office: 1, mail_host: 2 };
export function findPCTCandidates(services, mile, idealRadius = 25) {
  const target = Number(mile);
  if (!Number.isFinite(target)) return [];
  return services
    .filter(item => Number.isFinite(Number(item.mile)) && Math.abs(Number(item.mile) - target) <= idealRadius)
    .sort((a, b) => (TYPE_ORDER[a.type] ?? 3) - (TYPE_ORDER[b.type] ?? 3)
      || Math.abs(Number(a.mile) - target) - Math.abs(Number(b.mile) - target)
      || Number(Boolean(b.chain)) - Number(Boolean(a.chain))
      || String(a.town).localeCompare(String(b.town)));
}
