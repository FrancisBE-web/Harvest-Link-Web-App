import { useEffect, useState } from "react";
import { readRoute } from "../utils/routes.js";

export function useRoute() {
  const [route, setRoute] = useState(readRoute);

  useEffect(() => {
    const update = () => setRoute(readRoute());
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  const go = (next) => {
    window.location.hash = `/${next.replace(/^\//, "")}`;
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return [route, go];
}
