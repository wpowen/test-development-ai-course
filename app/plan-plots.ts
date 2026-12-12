import type { Step, TestRoute } from "../content/execution/types.ts";
import { createElement as h, type ReactElement } from "react";
import type { Diagram } from "../content/plan-diagrams/types.ts";

const ink = "#153450",
  green = "#08766d",
  blue = "#2866ac",
  ochre = "#a95318";
const colors = [
  [green, "#e1f6ef", "#89d1bf"],
  [blue, "#e9f2ff", "#a0c3ee"],
  [ochre, "#fff2de", "#edbc80"],
  [ink, "#eff4f8", "#b5ccdc"],
];
const font = "'PingFang SC','Microsoft YaHei','Noto Sans CJK SC',system-ui,sans-serif";
type Pair = [string, string];

function text(x: number, y: number, value: string, size = 16, fill = ink, weight = 600, anchor = "middle") {
  return h("text", { x, y, fill, fontSize: size, fontWeight: weight, textAnchor: anchor }, value);
}
function rect(x: number, y: number, w: number, height: number, fill: string, stroke = "none", rx = 9) {
  return h("rect", { x, y, width: w, height, fill, stroke, rx, strokeWidth: 1.3 });
}
function line(d: string, stroke = green, dash?: string, width = 2) {
  return h("path", {
    d,
    fill: "none",
    stroke,
    strokeWidth: width,
    strokeDasharray: dash,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  });
}
function tip(x: number, y: number, angle = 0, fill = green) {
  return h("path", {
    d: "M0 0 -8 -4.5 -8 4.5Z",
    transform: "translate(" + x + " " + y + ") rotate(" + angle + ")",
    fill,
  });
}
function arrow(x: number, y: number, end: number, color = green) {
  const right = end > x;
  return h(
    "g",
    null,
    line("M" + x + " " + y + "H" + (end + (right ? -5 : 5)), color),
    tip(end, y, right ? 0 : 180, color),
  );
}
function dot(x: number, y: number, fill = green, r = 4) {
  return h("circle", { cx: x, cy: y, r, fill });
}
function block(cx: number, cy: number, [label, detail]: Pair, tone = 0, w = 142, dark = false) {
  const [accent, pale, border] = colors[tone];
  return h(
    "g",
    null,
    rect(cx - w / 2, cy - 31, w, 62, dark ? ink : pale, dark ? ink : border, 10),
    text(cx, cy - 4, label, 16, dark ? "#fff" : accent, 700),
    text(cx, cy + 18, detail, 14, dark ? "#cfe7f7" : "#34536b", 500),
  );
}
function plot(height: number, ...parts: ReactElement[]) {
  return { height, parts };
}

// Time flows across a wide plot and down the compact one. Positions are ordinal.
function timeline(nodes: Pair[], small: boolean) {
  const ticks = nodes.map(([label, detail], i) => {
    const x = small ? 28 : 84 + 168 * i,
      y = small ? 28 + 49 * i : 62;
    const c = i === 3 ? green : blue;
    return h(
      "g",
      { key: i },
      dot(x, y, "#ffffff", 19),
      dot(x, y, c, 15),
      text(x, y + 5, String(i + 1), 15, "white", 700),
      text(small ? 116 : x, small ? y + 5 : 25, label, small ? 15 : 17, ink, 700),
      text(small ? 248 : x, small ? y + 5 : 106, detail, 14, c, 500),
      small && i !== 3 ? line("M53 " + (y + 24) + "H308", "#d0dee9", "2 4", 1) : null,
    );
  });
  return small
    ? plot(204, line("M28 28V175", "#80abc6"), ...ticks)
    : plot(126, line("M84 62H588", "#90b7ce"), ...[168, 336, 504].map((x) => tip(x, 62, 0, blue)), ...ticks);
}

