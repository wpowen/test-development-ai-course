import { createElement as h } from "react";
import { diagrams } from "../content/plan-diagrams/index.ts";
import { diagramSvg } from "./plan-plots.ts";

export function PlanFigure({ id }: { id: string }) {
  const chart = diagrams[id];
  const viewer = "viewer-" + id;
  const wide = diagramSvg(chart);
  return h(
    "figure",
    { className: "plan-figure", "data-figure": id, "aria-label": chart.title },
    h(
      "div",
      { className: "plot-bar" },
      h("strong", null, chart.title),
      h(
        "button",
        { type: "button", popoverTarget: viewer, "aria-label": "放大图解「" + chart.title + "」" },
        h(
          "svg",
          {
            width: 16,
            height: 16,
            viewBox: "0 0 16 16",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 1.6,
            strokeLinecap: "round",
            "aria-hidden": true,
          },
          h("path", { d: "M2 6V2H6M10 2H14V6M14 10V14H10M6 14H2V10" }),
        ),
        "放大",
      ),
    ),
    h("div", { className: "plot-canvas" }, wide, diagramSvg(chart, true)),
    h("figcaption", null, chart.caption),
    h(
      "div",
      { id: viewer, popover: "auto", className: "plot-viewer", role: "dialog", "aria-label": chart.title },
      h(
        "div",
        { className: "plot-bar" },
        h("strong", null, chart.title),
        h("button", { type: "button", popoverTarget: viewer, popoverTargetAction: "hide" }, "关闭"),
      ),
      h("div", { className: "plot-scroll", tabIndex: 0 }, wide),
      h("div", { className: "plot-note" }, chart.caption),
    ),
  );
}
