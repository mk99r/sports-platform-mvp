export function cityKey(city) {
  const key =
    city
      ?.trim()
      .toLowerCase()
      .replace(/[.\s-]+/g, "") || "";
  return key === "rak" ? "rasalkhaimah" : key;
}