function fork(nodes: Pair[], small: boolean, joining: boolean) {
  const main = joining ? nodes[3] : nodes[0];
  const branches = joining ? nodes.slice(0, 3) : nodes.slice(1);
  if (small) {
    const center = joining ? 251 : 69;
    return plot(
      242,
      line("M160 41V201", "#81a6bb"),
      ...branches.map((n, i) => {
        const y = 41 + 80 * i;
        return h(
          "g",
          { key: i },
          line(joining ? "M135 " + y + "H160" : "M160 " + y + "H177", colors[i][0]),
          dot(160, y, colors[i][0], 3.6),
          joining ? null : tip(184, y, 0, colors[i][0]),
          block(joining ? 69 : 251, y, n, i, 130),
        );
      }),
      joining ? arrow(160, 121, 184) : line("M136 121H160"),
      block(center, 121, main, 0, 130, true),
    );
  }
  return plot(
    186,
    line(
      joining
        ? "M113 70V84Q113 95 124 95H548Q559 95 559 84V70M336 70V110"
        : "M336 70V91M113 109V100Q113 91 122 91H550Q559 91 559 100V109M336 91V109",
      "#6d9cae",
    ),
    block(336, joining ? 147 : 38, main, 0, 206, true),
    dot(336, joining ? 95 : 91),
    ...(joining ? [tip(336, 115, 90)] : []),
    ...branches.map((n, i) => {
      const x = 113 + i * 223;
      return h(
        "g",
        { key: i },
        joining ? null : tip(x, 115, 90, colors[i][0]),
        block(x, joining ? 38 : 147, n, i, 198),
      );
    }),
  );
}

function paired(nodes: Pair[], small: boolean) {
  if (small)
    return plot(
      274,
      line("M160 69V86M82 101V86H238V101M82 170V186H238V170M160 186V203"),
      tip(82, 105, 90),
      tip(238, 105, 90),
      tip(160, 203, 90),
      block(160, 37, nodes[0], 0, 184, true),
      block(82, 137, nodes[1], 1, 144),
      block(238, 137, nodes[2], 2, 144),
      block(160, 236, nodes[3], 0, 184),
    );
  return plot(
    182,
    line("M159 91H181Q191 91 191 81V54Q191 44 201 44H237M191 91V128Q191 138 201 138H237"),
    line("M430 44H467Q481 44 481 58V124Q481 138 467 138H430M481 91H508"),
    tip(241, 44),
    tip(241, 138),
    tip(513, 91),
    dot(191, 91),
    dot(481, 91),
    block(84, 91, nodes[0], 0, 150, true),
    block(336, 44, nodes[1], 1, 186),
    block(336, 138, nodes[2], 2, 186),
    block(588, 91, nodes[3], 0, 148),
  );
}

function cycle(nodes: Pair[], small: boolean) {
  const x = small ? 76 : 157,
    y = small ? 244 : 515;
  const w = small ? 136 : 212,
    gap = w / 2 + 3,
    right = y - gap;
  return plot(
    196,
    arrow(x + gap, 43, right),
    arrow(right, 153, x + gap, blue),
    line("M" + y + " 75V114"),
    tip(y, 119, 90),
    line("M" + x + " 121V82", blue, "4 4"),
    tip(x, 76, -90, blue),
    block(x, 43, nodes[0], 1, w),
    block(y, 43, nodes[1], 0, w),
    block(y, 153, nodes[2], 2, w),
    block(x, 153, nodes[3], 3, w),
  );
}

function layers(nodes: Pair[], small: boolean) {
  const x = small ? 17 : 92,
    w = small ? 125 : 195,
    target = small ? 246 : 485;
  return plot(
    212,
    ...nodes.map(([label, check], i) => {
      const y = 9 + i * 50,
        [c, p, b] = colors[i];
      return h(
        "g",
        { key: i },
        h("path", { d: "M" + x + " " + y + "h" + w + "l-10 37h-" + w + "Z", stroke: b, fill: p }),
        text(x + w / 2 - 5, y + 24, label, 16, c, 700),
        line("M" + (x + w + 1) + " " + (y + 18) + "H" + (target - (small ? 66 : 106)), c, "3 4", 1.6),
        dot(x + w + 1, y + 18, c, 3),
        text(target, y + 24, check, small ? 14 : 17, ink, 550),
      );
    }),
  );
}

function cases(rows: Pair[], small: boolean) {
  const left = small ? 72 : 191,
    right = small ? 246 : 481,
    w = small ? 136 : 222;
  return plot(
    184,
    ...rows.map(([condition, action], i) => {
      const y = 36 + i * 56,
        [c, p, b] = colors[[1, 2, 0][i]];
      return h(
        "g",
        { key: i },
        rect(left - w / 2, y - 22, w, 44, "#fff", "#bbd1df", 8),
        text(left, y + 5, condition, small ? 15 : 17),
        arrow(left + w / 2 + 4, y, right - w / 2 - 4, c),
        rect(right - w / 2, y - 22, w, 44, p, b, 8),
        text(right, y + 5, action, small ? 15 : 17, c, 650),
      );
    }),
  );
}

