const produceLabels = {
  TOMATO: "Tomatoes",
  PEPPER: "Peppers",
};

const unitLabels = {
  CRATE: "crate",
  BAG: "bag",
  KG: "kg",
};

function dateLabel(value) {
  if (!value) return "Date pending";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date pending";
  return new Intl.DateTimeFormat("en", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date);
}

function timeRemaining(value) {
  const remainingHours = Math.ceil((new Date(value).getTime() - Date.now()) / 3600000);
  if (!Number.isFinite(remainingHours) || remainingHours <= 0) return "Closed";
  if (remainingHours < 24) return `${remainingHours}h`;
  const days = Math.ceil(remainingHours / 24);
  return `${days} day${days === 1 ? "" : "s"}`;
}

export function toBatchView(batch) {
  const listing = batch.listing || {};
  const target = Number(batch.targetQuantity || 0);
  const filled = Number(batch.reservedQuantity || 0);
  const pickupDate = batch.pickupDate || batch.deadline;

  return {
    ...batch,
    crop: produceLabels[listing.produceName] || listing.produceName || "Produce",
    variety: listing.description || "",
    zone: batch.zone?.name || "",
    zoneId: batch.zoneId || batch.zone?.id || "",
    supplier: listing.supplier?.businessName || listing.supplier?.fullName || "Supplier",
    price: Number(batch.pricePerUnit ?? listing.pricePerUnit ?? 0),
    unit: unitLabels[listing.unit] || "unit",
    target: Math.ceil(target),
    filled: Math.floor(filled),
    buyers: batch.buyerCount ?? batch.buyers ?? null,
    days: Math.max(0, Math.ceil((new Date(pickupDate).getTime() - Date.now()) / 86400000)),
    closes: timeRemaining(batch.deadline),
    delivery: dateLabel(pickupDate),
    image: listing.produceName === "PEPPER" ? "tatashe-peppers" : "roma-tomatoes",
  };
}
