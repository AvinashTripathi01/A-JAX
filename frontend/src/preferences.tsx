import { createContext, useContext } from "react";
import { defaultPreferences, type Preferences } from "./api";
export const PreferencesContext =
  createContext<Preferences>(defaultPreferences);
export const usePreferences = () => useContext(PreferencesContext);
