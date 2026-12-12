export const tasks = {
  all: "全部用途", learn: "识别风险", do: "实施验证", "look-up": "查证规则",
  understand: "定位原因", "report-decide": "评审决策",
};

type Task = keyof typeof tasks;
type Item = { id: string; title: string };
type Method = Item & {
  moduleId: string; summary: string; artifact: string; checkpoint?: string;
  readerJob?: string; documentContract?: { readerJob: string };
};
export type DirectoryData = {
  modules: readonly (Item & { subtitle: string })[];
  pages: readonly Method[];
};

// Search the terminology used inside the methods without shipping their full text.
const keywords: Record<string, string> = {
  "TD-M03": "RAG 知识库", "TD-T09": "RAG", "TD-T10": "RAG", "TD-T11": "RAG",
  "TD-M09": "LLM 推理性能", "TD-A02": "SSE 流式输出", "TD-A03": "TTFT TPOT 首字延迟 首个词元 首包耗时 吞吐量",
  "TD-FP01": "prompt", "TD-M01": "LLM prompt 大模型", "TD-PS05": "移动端 自适应 适配",
  "TD-M04": "智能体", "TD-M11": "智能体", "TD-M12": "智能体",
  "TD-PS10": "回流 熔断 重试 降级 故障注入 限流 超时 容灾", "TD-AP08": "SLO 消耗率 告警",
  "TD-M05": "CI/CD 回滚", "TD-M07": "CI/CD", "TD-P07": "flaky test",
};
const normalize = (word: string) => word.normalize("NFKC").trim().toLowerCase();
const code = (word: string) => normalize(word).replace(/-/g, "").replace(/^td/, "");
const jobOf = (page: Method) => page.readerJob ?? page.documentContract?.readerJob;

export function searchDirectory(data: DirectoryData, query: string, job: Task) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const results: (Item & { rank: number; context: string })[] = [];
  function add(item: Item, context: string, description: string) {
    let rank = 0;
    let ownMatch = false;
    for (const word of words) {
      if (/^(?:td-?)?[a-z]{1,3}-?\d+$/.test(word)) {
        if (code(item.id) !== code(word)) return;
      } else if (normalize(item.title).includes(word) || normalize(item.id).includes(word)) rank += 1;
      else if (normalize(keywords[item.id] || "").includes(word)) rank += 2;
      else if (normalize(description).includes(word)) rank += 3;
      else if (words.length > 1 && normalize(context).includes(word)) { rank += 4; continue; }
      else return;
      ownMatch = true;
    }
    if (words.length && !ownMatch) return;
    results.push({ id: item.id, title: item.title, rank, context });
  }
  if (job === "all") {
    add({ id: "plan", title: "测试总方案" }, "总方案", "软件与 AI 系统通用测试方案");
    add({ id: "path", title: "方案总览" }, "目录", "专项索引");
    add({ id: "glossary", title: "术语表" }, "参考", "术语解释");
    for (const m of data.modules) add(m, "专项方案", m.subtitle);
  }
  for (const p of data.pages) {
    if (job !== "all" && jobOf(p) !== job) continue;
    const group = data.modules.find(m => m.id === p.moduleId);
    add(p, group?.title ?? "", [p.summary, p.artifact, p.checkpoint].join(" "));
  }
  return results.sort((a, b) => a.rank - b.rank);
}