function matrix(d: Extract<Diagram, { kind: "matrix" }>, small: boolean) {
  const w = small ? 102 : 200,
    x = small ? 106 : 202;
  return plot(
    173,
    ...d.columns.map((v, i) => text(x + w * (i + 0.5), 26, v, small ? 15 : 17, ink, 700)),
    ...d.rows.map((v, i) => text(x * 0.5, 74 + i * 61, v, small ? 15 : 17, ink)),
    ...d.cells.map((value, i) => {
      const j = i % 2,
        y = 40 + Math.floor(i / 2) * 61,
        [c, p, b] = colors[3];
      return h(
        "g",
        { key: i },
        rect(x + j * w + 2, y, w - 4, 56, p, b, 6),
        text(x + w * (j + 0.5), y + 34, value, small ? 14 : 17, c, 650),
      );
    }),
  );
}

function sequence(d: Extract<Diagram, { kind: "sequence" }>, small: boolean) {
  const w = small ? 104 : 246,
    start = small ? 56 : 90,
    height = d.messages.length * 50 + 57;
  return plot(
    height,
    ...d.actors.map((actor, i) => {
      const x = start + i * w,
        [c, p, b] = colors[i];
      return h(
        "g",
        { key: i },
        line("M" + x + " 43V" + (height - 8), "#91adc1", "4 5", 1.5),
        rect(x - (small ? 49 : 78), 5, small ? 98 : 156, 38, p, b),
        text(x, 30, actor, small ? 15 : 17, c, 700),
      );
    }),
    ...d.messages.map(([from, to, value], i) => {
      const a = start + from * w,
        b = start + to * w,
        y = 85 + i * 50,
        c = colors[from][0];
      const cx = (a + b) / 2;
      const size = small ? 14 : 16;
      const width = Math.min(value.length * size + 10, small ? 122 : 210);
      return h(
        "g",
        { key: i },
        arrow(a, y, b, c),
        dot(a, y, c, 3),
        rect(cx - width / 2, y - 29, width, 24, "#f7fafc", "none", 3),
        text(cx, y - 12, value, size, ink, 550),
      );
    }),
  );
}

// SVG role="img" hides its individual text nodes from a screen reader. Preserve the
// relation (particularly message direction and row/column headers) in the description.
function description(d: Diagram) {
  switch (d.kind) {
    case "matrix":
      return d.cells.map((cell, i) => [d.rows[Math.floor(i / 2)], d.columns[i % 2], cell].join("，")).join("。");
    case "sequence":
      return d.messages
        .map(([from, to, action]) => d.actors[from] + "向" + d.actors[to] + "发出消息，" + action)
        .join("。");
    case "cases":
      return d.rows.map(([when, what]) => when + "，" + what).join("。");
    case "process":
      return d.steps
        .map(
          ({ owner, action, note }) =>
            owner +
            "，" +
            action +
            (action.endsWith("？") ? "否，" + note.join("，") + "。是，继续下一步" : "，" + note.join("，")),
        )
        .join("。");
    case "route": {
      const { stages, gate, hold, deliver, independent } = d.route;
      return (
        stages.map((s) => s.label).join("，") +
        (independent ? "。按选定的目标分别验收。" : "。") +
        gate +
        "？是，" +
        deliver +
        "。否，" +
        hold +
        "，处理后复测。"
      );
    }
    case "decision":
      return "有阻断问题则停止发布。缺少必测结果则补测后再评。未达标则暂缓发布。全部满足才提交发布建议。";
    default: {
      const nodes = d.nodes.map((n) => n.join("，"));
      if (d.kind === "compare") return nodes[0] + "。对照两组，" + nodes[1] + "。" + nodes[2] + "。最后，" + nodes[3];
      if (d.kind === "split") return nodes[0] + "。分别检查，" + nodes.slice(1).join("。");
      if (d.kind === "join") return nodes.slice(0, 3).join("。") + "。汇总后，" + nodes[3];
      return nodes.join("。") + (d.kind === "loop" ? "。返回第一步。" : "");
    }
  }
}

