export const CANONICAL_ORIGIN = "https://munusshih.com";

export function canonicalUrl(pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  return new URL(path === "/" || /\.[^/]+$/.test(path) ? path : path + "/", CANONICAL_ORIGIN).href;
}

export function isErrorPath(pathname) {
  return ["/404", "/404.html", "/500"].includes(pathname.replace(/\/+$/, ""));
}

export function isIndexablePath(pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  return !isErrorPath(path) && !["/calendar", "/sketches/pattern"].includes(path)
    && !path.startsWith("/api/");
}

export function isPreviewDeployment(env = process.env) {
  return env.VERCEL_ENV === "preview";
}
