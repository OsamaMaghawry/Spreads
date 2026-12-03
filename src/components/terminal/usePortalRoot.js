import { useEffect, useState } from "react";

// Where a window or menu opens: the element on full screen when there is one,
// else the page. A full-screen chart shows only what is inside it, so a
// window opened on the page was never seen (3 Dec, the owner: "When trying to
// open any indicator when I am full screening the chart ... it never opens").
const root = () => (typeof document === "undefined" ? null : document.fullscreenElement || document.body);

export default function usePortalRoot() {
  const [at, setAt] = useState(root);
  useEffect(() => {
    const on = () => setAt(root());
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  return at || document.body;
}
