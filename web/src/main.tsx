import { createRoot } from "react-dom/client";
import "@fontsource-variable/geist";
import "@fontsource/lilita-one";
import "@/ui/styles.css";
import "@/ui/tool/tool.css";
import { app } from "@/data/app";
import { App } from "@/ui/App";
import { readInvitation, readOpening } from "@/ui/device";

readOpening();
readInvitation();
void app.start();
createRoot(document.getElementById("app")!).render(<App />);
