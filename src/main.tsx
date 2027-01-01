import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import '@fontsource-variable/manrope/index.css';
import '@fontsource/dm-serif-display/latin-400-italic.css';
import "./index.css";
import "./design.css";

if(import.meta.env.PROD&&'serviceWorker' in navigator){
  window.addEventListener('load',()=>{
    navigator.serviceWorker.register('/sw.js').catch(()=>console.warn('Offline page unavailable'));
  });
}

createRoot(document.getElementById("root")!).render(<App />);