export function diagramSvg(d: Diagram, compact = false) {
  const { height, parts } = (() => {
    switch (d.kind) {
      case "process":
        return processPlot(d.steps, compact);
      case "route":
        return specialtyPlot(d.route, compact);
      case "decision":
        return decision(compact);
      case "trace":
        return timeline(d.nodes, compact);
      case "loop":
        return cycle(d.nodes, compact);
      case "join":
      case "split":
        return fork(d.nodes, compact, d.kind === "join");
      case "compare":
        return paired(d.nodes, compact);
      case "stack":
        return layers(d.nodes, compact);
      case "cases":
        return cases(d.rows, compact);
      case "matrix":
        return matrix(d, compact);
      case "sequence":
        return sequence(d, compact);
    }
  })();
  const width = compact ? 320 : 672;
  return h(
    "svg",
    {
      xmlns: "http://www.w3.org/2000/svg",
      viewBox: "0 0 " + width + " " + height,
      className: compact ? "plot-small" : "plot-wide",
      fontFamily: font,
      role: "img",
      "aria-label": d.title,
    },
    h("title", null, d.title),
    h("desc", null, description(d) + " " + d.caption),
    rect(0, 0, width, height, "#f7fafc"),
    ...parts,
  );
}
// Small, purpose-drawn line symbols shared by the overview and the directory map.
const symbols = {
  scope: "M-11 -14H5L11 -8V14H-11ZM4 -14V-7H11M-5 -2H5M-5 4H2M-5 9H5",
  checks: "M-13 -10L-10 -7L-5 -13M0 -10H13M-13 0L-10 3L-5 -3M0 0H13M-13 10L-10 13L-5 7M0 10H13",
  run: "M-14 0H-8L-4 -11L1 11L6 -3L9 0H14",
  review: "M0 -14L12 -10V-1Q12 10 0 15Q-12 10 -12 -1V-10ZM-6 -1L-2 4L6 -5",
  ai: "M-9 -9H9V9H-9ZM-4 -14V-9M4 -14V-9M-4 9V14M4 9V14M-14 -4H-9M-14 4H-9M9 -4H14M9 4H14M-3 -3H3V3H-3Z",
};
function symbol(name: keyof typeof symbols, x: number, y: number, color: string, scale = 1) {
  return h(
    "g",
    { transform: "translate(" + x + " " + y + ") scale(" + scale + ")" },
    line(symbols[name], color, undefined, 2.1),
  );
}

export function DirectoryMap() {
  const mint = "#65e5cb",
    ice = "#9ccaff";
  return h(
    "svg",
    {
      xmlns: "http://www.w3.org/2000/svg",
      viewBox: "0 0 336 172",
      className: "directory-map",
      role: "img",
      "aria-label": "按变更选择软件回归测试，有模型、检索或智能体的系统增加 AI 专项。两类结果一并提交发布评审。",
      fontFamily: font,
    },
    h("title", null, "测试范围与发布评审"),
    line("M65 84H79Q89 84 89 74V42Q89 32 99 32H113M225 32H237Q247 32 247 42V74Q247 84 257 84H269", mint),
    line("M89 84V130Q89 140 99 140H113M225 140H237Q247 140 247 130V84", ice, "4 5"),
    tip(116, 32, 0, mint),
    tip(116, 140, 0, ice),
    tip(274, 84, 0, mint),
    dot(89, 84, mint),
    dot(247, 84, mint),
    ...(
      [
        ["scope", 36, "变更分析"],
        ["review", 300, "发布评审"],
      ] as const
    ).map(([name, x, value]) =>
      h(
        "g",
        { key: name },
        h("circle", { cx: x, cy: 84, r: 26, fill: "#123e4d", stroke: mint, strokeWidth: 1.6 }),
        symbol(name, x, 84, mint, 0.9),
        text(x, 135, value, 15, "#effffb", 600),
      ),
    ),
    rect(118, 10, 104, 44, "#114947", mint, 10),
    symbol("run", 137, 32, mint, 0.78),
    text(183, 37, "软件回归", 14, "#e0fffa"),
    rect(118, 118, 104, 44, "#193c5a", ice, 10),
    symbol("ai", 138, 140, ice, 0.71),
    text(184, 145, "AI 专项", 14, "#e8f2ff"),
    line("M170 62V72M170 99V109", "#719dac", "2 3", 1.2),
    text(170, 91, "按需增测", 13, "#c1d8e9", 500),
  );
}

