export const readRoute = () =>
  `${window.location.hash.replace(/^#\/?/, "") || "welcome"}`;
