import { createElement as h, Fragment } from "react";
import { courseIntroduction, designGroups } from "../content/site.ts";
import { tasks, type DirectoryData } from "./directory-client.ts";

function icon(name: string) {
  return h("i", { className: "dir-icon di-" + name, "aria-hidden": true });
}

// Render the same native links on the server, in the static export and offline.
export function Directory({ modules, pages, glossaryCount }: DirectoryData & { glossaryCount: number }) {
  const byId = new Map(modules.map(m => [m.id, m]));
  const groupIcons = ["checklist", "cpu", "workflow", "git-merge"];
  return h(Fragment, null,
    h("div", { className: "dir-head" },
      h("div", { className: "dir-tools" },
        h("div", { className: "dir-search" },
          h("label", { htmlFor: "tutorial-search" }, icon("search"), h("span", { className: "dir-sr" }, "搜索方案和专题")),
          h("input", { id: "tutorial-search", type: "text", inputMode: "search", enterKeyHint: "search",
            placeholder: "搜方案、方法或编号", title: "输入回归、RAG、TTFT 或方法编号", autoComplete: "off",
            spellCheck: false, "aria-keyshortcuts": "/", "aria-controls": "dir-results" }),
          h("kbd", { "aria-hidden": true }, "/"),
          h("button", { type: "button", id: "dir-clear", hidden: true, "aria-label": "清空搜索" }, icon("x"))),
        h("button", { type: "button", id: "dir-filter", title: "按用途筛选", "aria-label": "按用途筛选专题",
          "aria-expanded": false, "aria-controls": "document-job-nav" }, icon("sliders"))),
      h("nav", { id: "document-job-nav", "aria-label": "按阅读任务筛选", hidden: true },
        ...Object.entries(tasks).map(([value, text]) => h("button", {
          key: value, type: "button", "data-reader-job": value, "aria-pressed": value === "all",
        }, text))),
      h("nav", { id: "reference-nav", "aria-label": "常用入口" },
        h("a", { href: "#plan", title: courseIntroduction.reviewBoundary }, "测试总方案"),
        h("a", { href: "#path", title: "按系统能力选择专项" }, "方案总览"),
        h("a", { href: "#glossary", title: glossaryCount + " 条 · 不懂的词先查这里" }, "术语表")),
      h("div", { className: "dir-status", hidden: true },
        h("span", { role: "status", "aria-live": "polite" }),
        h("button", { id: "dir-job", type: "button", hidden: true }, h("span"), icon("x")))),
    h("div", { className: "dir-scroll" },
      h("nav", { id: "course-nav", tabIndex: -1, "aria-label": "专项方案与测试方法" },
        ...designGroups.map(({ title, moduleIds }, i) => h("section", { key: title },
          h("h2", null, icon(groupIcons[i]), title),
          ...moduleIds.map(id => {
            const m = byId.get(id)!;
            const children = pages.filter(p => p.moduleId === id);
            return h("div", { className: "dir-branch", key: id },
              h("div", { className: "dir-row" },
                h("a", { href: "#" + id, title: m.subtitle }, m.title),
                h("button", { type: "button", "aria-controls": "list-" + id, "aria-expanded": false,
                  "aria-label": m.title + "的测试方法（" + children.length + "）", title: "展开或收起测试方法" },
                  children.length, icon("chevron-right"))),
              h("div", { id: "list-" + id, className: "dir-children", hidden: true },
                ...children.map(p => h("a", { key: p.id, href: "#" + p.id, "data-page-id": p.id },
                  h("small", null, p.id), h("span", null, p.title)))));
          })))),
      h("nav", { id: "dir-results", "aria-label": "搜索结果", hidden: true }),
      h("div", { className: "dir-empty", hidden: true },
        h("strong", null, "没找到匹配的内容"),
        h("p", null, "换个关键词，或输入方法编号，如 ", h("bdi", null, "TD-A03"), "。"),
        h("button", { type: "button", id: "dir-reset" }, "清空搜索和筛选"))),
    h("div", { className: "dir-foot" },
      h("button", { type: "button", id: "dir-locate", title: "在目录中显示当前页" }, icon("goal"), "定位当前"),
      h("button", { type: "button", id: "dir-expand" }, icon("unfold"), h("span", null, "全部展开")),
      h("button", { type: "button", id: "dir-back", hidden: true }, icon("chevron-left"), "返回目录")));
}
