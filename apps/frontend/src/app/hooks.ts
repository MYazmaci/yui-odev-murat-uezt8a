import { useDispatch, useSelector, useStore } from "react-redux";

import type { AppDispatch, AppStore, RootState } from "./store";

// Tip güvenli Redux dispatch hook'u.
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();

// Tip güvenli Redux selector hook'u.
export const useAppSelector = useSelector.withTypes<RootState>();

// Tip güvenli Redux store hook'u.
export const useAppStore = useStore.withTypes<AppStore>();