// Draw the normal route downwards. Only a decision has a directional side
// branch. Other dotted lines attach a record or an instruction to its owner.
function processPlot(steps: Step[], small: boolean) {
  const x = small ? 80 : 255,
    w = small ? 144 : 196,
    left = x - w / 2,
    right = x + w / 2;
  const info = small ? 246 : 518,
    box = small ? 130 : 242,
    start = info - box / 2;
  const gap = small ? 70 : 72,
    top = small ? 31 : 60;
  const parts: ReactElement[] = [];
  if (!small)
    parts.push(text(76, 21, "负责人", 14), text(x, 21, "验证与决策", 14), text(info, 21, "交付物与异常处理", 14));
  steps.forEach(({ owner, action, note, back }, i) => {
    const y = top + i * gap,
      branch = action.endsWith("？"),
      last = i === steps.length - 1;
    const tone = branch ? blue : last ? green : ink;
    if (!small) parts.push(text(76, y + 5, owner, 16, "#3d566d", 500));
    if (branch) {
      const a = small ? 9 : 16;
      parts.push(
        h("path", {
          d: `M${left} ${y}l${a} -23h${w - 2 * a}l${a} 23 -${a} 23h-${w - 2 * a}Z`,
          fill: "#e8f3ff",
          stroke: "#6d9fc8",
          strokeWidth: 1.4,
        }),
        arrow(right + 2, y, start - 2, ochre),
        text((right + start) / 2, y - 7, "否", 13, ochre),
        text(x + 15, y + 39, "是", 13, green),
      );
    } else {
      parts.push(
        rect(left, y - 23, w, 46, last ? "#def6ee" : "#eaf0f6", last ? "#6cbfa9" : "#b1c8dc", 9),
        line(`M${right + 4} ${y}H${start - 4}`, "#8ba4b5", "2 4", 1.4),
      );
    }
    if (!last) parts.push(line(`M${x} ${y + 24}V${y + gap - 31}`), tip(x, y + gap - 24, 90));
    parts.push(text(x, small ? y - 3 : y + 6, action, small ? 14 : 17, tone, 700));
    if (small) parts.push(text(x, y + 15, owner, 12, "#3e5c73", 500));
    if (branch) parts.push(rect(start, y - 23, box, 46, "#fff3e3", "#e8bd83"));
    parts.push(
      text(info, y - (small ? 3 : 6), note[0], small ? 13 : 15, branch ? ochre : ink, 600),
      text(info, y + (small ? 15 : 16), note[1], small ? 13 : 15, branch ? ochre : "#3e5c73", 500),
    );
    if (back !== undefined) {
      const rail = small ? 317 : 658,
        bend = top + back * gap - 32;
      parts.push(
        line(`M${info + box / 2} ${y}H${rail}V${bend}H${x + 38}V${bend + 4}`, ochre, "4 4", 1.45),
        tip(x + 38, bend + 9, 90, ochre),
      );
    }
  });
  return plot(top + (steps.length - 1) * gap + 32, ...parts);
}

