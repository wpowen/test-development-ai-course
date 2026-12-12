import { createElement as h } from "react";
import type { MouseEvent } from "react";

// Also serialized into the static reader. Keep this function free of closure state.
export async function copyPlanCommand(button: HTMLButtonElement) {
  const block = button.closest(".command-wrap")!.querySelector("code")!;
  const label = button.getAttribute("aria-label")!;
  try {
    await navigator.clipboard.writeText(block.textContent || "");
    button.textContent = "已复制";
  } catch {
    const range = document.createRange();
    range.selectNodeContents(block);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    button.textContent = "已选中，请手动复制";
  }
  window.setTimeout(() => { button.textContent = label; }, 3000);
}

export function PlanCommand({ code, label = "复制命令" }: { code: string; label?: string }) {
  return h("div", { className: "command-wrap" },
    h("button", { type: "button", "aria-label": label, "aria-live": "polite", "data-plan-copy": "",
      onClick: (event: MouseEvent<HTMLButtonElement>) => copyPlanCommand(event.currentTarget) }, label),
    h("pre", { tabIndex: 0, className: "plan-command" }, h("code", null, code)));
}
