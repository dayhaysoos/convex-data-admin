import { defineApp } from "convex/server";
import devPanelComponent from "../src/component/convex.config.js";

const app = defineApp();

app.use(devPanelComponent, { name: "devPanel" });

export default app;
