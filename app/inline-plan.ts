import { copyPlanCommand } from "./plan-command.ts";

// Also embedded in the static reader. Only import the article, never its page shell or scripts.
export async function mountPlan(host: HTMLElement, copy: typeof copyPlanCommand, refresh?: () => void) {
  if (host.shadowRoot || host.getAttribute("aria-busy") === "true") return;
  const url = host.dataset.plan!;
  host.setAttribute("aria-busy", "true");
  try {
    const response = await fetch(url);
    if (!response.ok) throw Error(String(response.status));
    const doc = new DOMParser().parseFromString(await response.text(), "text/html");
    if (!host.isConnected) return;
    const main = doc.querySelector("main");
    const css = doc.querySelector("style");
    if (!main || !css || !main.querySelector("h2")) throw Error("缺少正文");
    main.querySelectorAll("script").forEach(el => el.remove());
    const recovery = url.endsWith("TD-PS10.html");
    if (recovery) {
      main.querySelector("h1")?.remove();
      const first = main.querySelector("article")!;
      const title = doc.createElement("h2");
      title.textContent = "带压恢复演练";
      first.prepend(title);
      const dialog = doc.querySelector("dialog")!;
      const panel = dialog.querySelector<HTMLElement>(".window")!;
      const scale = dialog.querySelector<HTMLButtonElement>("#scale")!;
      scale.onclick = () => {
        const expanded = dialog.classList.toggle("expanded");
        scale.textContent = expanded ? "适合屏幕" : "放大细看";
        scale.setAttribute("aria-pressed", String(expanded));
      };
      dialog.querySelector<HTMLButtonElement>("#close")!.onclick = () => dialog.close();
      main.querySelectorAll<HTMLButtonElement>("figure button").forEach(button => {
        button.onclick = () => {
          panel.replaceChildren(button.querySelector("svg")!.cloneNode(true));
          dialog.showModal();
          panel.scrollTo(0, 0);
        };
      });
      main.append(dialog);
      main.querySelectorAll("pre").forEach(pre => {
        const bar = doc.createElement("div");
        bar.className = "tool";
        const button = doc.createElement("button");
        bar.append("终端命令", button);
        pre.before(bar);
        button.onclick = () => copy(button);
        button.setAttribute("aria-label", "复制命令");
        button.textContent = "复制命令";
        const wrap = doc.createElement("div");
        wrap.className = "command-wrap";
        bar.before(wrap);
        wrap.append(bar, pre);
      });
    } else {
      // The method already supplies the diagram, environment, criteria and field script.
      main.querySelectorAll(".kicker,h1,.lead,.jump,.figure,#prepare,#focus,footer").forEach(el => el.remove());
      main.querySelector("#design .split")?.classList.remove("split");
      main.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach(button => {
        button.closest(".box")!.classList.add("command-wrap");
        button.setAttribute("aria-label", "复制命令");
        button.onclick = () => copy(button);
      });
      const input = main.querySelector<HTMLInputElement>("#find")!;
      const cases = Array.from(main.querySelectorAll<HTMLDetailsElement>(".case"));
      const expand = (open: boolean) => cases.forEach(el => { if (!el.hidden) el.open = open; });
      main.querySelector<HTMLButtonElement>("#expand")!.onclick = () => expand(true);
      main.querySelector<HTMLButtonElement>("#shrink")!.onclick = () => expand(false);
      const filter = () => {
        const q = input.value.trim().toLowerCase();
        for (const el of cases) el.hidden = !el.textContent!.toLowerCase().includes(q);
        if (q) expand(true);
        main.querySelector("#case-info")!.textContent = cases.filter(el => !el.hidden).length + " / " + cases.length + " 条用例";
      };
      input.oninput = filter;
      filter();
    }
    // Keep styles isolated, but expose headings to the reader's own section navigation.
    css.textContent = css.textContent!.replaceAll(":root", ":host") +
      ":host{display:block;min-width:0}main{padding:0;margin:0;color:var(--ink);line-height:1.8;overflow-wrap:anywhere}" +
      "main article{margin:16px 0;padding:10px 0;border:0}main>section{padding-top:0;margin-top:24px}" +
      "main .guide{display:block}.route{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:10px}.route li:not(:last-child)::after{display:none}";
    const headings = doc.createDocumentFragment();
    main.querySelectorAll("h2").forEach((h, i) => {
      const slot = doc.createElement("slot");
      slot.name = "part-" + i;
      const key = h.closest("article,section")?.id || slot.name;
      h.replaceWith(slot);
      h.slot = slot.name;
      h.id = "detail-" + key;
      headings.append(h);
    });
    host.replaceChildren(headings);
    host.attachShadow({mode:"open"}).append(css, main);
    host.closest(".topic-article")?.querySelectorAll<HTMLButtonElement>("[data-detail]").forEach(button => {
      button.disabled = false;
      button.onclick = () => document.getElementById("detail-" + button.dataset.detail)?.scrollIntoView({block:"start"});
    });
    refresh?.();
  } catch {
    if (!host.isConnected) return;
    const retry = document.createElement("button");
    retry.textContent = "重新加载正文";
    retry.onclick = () => mountPlan(host, copy, refresh);
    host.replaceChildren("完整方案暂时无法加载。", retry);
  } finally {
    host.removeAttribute("aria-busy");
  }
}

export function attachPlan(host: HTMLElement | null) {
  if (host) void mountPlan(host, copyPlanCommand);
}
