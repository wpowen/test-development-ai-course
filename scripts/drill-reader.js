const menu = document.querySelector("#menu");
const contents = document.querySelector("nav");
const main = document.querySelector("main");
const bar = document.querySelector("header");
const anchors = Array.from(contents.querySelectorAll("a"));
const headings = anchors.map(link => document.getElementById(link.hash.slice(1)));
function toggleMenu(open) {
  document.body.classList.toggle("menu", open);
  menu.setAttribute("aria-expanded", String(open));
  main.inert = open;
  if (open) (contents.querySelector("[aria-current]") || anchors[0]).focus();
}
menu.onclick = () => toggleMenu(!document.body.classList.contains("menu"));
contents.onclick = event => {
  const link = event.target.closest("a");
  if (!link) return;
  toggleMenu(false);
  document.getElementById(link.hash.slice(1)).focus({preventScroll:true});
};
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && document.body.classList.contains("menu")) {
    toggleMenu(false); menu.focus();
  }
});
document.addEventListener("click", e => {
  if (document.body.classList.contains("menu") && !contents.contains(e.target) && !menu.contains(e.target)) toggleMenu(false);
});
matchMedia("(min-width:901px)").addEventListener("change", () => toggleMenu(false));
new ResizeObserver(() => document.documentElement.style.setProperty("--bar", bar.offsetHeight + "px")).observe(bar);
let previous;
function follow() {
  let i = 0;
  for (let j=0;j<headings.length;j++) if (headings[j].getBoundingClientRect().top <= bar.offsetHeight+36) i=j;
  if (i === previous) return;
  previous=i;
  anchors.forEach((link,j) => j===i?link.setAttribute("aria-current","location"):link.removeAttribute("aria-current"));
  const active = anchors[i];
  if (active.offsetTop < contents.scrollTop || active.offsetTop + active.offsetHeight > contents.scrollTop + contents.clientHeight) {
    contents.scrollTop = active.offsetTop - contents.clientHeight/2;
  }
}
window.addEventListener("scroll",follow,{passive:true});
follow();
for(const button of document.querySelectorAll("[data-copy]")){
  button.onclick=async()=>{
    const code=button.closest(".box").querySelector("code");
    try {await navigator.clipboard.writeText(code.textContent);button.textContent="已复制"}
    catch {
      const range=document.createRange();range.selectNodeContents(code);
      const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);
      button.textContent="已选中，请手动复制";
    }
    setTimeout(()=>button.textContent="复制命令",2800);
  }
}
const cases=Array.from(document.querySelectorAll(".case"));
const input=document.querySelector("#find");
const info=document.querySelector("#case-info");
function find() {
  const query=input.value.trim().toLowerCase();
  let found=0;
  for(const item of cases){
    item.hidden=!item.textContent.toLowerCase().includes(query);
    if (!item.hidden) found++;
    if (query && !item.hidden) item.open=true;
  }
  info.textContent=found+" / "+cases.length+" 条用例";
}
input.oninput=find;find();
document.querySelector("#expand").onclick=()=>cases.forEach(el=>{if(!el.hidden)el.open=true});
document.querySelector("#shrink").onclick=()=>cases.forEach(el=>el.open=false);
let folded;
window.addEventListener("beforeprint",()=>{
  folded=cases.map(el=>[el.hidden,el.open]);
  cases.forEach(el=>{el.hidden=false;el.open=true});
});
window.addEventListener("afterprint",()=>{
  if (folded) cases.forEach((el,i)=>{[el.hidden,el.open]=folded[i]});
});
const diagram=document.querySelector("#diagram");
const zoomArea=diagram.querySelector(".zoom-scroll");
document.querySelector("#zoom").onclick=()=>{
  zoomArea.replaceChildren(document.querySelector(".figure .plot-wide").cloneNode(true));
  diagram.showModal();
  zoomArea.scrollLeft=0;
};
document.querySelector("#print").onclick=()=>window.print();
