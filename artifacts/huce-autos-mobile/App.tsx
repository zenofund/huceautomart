import "./global.css";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { AppProviders } from "./src/app-providers";
import { RootNavigator } from "./src/navigation/root-navigator";

// Set Android bottom navigation bar color to brand green
SystemUI.setBackgroundColorAsync("#195A32");

export default function App() {
  return (
    <AppProviders>
      {/* Light status-bar content only; edge-to-edge keeps the bar transparent (no color API) */}
      <StatusBar style="light" />
      <RootNavigator />
    </AppProviders>
  );
}