// A failed check returns to preparation only after the disposition in the caption.
function specialtyPlot(route: TestRoute, small: boolean) {
  const parts: ReactElement[] = [];
  const x = small ? 160 : 336,
    y = route.independent ? 213 : small ? 227 : 143;
  const left = small ? 79 : 155,
    right = small ? 241 : 517,
    w = small ? 150 : 241;
  if (route.independent) {
    const offset = small ? 73 : 132,
      half = small ? 66 : 100;
    parts.push(
      rect(x - 90, 8, 180, 40, "#edf4fc", "#abc8e0"),
      text(x, 34, route.stages[0].label, 16),
      line(`M${x} 49V68M${x - offset} 68H${x + offset}`),
      line(`M${x - offset} 151H${x + offset}M${x} 151V177`),
      tip(x, 182, 90),
    );
    for (const i of [1, 2]) {
      const cx = x + (i === 1 ? -offset : offset);
      parts.push(
        line(`M${cx} 68V80M${cx} 132V151`),
        tip(cx, 86, 90),
        rect(cx - half, 88, 2 * half, 43, "#edf4fc", "#abc8e0"),
        text(cx, 115, route.stages[i].label, small ? 15 : 16),
      );
    }
  } else if (small) {
    route.stages.forEach(({ label }, i) => {
      const cy = 27 + i * 60;
      parts.push(
        rect(58, cy - 20, 204, 40, "#edf4fc", "#abc8e0"),
        dot(80, cy, blue, 13),
        text(80, cy + 5, String(i + 1), 14, "white"),
        text(172, cy + 5, label, 15),
        line(`M160 ${cy + 21}v${i === 2 ? 20 : 11}`),
        tip(160, i === 2 ? y - 31 : cy + 39, 90),
      );
    });
  } else {
    route.stages.forEach(({ label }, i) => {
      const cx = 117 + 219 * i;
      parts.push(
        rect(cx - 94, 22, 188, 48, "#edf4fc", "#abc8e0"),
        dot(cx - 71, 46, blue, 14),
        text(cx - 71, 51, String(i + 1), 15, "white"),
        text(cx + 16, 52, label, 16),
      );
      if (i < 2) parts.push(arrow(cx + 96, 46, cx + 122));
    });
    parts.push(line("M555 71V90H336V105"), tip(336, y - 31, 90));
  }
  const span = small ? 99 : 132;
  parts.push(
    h("path", { d: `M${x - span} ${y}l20 -29h${span * 2 - 40}l20 29 -20 29h-${span * 2 - 40}Z`, fill: ink }),
    text(x, y + 6, route.gate + "？", small ? 15 : 17, "white", 700),
    line(`M${x} ${y + 30}v14H${left}v22`, ochre),
    line(`M${x} ${y + 44}H${right}v22`),
    tip(left, y + 70, 90, ochre),
    tip(right, y + 70, 90),
    text(left + 18, y + 64, "否", 14, ochre),
    text(right + 18, y + 64, "是", 14, green),
    rect(left - w / 2, y + 72, w, 41, "#fff2de", "#dcb37e"),
    rect(right - w / 2, y + 72, w, 41, "#e1f6ef", "#8bcbb9"),
    text(left, y + 98, route.hold, small ? 14 : 16, ochre),
    text(right, y + 98, route.deliver, small ? 14 : 16, green),
  );
  if (route.independent) {
    parts.push(
      line(`M${left - 12} ${y + 71}v-6H8V28H${x - 96}`, ochre, "4 4"),
      tip(x - 91, 28, 0, ochre),
      text(small ? 15 : 24, 202, "复测", 14, ochre, 500, "start"),
    );
  } else if (small) {
    parts.push(
      line("M32 298V27H51", ochre, "4 4"),
      tip(57, 27, 0, ochre),
      rect(5, 141, 54, 48, "#f7fafc"),
      text(32, 159, "处理后", 13, ochre),
      text(32, 178, "复测", 13, ochre),
    );
  } else {
    parts.push(
      line("M34 236H8V46H15", ochre, "4 4"),
      tip(22, 46, 0, ochre),
      text(21, 142, "处理后复测", 14, ochre, 500, "start"),
    );
  }
  return plot(y + 123, ...parts);
}

function decision(small: boolean) {
  const x = small ? 73 : 187,
    w = small ? 136 : 230,
    target = small ? 253 : 493,
    tw = small ? 126 : 184;
  return plot(
    267,
    ...["有阻断问题", "缺少必测结果", "均达到要求"].map((v, i) => {
      const y = 31 + i * 78;
      const color = [ochre, blue, green][i],
        middle = (x + w / 2 + target - tw / 2) / 2;
      return h(
        "g",
        { key: i },
        rect(x - w / 2, y - 22, w, 44, "white", "#b0c7d9", 6),
        text(x, y + 6, v + "？", small ? 15 : 17, ink),
        arrow(x + w / 2 + 3, y, target - tw / 2 - 3, color),
        text(middle, y - 10, "是", 14, color),
        rect(target - tw / 2, y - 22, tw, 44, colors[[2, 1, 0][i]][1], colors[[2, 1, 0][i]][2], 7),
        text(target, y + 6, ["停止发布", "补测后再评", "提交发布建议"][i], small ? 15 : 17, color),
        line("M" + x + " " + (y + 24) + "v" + (i === 2 ? 12 : 24), ink),
        tip(x, y + (i === 2 ? 40 : 54), 90, ink),
        text(x + 19, y + (i === 2 ? 40 : 44), "否", 14, ink),
      );
    }),
    text(x, 250, "暂缓发布", 16, ochre, 700),
  );
}
