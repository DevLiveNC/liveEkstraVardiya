import { useEffect, useRef, type ReactNode } from "react";

export function NavDrawer({
  children,
  close,
}: {
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const drawer = ref.current;
    if (!drawer) return;
    drawer.showModal();
    const viewport = matchMedia("(min-width: 861px)");
    const onResize = () => {
      if (viewport.matches) close();
    };
    viewport.addEventListener("change", onResize);
    return () => {
      viewport.removeEventListener("change", onResize);
      drawer.close();
    };
  }, [close]);
  return (
    <dialog
      className="nav-drawer"
      id="mobile-navigation"
      aria-label="Uygulama menüsü"
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      {children}
    </dialog>
  );
}
