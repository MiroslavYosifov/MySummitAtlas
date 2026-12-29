export function localDay(timestamp: number) {
  const d = new Date(timestamp);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}

export function addedBetween(timestamp: number | undefined, from: string, to: string) {
  if (!from && !to) return true;
  if (!timestamp) return false;
  const day = localDay(timestamp);
  return (!from || day >= from) && (!to || day <= to);
}

export function byCreation(order: string) {
  return (a: { createdAt?: number }, b: { createdAt?: number }) => {
    if (!a.createdAt || !b.createdAt) return Number(!!b.createdAt) - Number(!!a.createdAt);
    return order === "oldest" ? a.createdAt - b.createdAt : b.createdAt - a.createdAt;
  };
}
