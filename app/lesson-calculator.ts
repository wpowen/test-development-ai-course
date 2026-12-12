import { exercises, recalculate } from "../content/rfc-blueprints/calculation.ts";

// Both readers use this element. Only the fixed form markup is HTML.
if (typeof window !== "undefined" && !customElements.get("lesson-calculator")) {
  customElements.define("lesson-calculator", class extends HTMLElement {
    connectedCallback() {
      const id = this.getAttribute("page-id")!;
      const exercise = exercises[id];
      this.innerHTML = `
        <div class="calc-heading"><strong>动手复算</strong><small>只判断这一项</small></div>
        <p></p>
        <div class="calc-controls">
          <label><span></span><input type="number" min="0" step="1" inputmode="numeric"></label>
          <div><button type="button" data-alternate></button><button type="button" data-reset>还原</button></div>
        </div>
        <output aria-live="polite"><b></b><span></span></output>`;
      const input = this.querySelector("input")!;
      const result = this.querySelector("output")!;
      const alternate = this.querySelector("button[data-alternate]") as HTMLButtonElement;
      this.querySelector("p")!.textContent = exercise.context;
      this.querySelector("label span")!.textContent = exercise.label;
      input.max = String(exercise.max);
      alternate.textContent = "试试 " + exercise.alternate;
      const update = () => {
        const { decision, result: detail } = recalculate(id, input.value);
        result.dataset.decision = decision;
        result.querySelector("b")!.textContent = decision;
        result.querySelector("span")!.textContent = detail;
      };
      const setValue = (value: number) => { input.value = String(value); update(); };
      input.oninput = update;
      alternate.onclick = () => setValue(exercise.alternate);
      (this.querySelector("button[data-reset]") as HTMLButtonElement).onclick = () => setValue(exercise.initial);
      setValue(exercise.initial);
    }
  });
}
