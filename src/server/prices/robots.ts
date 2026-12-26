/** Minimálny robots.txt podľa RFC 9309: skupina pre náš názov alebo „*“, zástupné znaky * a $, dlhšie pravidlo vyhráva. */
export function isAllowed(robots: string, agent: string, pathAndQuery: string): boolean {
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[] = [];
  let open = false;
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const [, field, value] = line.match(/^([a-z-]+)\s*:\s*(.*)$/i) ?? [];
    if (!field) continue;
    const key = field.toLowerCase();
    if (key === "user-agent") {
      if (!open) groups.push({ agents: [], rules: [] });
      groups.at(-1)!.agents.push(value!.toLowerCase());
      open = true;
    } else if (key === "allow" || key === "disallow") {
      open = false;
      if (value) groups.at(-1)?.rules.push({ allow: key === "allow", path: value });
    }
  }
  const mine = groups.filter((g) => g.agents.includes(agent.toLowerCase()));
  const rules = (mine.length > 0 ? mine : groups.filter((g) => g.agents.includes("*"))).flatMap((g) => g.rules);
  const matching = rules.filter(({ path }) => {
    const pattern = path.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\$$/, "§").replace(/\$/g, "\\$").replace("§", "$");
    return new RegExp(`^${pattern}`).test(pathAndQuery);
  }).sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow));
  return matching[0]?.allow ?? true;
}
