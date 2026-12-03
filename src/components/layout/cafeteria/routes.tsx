import type { RouteObject } from "react-router-dom";
import { paths, routePatterns } from "@/app/paths";
import { CafeteriaDetailView } from "./CafeteriaDetailView";
import { CafeteriaListView } from "./CafeteriaListView";

/** Open to every signed-in role; management actions are gated inside the views. */
export const cafeteriaRoutes: RouteObject[] = [
  { path: paths.cafeterias, element: <CafeteriaListView /> },
  { path: routePatterns.cafeteria, element: <CafeteriaDetailView /> },
];
