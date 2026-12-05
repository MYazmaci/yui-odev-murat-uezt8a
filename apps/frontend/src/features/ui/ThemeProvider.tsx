import { useEffect } from "react";

import type { PropsWithChildren } from "react";

import { useAppSelector } from "../../app/hooks";

// Redux tema durumunu HTML elementine uygular.
export function ThemeProvider({ children }: PropsWithChildren) {
  const theme = useAppSelector((state) => state.ui.theme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return <>{children}</>;
}
