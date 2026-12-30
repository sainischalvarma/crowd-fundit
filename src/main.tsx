import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import '@fontsource-variable/manrope/index.css';
import '@fontsource/dm-serif-display/latin-400-italic.css';
import "./index.css";
import "./design.css";

createRoot(document.getElementById("root")!).render(<App />);