export function bindDirectory(root: HTMLElement, data: DirectoryData, navigate: (id: string) => void) {
  const find = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const all = <T extends HTMLElement = HTMLElement>(selector: string) => Array.from(root.querySelectorAll<T>(selector));
  const input = find<HTMLInputElement>("#tutorial-search");
  const filter = find("#dir-filter");
  const filters = find("#document-job-nav");
  const status = find(".dir-status");
  const tree = find("#course-nav");
  const scroll = find(".dir-scroll");
  const refs = find("#reference-nav");
  const results = find("#dir-results");
  const expand = find("#dir-expand");
  const branches = all<HTMLButtonElement>(".dir-row button");
  const menu = document.querySelector<HTMLButtonElement>(".menu, .mobile-menu")!;
  const links = new Map(all<HTMLAnchorElement>('a[href^="#"]').map(a => [a.hash.slice(1), a]));
  let current = "";
  let job: Task = "all";
  let treeOffset = 0;

  function showFilters(open: boolean) {
    filters.hidden = !open;
    filter.setAttribute("aria-expanded", String(open));
  }
  function toggle(button: HTMLElement, open: boolean) {
    button.setAttribute("aria-expanded", String(open));
    button.closest(".dir-branch")!.querySelector<HTMLElement>(".dir-children")!.hidden = !open;
  }
  function updateExpand() {
    const collapse = branches.some(button => button.getAttribute("aria-expanded") === "true");
    find("#dir-expand span").textContent = collapse ? "全部收起" : "全部展开";
    find("#dir-expand i").className = "dir-icon di-" + (collapse ? "fold" : "unfold");
  }
  // Scroll only the directory. A sidebar operation must not move the document.
  function reveal(link: HTMLElement, center = false) {
    const box = scroll.getBoundingClientRect();
    const row = link.getBoundingClientRect();
    const parent = link.closest(".dir-children")?.previousElementSibling;
    const occupied = parent && getComputedStyle(parent).position === "sticky" ? parent.getBoundingClientRect().height : 0;
    if (row.top < box.top + occupied || row.bottom > box.bottom || center) {
      scroll.scrollTop += row.top - box.top - Math.max(occupied, (box.height - row.height + occupied) / 2);
    }
  }
  function locate(focus = false) {
    const link = links.get(current);
    if (!link) return;
    const branch = link.closest(".dir-branch");
    if (branch) toggle(branch.querySelector("button")!, true);
    updateExpand();
    if (refs.contains(link)) scroll.scrollTop = 0;
    else if (link.closest(".dir-row")) {
      // A sticky section heading may be visible while its first method is far above it.
      const group = branch!.getBoundingClientRect();
      const box = scroll.getBoundingClientRect();
      if (focus || group.top < box.top || group.top > box.bottom - 110) scroll.scrollTop += group.top - box.top;
    } else reveal(link, focus);
    if (focus) link.focus({ preventScroll: true });
  }
  function displayMatches() {
    const query = input.value.trim();
    const searching = !!query || job !== "all";
    if (!tree.hidden) treeOffset = scroll.scrollTop;
    find("#dir-clear").hidden = !input.value;
    find("kbd").hidden = !!input.value;
    tree.hidden = refs.hidden = expand.hidden = searching;
    results.hidden = status.hidden = find("#dir-back").hidden = !searching;
    find("#dir-job").hidden = job === "all";
    find("#dir-job span").textContent = tasks[job];
    find("#dir-job").setAttribute("aria-label", "取消筛选：" + tasks[job]);
    filter.classList.toggle("applied", job !== "all");
    for (const b of all("[data-reader-job]")) b.setAttribute("aria-pressed", String(b.dataset.readerJob === job));
    const matches = searching ? searchDirectory(data, query, job) : [];
    find(".dir-empty").hidden = !searching || matches.length > 0;
    find(".dir-status span").textContent = matches.length + " 项结果";
    results.replaceChildren();
    for (const hit of matches) {
      const a = document.createElement("a");
      a.href = "#" + hit.id;
      if (hit.id === current) a.setAttribute("aria-current", "page");
      const title = document.createElement("span");
      title.textContent = hit.title;
      if (query) {
        const start = hit.title.toLowerCase().indexOf(query.toLowerCase());
        if (start >= 0) {
          const mark = document.createElement("mark");
          mark.textContent = hit.title.slice(start, start + query.length);
          title.replaceChildren(hit.title.slice(0, start), mark, hit.title.slice(start + query.length));
        }
      }
      const meta = document.createElement("small");
      meta.textContent = (hit.id.startsWith("TD-") ? hit.id + " · " : "") + hit.context;
      a.append(title, meta);
      results.append(a);
    }
    scroll.scrollTop = searching ? 0 : treeOffset;
  }
  function clear(target: "search" | "current" | "tree") {
    input.value = "";
    job = "all";
    showFilters(false);
    displayMatches();
    if (target === "current") locate(true);
    else (target === "tree" ? tree : input).focus({ preventScroll: true });
  }
  function click(event: MouseEvent) {
    const el = (event.target as Element).closest<HTMLElement>("button,a");
    if (!el) return;
    if (el instanceof HTMLAnchorElement) {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      showFilters(false);
      navigate(el.hash.slice(1));
    } else if (el === filter) showFilters(filters.hidden);
    else if (el.dataset.readerJob || el.id === "dir-job") {
      job = (el.dataset.readerJob ?? "all") as Task;
      showFilters(false);
      displayMatches();
      filter.focus({ preventScroll: true });
    } else if (el.id === "dir-clear") {
      input.value = "";
      displayMatches();
      input.focus({ preventScroll: true });
    } else if (el.id === "dir-reset") clear("search");
    else if (el.id === "dir-back") clear("tree");
    else if (el.id === "dir-locate") clear("current");
    else if (el === expand) {
      const open = branches.every(b => b.getAttribute("aria-expanded") === "false");
      for (const b of branches) toggle(b, open);
      updateExpand();
      scroll.scrollTop = 0;
    } else if (branches.includes(el as HTMLButtonElement)) {
      const before = el.getBoundingClientRect().top;
      toggle(el, el.getAttribute("aria-expanded") !== "true");
      updateExpand();
      if (el.getAttribute("aria-expanded") === "false") scroll.scrollTop += el.getBoundingClientRect().top - before;
      const first = el.closest(".dir-branch")!.querySelector<HTMLElement>(".dir-children a")!;
      if (el.getAttribute("aria-expanded") === "true" && first.getBoundingClientRect().bottom > scroll.getBoundingClientRect().bottom) reveal(el, true);
    }
  }
  function keydown(event: KeyboardEvent) {
    if (event.isComposing) return;
    if (event.key === "Escape" && (!filters.hidden || !results.hidden)) {
      event.stopPropagation();
      if (!filters.hidden) { showFilters(false); filter.focus(); }
      else clear("search");
      return;
    }
    if (event.target === input && event.key === "Enter" && !results.hidden) {
      results.querySelector("a")?.click();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const items = all<HTMLAnchorElement>(".dir-scroll a").filter(a => a.getClientRects().length);
    const index = items.indexOf(event.target as HTMLAnchorElement);
    if (index < 0 && event.target !== input) return;
    event.preventDefault();
    const next = items[index + (event.key === "ArrowDown" ? 1 : -1)];
    if (next) { reveal(next); next.focus({ preventScroll: true }); }
    else if (event.key === "ArrowUp") input.focus();
  }

  function shortcut(event: KeyboardEvent) {
    if (event.key === "Tab" && root.classList.contains("open")) {
      const controls = [menu, ...all("a, button, input").filter(el => el.getClientRects().length)];
      const index = controls.indexOf(document.activeElement as HTMLElement);
      if (index < 0 || (index === 0 && event.shiftKey) || (index === controls.length - 1 && !event.shiftKey)) {
        event.preventDefault();
        const next = index < 0 ? (event.shiftKey ? menu : input) : event.shiftKey ? controls.at(-1)! : menu;
        next.focus();
      }
      return;
    }
    if (event.key !== "/" || event.ctrlKey || event.altKey || event.metaKey || event.isComposing ||
        (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable]")) ||
        window.matchMedia("(max-width: 980px)").matches) return;
    event.preventDefault();
    if (getComputedStyle(root).visibility === "hidden") document.querySelector<HTMLButtonElement>(".nav-toggle")?.click();
    requestAnimationFrame(() => { input.focus(); input.select(); });
  }

  document.addEventListener("keydown", shortcut);
  root.addEventListener("click", click);
  root.addEventListener("keydown", keydown);
  input.addEventListener("input", displayMatches);
  return {
    sync(id: string, completed: string[]) {
      for (const [key, a] of links) {
        if (key === id) a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
        if (a.hasAttribute("data-page-id")) {
          a.classList.toggle("di-check", completed.includes(key));
          if (completed.includes(key)) a.title = "已读专题";
          else a.removeAttribute("title");
        }
      }
      if (id === current) return;
      current = id;
      for (const a of results.querySelectorAll("a")) {
        if (a.hash === "#" + id) a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
      }
      if (results.hidden) locate();
      else if (!results.querySelector("[aria-current]")) {
        input.value = "";
        job = "all";
        displayMatches();
        locate();
      }
    },
    drawer(open: boolean) {
      const main = document.querySelector("main.reader");
      main?.toggleAttribute("inert", open);
      if (open) root.focus({ preventScroll: true });
      else menu?.focus({ preventScroll: true });
    },
    opened() {
      if (results.hidden) locate();
      else {
        const active = results.querySelector<HTMLElement>("[aria-current]");
        if (active) reveal(active);
      }
    },
    destroy() {
      document.removeEventListener("keydown", shortcut);
      root.removeEventListener("click", click);
      root.removeEventListener("keydown", keydown);
      input.removeEventListener("input", displayMatches);
    },
  };
}
