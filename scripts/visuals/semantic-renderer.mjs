import assert from 'node:assert/strict';
import {wrapText} from './routing.mjs';

export const families = {
  compare: '同轴对照', matrix: '判定矩阵', sequence: '消息时序',
  state: '状态迁移', decision: '条件分流', boundary: '系统边界',
  trace: '证据剖面', annotation: '工件批注', timeline: '阶段路径',
  interval: '测量区间', metric: '指标构成', hierarchy: '结构树',
  cycle: '反馈闭环', quadrant: '定性象限', proportion: '比例构成',
};

export const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const palette = {
  teal: ['#14665d', '#e5f1ec'], plum: ['#704667', '#f3e9f0'],
  indigo: ['#334e91', '#e9edf9'], rust: ['#964033', '#f8e9e4'],
  blue: ['#226486', '#e6f0f7'],
};
const paper = '#fcfaf5';
const ink = '#192823';
const soft = '#4e5d54';
const rule = '#c7d2c9';
const dark = '#192923';
const W = 1280, M = 64, INNER = W - 2 * M;
const step = size => Math.ceil(size * 1.42);
const estimate = (str, size) => [...str].reduce((total, char) =>
  total + (/\s/u.test(char) ? 0.33 : /[\x21-\x7e]/.test(char) ? 0.62 : 1.04) * size, 0);
const lines = (value, width, size) => wrapText(value, width, size, estimate);
const totalHeight = (value, width, size) => lines(value, width, size).length * step(size);
const toneFor = (tone, accent) => tone === 'risk' || tone === 'fail' ? palette.rust
  : tone === 'good' ? palette.teal : [accent, '#f3f5ef'];
const num = n => Number(n.toFixed(2));

class Art {
  constructor(color) {
    this.parts = [];
    [this.accent, this.tint] = palette[color] ?? palette.teal;
  }

  add(markup) { this.parts.push(markup); }

  rect(x, y, w, h, fill, {stroke = 'none', radius = 0, dash = ''} = {}) {
    this.add('<rect x="' + num(x) + '" y="' + num(y) + '" width="' + num(w) + '" height="' +
      num(h) + '" rx="' + radius + '" fill="' + fill + '" stroke="' + stroke + '"' +
      (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>');
  }

  region(x,y,w,h,body) {
    this.add('<g data-region="'+[x,y,w,h].map(num).join(' ')+'">');
    body();
    this.add('</g>');
  }

  circle(x, y, radius, fill, stroke = 'none') {
    this.add('<circle cx="' + num(x) + '" cy="' + num(y) + '" r="' + radius + '" fill="' +
      fill + '" stroke="' + stroke + '" stroke-width="2"/>');
  }

  path(d, {stroke = this.accent, arrow = false, dash = '', width = 2.4} = {}) {
    this.add('<path d="' + d + '" fill="none" stroke="' + stroke + '" stroke-width="' +
      width + '" stroke-linejoin="round" stroke-linecap="round"' +
      (arrow ? ' marker-end="url(#arrow)"' : '') + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>');
  }

  line(x, y, x2, y2, props) {
    this.path('M' + num(x) + ' ' + num(y) + 'L' + num(x2) + ' ' + num(y2), props);
  }

  txt(x, y, value, {size = 24, fill = ink, weight = 500, center = false, mono = false} = {}) {
    this.add('<text x="' + num(x) + '" y="' + num(y) + '" font-size="' + size + '" font-weight="' +
      weight + '" fill="' + fill + '"' + (center ? ' text-anchor="middle"' : '') +
      (mono ? ' class="mono"' : '') + '>' + escape(value) + '</text>');
  }

  text(x, top, value, width, opts = {}) {
    const size = opts.size ?? 24;
    const wrapped = lines(value, width, size);
    wrapped.forEach((line, index) => this.txt(x, top + size + index * step(size), line, opts));
    return top + wrapped.length * step(size);
  }
}

function sheet(a, top, layout, grid) {
  const columns = layout.columns;
  assert.ok(columns.length >= 2 && columns.length <= 5 && layout.rows.length >= 2);
  const lead = grid ? 238 : 260;
  const w = (INNER - lead) / columns.length;
  const start = M + lead;
  const font = columns.length > 3 ? 21 : 23;
  const headH = Math.max(65, 24 + Math.max(...columns.map(x => totalHeight(x,w-34,24))));
  if (grid) a.rect(M,top,INNER,headH,dark,{radius:5});
  columns.forEach((column,index) => {
    const x = start + index*w;
    if (!grid) a.rect(x+4,top,w-8,headH-2,index%2 ? '#f0eee6' : a.tint);
    a.text(x+16,top+14,column,w-32,{size:24,weight:720,fill:grid?'#ffffff':a.accent});
  });
  let y = top + headH;
  for (const [rowIndex,row] of layout.rows.entries()) {
    assert.equal(row.length,columns.length+1,'Cell count does not match common comparison axes');
    const h = 28 + Math.max(totalHeight(row[0],lead-32,22),
      ...row.slice(1).map(cell => totalHeight(cell,w-32,font)));
    a.rect(M,y,INNER,h,grid ? rowIndex%2 ? '#f3f5ef' : '#ffffff' : paper);
    a.line(M,y,M+INNER,y,{stroke:rule,width:1});
    a.text(M+14,y+13,row[0],lead-30,{size:22,weight:730,fill:ink});
    row.slice(1).forEach((cell,i) => {
      const x = start+i*w;
      if (grid) a.line(x,y+1,x,y+h,{stroke:rule,width:1});
      const color = /^[×✕]/u.test(cell) ? palette.rust[0] : /^[✓✔]/u.test(cell) ? palette.teal[0] : ink;
      a.text(x+16,y+13,cell,w-32,{size:font,fill:color});
    });
    y += h;
  }
  a.line(M,y,M+INNER,y,{stroke:rule,width:1});
  return y;
}

function messageSequence(a, y, l) {
  const actors = l.actors;
  assert.ok(actors.length >= 2 && actors.length <= 6);
  const gutter = 24, blockWidth = (INNER - gutter*(actors.length-1))/actors.length;
  const x = i => M + blockWidth/2 + i*(blockWidth+gutter);
  const headH = Math.max(68, 22+Math.max(...actors.map(name=>totalHeight(name,blockWidth-18,24))));
  const available = (i,j) => i === j ? Math.min(blockWidth + 10, W - M - x(i)) : Math.abs(x(i)-x(j));
  const eventWidth = (i,j) => i === j ? blockWidth-24 : Math.max(136,available(i,j)-26);
  const units = l.events.map(([from,to,label,kind]) => {
    if (kind === 'phase') return {height:Math.max(52,totalHeight(label,INNER-42,21)+18),label,kind};
    assert.ok(Number.isInteger(from) && Number.isInteger(to) && actors[from] && actors[to],'Unknown sequence actor');
    return {height:Math.max(68,totalHeight(label,eventWidth(from,to),21)+27),from,to,label,kind};
  });
  const end = y + headH + 22 + units.reduce((h,row)=>h+row.height,0);
  a.rect(M,y,INNER,end-y+14,'#ffffff',{stroke:rule,radius:6});
  actors.forEach((name,i) => {
    a.rect(x(i)-blockWidth/2,y,blockWidth,headH,i===0?a.tint:'#edf1ec');
    a.text(x(i),y+12,name,blockWidth-20,{size:24,weight:730,center:true});
    a.line(x(i),y+headH,x(i),end,{stroke:'#a8b8ad',dash:'5 7',width:1.5});
  });
  let rowY = y + headH + 18;
  for (const event of units) {
    const {from,to,label,height,kind} = event;
    if (kind === 'phase') {
      a.rect(M+1,rowY,INNER-2,height-4,a.tint);
      a.text(M+18,rowY+9,label,INNER-36,{size:21,weight:730,fill:a.accent});
      rowY += height;
      continue;
    }
    const xa=x(from), xb=x(to), baseline=rowY+height-13;
    const stroke = ['fail','error-return'].includes(kind) ? palette.rust[0] : a.accent;
    if (from === to) {
      const sign = from === actors.length-1 ? -1 : 1;
      const mid = xa + sign * (blockWidth/2-11);
      a.path('M'+xa+' '+(baseline-12)+'H'+mid+'V'+baseline+'H'+xa,{stroke,arrow:true});
      a.text(xa + sign*(blockWidth/2-10),rowY,label,blockWidth-16,{size:21,center:true,fill:stroke});
    } else {
      a.text((xa+xb)/2,rowY,label,eventWidth(from,to),{size:21,center:true,fill:stroke,weight:610});
      if(kind==='fail'){
        const miss=xb+(xa<xb?-40:40);
        a.line(xa,baseline,miss,baseline,{stroke,dash:'6 5'});
        a.line(miss-7,baseline-7,miss+7,baseline+7,{stroke,width:3.2});
        a.line(miss-7,baseline+7,miss+7,baseline-7,{stroke,width:3.2});
      }else{
        a.line(xa,baseline,xb+(xa<xb?-6:6),baseline,{stroke,arrow:true,dash:['return','error-return'].includes(kind)?'7 6':kind==='async'?'3 5':''});
      }
    }
    rowY += height;
  }
  return end+14;
}

function transitions(a, y, l) {
  const states = new Map(l.states.map(([key,label,detail,tone])=>[key,{label,detail,tone}]));
  const column = 310;
  assert.ok(states.size === l.states.length && states.size >= 2 && l.transitions.length);
  const heads = [[M+15,'当前状态'],[M+column+30,'触发与条件'],[M+INNER-column+15,'到达状态']];
  for (const [x,name] of heads) a.text(x,y,name,column-20,{size:22,fill:a.accent,weight:740});
  y+=48;
  const drawState = (x,state,top,height) => {
    const [color,tint] = toneFor(state.tone,a.accent);
    a.rect(x+8,top+7,column-16,height-14,tint,{stroke:color,radius:22});
    const next=a.text(x+26,top+15,state.label,column-52,{size:25,weight:750,fill:color});
    if (state.detail) a.text(x+26,next+2,state.detail,column-52,{size:20,fill:ink});
  };
  for (const [from,to,guard,kind] of l.transitions) {
    const source = states.get(from), target = states.get(to);
    assert.ok(source && target,'Transition lacks a defined state');
    const centerW=INNER-2*column-64;
    const nodesH = Math.max(...[source,target].map(s=>totalHeight(s.label,column-52,25)+(s.detail?totalHeight(s.detail,column-52,20):0)));
    const h = Math.max(105,nodesH+42,totalHeight(guard,centerW,22)+65);
    a.line(M,y,M+INNER,y,{stroke:rule,width:1});
    drawState(M,source,y,h);
    drawState(M+INNER-column,target,y,h);
    const color=kind==='risk'?palette.rust[0]:a.accent;
    a.text(W/2,y+10,guard,centerW,{size:22,weight:640,center:true,fill:color});
    a.line(M+column+20,y+h-25,M+INNER-column-19,y+h-25,{stroke:color,arrow:true,dash:kind==='return'?'6 5':''});
    y+=h;
  }
  return y;
}

function decisions(a,y,l) {
  assert.ok(l.branches.length>=2 && l.branches.length<=6);
  const rootW=Math.min(INNER,660), rootX=(W-rootW)/2;
  const rootH=32+totalHeight(l.root[0],rootW-40,29)+totalHeight(l.root[1],rootW-40,21);
  a.rect(rootX,y,rootW,rootH,dark,{radius:8});
  const head=a.text(W/2,y+13,l.root[0],rootW-36,{size:29,center:true,weight:760,fill:'#ffffff'});
  a.text(W/2,head+2,l.root[1],rootW-42,{size:21,center:true,fill:'#d6e7db'});
  const count=l.branches.length;
  if(count>3){
    const x=M+43, labelWidth=385, actionX=M+labelWidth+34;
    a.path('M'+W/2+' '+(y+rootH)+'v18H'+x+'V'+(y+rootH+42));
    y+=rootH+38;
    for(const [cause,action,status] of l.branches){
      const h=26+Math.max(totalHeight(cause,labelWidth-90,23),totalHeight(action,W-M-actionX-44,24));
      const [color,tint]=toneFor(status,a.accent);
      a.line(x,y,x,y+h,{stroke:rule});
      a.circle(x,y+h/2,6,color);
      a.text(x+26,y+11,cause,labelWidth-90,{size:23,weight:700,fill:color});
      a.rect(actionX-12,y, W-M-actionX+12,h-3,tint,{radius:3});
      a.text(actionX+9,y+11,action,W-M-actionX-35,{size:24});
      y+=h+12;
    }
    return y;
  }
  const gap=24, width=(INNER-gap*(count-1))/count;
  const rail=y+rootH+37, top=rail+48;
  const h=44+Math.max(...l.branches.map(([cause,action])=>totalHeight(cause,width-37,24)+totalHeight(action,width-37,23)));
  a.line(W/2,y+rootH,W/2,rail,{stroke:a.accent});
  a.line(M+width/2,rail,W-M-width/2,rail,{stroke:a.accent});
  l.branches.forEach(([cause,action,status],i)=>{
    const x=M+i*(width+gap), [color,tint]=toneFor(status,a.accent);
    a.line(x+width/2,rail,x+width/2,top-5,{stroke:color,arrow:true});
    a.rect(x,top,width,h,tint,{stroke:color,radius:5});
    const t=a.text(x+18,top+14,cause,width-36,{size:24,weight:740,fill:color});
    a.text(x+18,t+10,action,width-36,{size:23});
  });
  return top+h;
}

function systems(a,y,l){
  const N=l.zones.length;
  assert.ok(N>=2&&N<=5);
  const gap=19, width=(INNER-gap*(N-1))/N;
  const sz=N>3?21:23;
  const pos=i=>M+i*(width+gap);
  const sizes=l.zones.map(([title,scope,objects])=>22+totalHeight(title,width-32,25)+totalHeight(scope,width-32,20)+35+
    objects.reduce((sum,[key,detail])=>sum+totalHeight(key,width-40,sz)+totalHeight(detail,width-40,20)+24,0));
  const h=Math.max(...sizes);
  l.zones.forEach(([title,scope,objects],i)=>{
    const x=pos(i), fill=i===0?'#f5f1e7':i%2?a.tint:'#f1f5ee', color=i===0?'#6a632e':a.accent;
    a.rect(x,y,width,h,fill,{stroke:color,radius:5,dash:i===0?'6 4':''});
    let next=a.text(x+16,y+10,title,width-32,{size:25,weight:760,fill:color});
    next=a.text(x+16,next+2,scope,width-32,{size:20,fill:soft})+18;
    for(const [key,detail] of objects){
      a.line(x+16,next,x+width-16,next,{stroke:rule,width:1});
      next=a.text(x+18,next+6,key,width-37,{size:sz,weight:740});
      next=a.text(x+18,next+1,detail,width-37,{size:20,fill:soft})+12;
    }
  });
  let band=y+h+20;
  for (const [from,to,label] of l.links??[]) {
    assert.ok(l.zones[from]&&l.zones[to]&&from!==to,'Cross-boundary link lacks endpoints');
    const lineH=12+totalHeight(label,INNER-430,22);
    const t=a.text(M+8,band,l.zones[from][0],205,{size:21,fill:a.accent,weight:700});
    a.line(M+218,band+17,M+250,band+17,{arrow:true});
    const d=a.text(M+262,band,l.zones[to][0],151,{size:21,fill:a.accent,weight:700});
    const last=a.text(M+422,band,label,INNER-422,{size:22});
    band=Math.max(band+lineH,t+8,d+8,last+8);
  }
  return band;
}

function evidence(a,y,l){
  assert.ok(l.observations.length>=2 && l.observations.length<=7);
  const shared=a.text(M,y,l.case,INNER,{size:24,weight:720,fill:a.accent});
  y=shared+18;
  const start=y+22;
  for(const [label,detail,status,tone] of l.observations){
    const [color,tint]=toneFor(tone,a.accent);
    const h=26+Math.max(totalHeight(label,210,24),totalHeight(detail,566,23),totalHeight(status,INNER-894,22));
    a.region(M+20,y,INNER-20,h,()=>{
      a.rect(M+20,y,INNER-20,h,tint,{radius:4});
      a.text(M+43,y+9,label,210,{size:24,weight:740,fill:color});
      a.text(M+268,y+9,detail,566,{size:23});
      a.line(M+850,y+12,M+850,y+h-10,{stroke:rule,width:1.2});
      a.text(M+872,y+9,status,INNER-894,{size:22,weight:680,fill:color});
    });
    a.circle(M+9,y+22,6,color);
    y+=h+15;
  }
  a.line(M+9,start,M+9,y-40,{stroke:rule,width:1});
  return y;
}

function document(a,y,l){
  const left=570, right=INNER-left-56, to=M+left+56;
  assert.ok(l.records.length>=2 && l.records.length<=8);
  const head=31+totalHeight(l.artifact,left-38,25);
  const records=l.records.map(([key,value,check,tone])=>({key,value,check,tone,
    h:25+Math.max(totalHeight(key,left-42,22)+totalHeight(value,left-42,24),totalHeight(check,right-8,22))}));
  const total=head+20+records.reduce((acc,r)=>acc+r.h,0);
  a.rect(M,y,left,total,dark,{radius:5});
  a.text(M+19,y+11,l.artifact,left-38,{size:25,weight:720,fill:'#ffffff'});
  y+=head;
  for(const {key,value,check,tone,h} of records){
    const [color]=toneFor(tone,a.accent);
    a.line(M+17,y,M+left-17,y,{stroke:'#627b70',width:1});
    const valueTop=a.text(M+19,y+8,key,left-42,{size:22,fill:'#a5d5cb',mono:/[_.{}]/.test(key)});
    a.text(M+19,valueTop+1,value,left-42,{size:24,weight:650,fill:'#fcfaf5'});
    a.line(M+left+4,y+24,to-10,y+24,{stroke:color,width:2});
    a.circle(to-8,y+24,3,color);
    a.text(to+4,y+9,check,right-8,{size:22,fill:tone==='risk'?color:ink});
    y+=h;
  }
  return y+20;
}

function pathway(a,y,l) {
  assert.ok(l.stops.length>=2);
  if(l.axis) y=a.text(M,y,l.axis,INNER,{size:20,fill:soft})+15;
  if(l.stops.length<=4){
    const gap=18,w=(INNER-gap*(l.stops.length-1))/l.stops.length;
    const x=i=>M+i*(w+gap);
    const labelsH=Math.max(...l.stops.map(([label])=>totalHeight(label,w-14,21)));
    const ruleY=y+labelsH+20;
    a.line(x(0)+11,ruleY,x(l.stops.length-1)+11,ruleY,{stroke:rule,width:2.8});
    let last=ruleY;
    l.stops.forEach(([label,title,detail,tone],i)=>{
      const [color]=toneFor(tone,a.accent);
      a.text(x(i),y,label,w-13,{size:21,weight:650,fill:color});
      a.circle(x(i)+11,ruleY,8,paper,color);
      const next=a.text(x(i),ruleY+22,title,w-15,{size:26,weight:740});
      last=Math.max(last,a.text(x(i),next+8,detail,w-17,{size:22,fill:soft}));
    });
    return last;
  }
  for(const [index,[label,title,detail,tone]] of l.stops.entries()){
    const [color]=toneFor(tone,a.accent);
    const h=24+Math.max(totalHeight(label,186,21),totalHeight(title,312,25),totalHeight(detail,INNER-608,22));
    a.rect(M+200,y,INNER-200,h,index%2?'#eef3ee':'#ffffff');
    a.line(M+202,y,M+202,y+h,{stroke:rule,width:2});
    a.circle(M+202,y+22,6,paper,color);
    a.text(M,y+7,label,186,{size:21,fill:color,weight:680});
    a.text(M+229,y+7,title,312,{size:25,weight:750});
    a.text(M+581,y+7,detail,INNER-608,{size:22,fill:soft});
    y+=h+10;
  }
  return y;
}

function timing(a,y,l){
  assert.ok(l.ticks.length>=2 && l.ticks.length<=8);
  if(l.axis) y=a.text(M,y,l.axis,INNER,{size:20,fill:soft})+18;
  const offset=324, width=INNER-offset-56, tickStep=width/(l.ticks.length-1);
  const tickX=i=>M+offset+i*tickStep;
  const tickW=Math.min(180,Math.max(68,tickStep-12));
  const tickH=Math.max(...l.ticks.map(s=>totalHeight(s,tickW,21)));
  l.ticks.forEach((name,i)=>a.text(tickX(i),y,name,tickW,{size:21,fill:a.accent,weight:710,center:true}));
  const top=y+tickH+16;
  const rows=l.spans.map(([from,end,label,tone])=>({from,end,label,tone,h:Math.max(65,totalHeight(label,270,23)+24)}));
  const bottom=top+rows.reduce((acc,r)=>acc+r.h,0)+8;
  l.ticks.forEach((_,i)=>a.line(tickX(i),top,tickX(i),bottom,{stroke:rule,dash:'4 5',width:1.2}));
  y=top+2;
  for(const {from,end,label,tone,h} of rows){
    assert.ok(l.ticks[from]&&l.ticks[end]&&end>from,'Invalid measurement endpoints');
    const color=tone==='risk'?palette.rust[0]:tone==='secondary'?'#566f87':a.accent;
    a.text(M,y+8,label,270,{size:23,weight:700,fill:color});
    const center=y+h/2;
    a.line(tickX(from),center,tickX(end),center,{stroke:color,width:6});
    a.line(tickX(from),center-10,tickX(from),center+10,{stroke:color,width:2});
    a.line(tickX(end),center-10,tickX(end),center+10,{stroke:color,width:2});
    y+=h;
  }
  return bottom;
}

function fraction(a,y,l) {
  const left=486,right=INNER-left-60, tx=M+left+54;
  const topH=totalHeight(l.numerator,left-60,29), bottomH=totalHeight(l.denominator,left-60,29);
  const h=Math.max(200,55+topH+bottomH);
  a.rect(M,y,left,h,a.tint,{radius:4});
  const fy=y+(h-topH-bottomH)/2;
  a.text(M+left/2,fy-6,l.numerator,left-60,{center:true,size:29,weight:750,fill:a.accent});
  a.line(M+36,fy+topH+1,M+left-36,fy+topH+1,{width:2.8});
  a.text(M+left/2,fy+topH+13,l.denominator,left-60,{center:true,size:29,weight:740});
  let next=y;
  for(const [label,detail] of l.checks){
    a.line(tx,next,tx+right,next,{stroke:rule,width:1});
    next=a.text(tx+4,next+7,label,right-7,{size:23,weight:730,fill:a.accent});
    next=a.text(tx+4,next+1,detail,right-7,{size:22})+13;
  }
  return Math.max(next,y+h);
}

function tree(a,y,l) {
  const number=l.groups.length;
  assert.ok(number>=2&&number<=5);
  const headW=630, gap=24, w=(INNER-gap*(number-1))/number;
  const top=a.text(W/2,y,l.root[0],headW,{size:33,center:true,weight:760,fill:a.accent});
  const h=a.text(W/2,top+4,l.root[1],headW,{size:21,center:true,fill:soft});
  const rail=h+28;
  a.line(W/2,h+6,W/2,rail);
  a.line(M+w/2,rail,W-M-w/2,rail);
  let last=rail;
  l.groups.forEach(([label,children],i)=>{
    const x=M+i*(w+gap), mid=x+w/2;
    a.line(mid,rail,mid,rail+22);
    const bh=19+totalHeight(label,w-24,25);
    a.rect(x,rail+22,w,bh,a.tint);
    a.text(x+13,rail+24,label,w-25,{size:25,weight:750,fill:a.accent});
    let top=rail+bh+31;
    children.forEach(([title,detail])=>{
      a.line(x+8,top+4,x+8,top+20,{stroke:a.accent,width:3});
      top=a.text(x+23,top,title,w-31,{size:22,weight:740});
      top=a.text(x+23,top+2,detail,w-33,{size:21,fill:soft})+13;
    });
    last=Math.max(last,top);
  });
  return last;
}

function feedback(a,y,l){
  const count=l.steps.length;
  assert.ok(count>=3&&count<=6);
  const width=count===6?260:284;
  const hs=l.steps.map(([label,detail])=>21+totalHeight(label,width-30,24)+totalHeight(detail,width-30,20));
  const h=Math.max(106,...hs), ry=h/2+103, rx=385, center=y+ry+h/2+10;
  const pts=l.steps.map((_,i)=>{
    const t=-Math.PI/2+i*2*Math.PI/count;
    return [W/2+rx*Math.cos(t),center+ry*Math.sin(t)];
  });
  pts.forEach(([x,top],i)=>{
    const [nx,ny]=pts[(i+1)%count],dx=nx-x,dy=ny-top;
    const scale=Math.min((width/2+9)/Math.max(1,Math.abs(dx)),(h/2+9)/Math.max(1,Math.abs(dy)));
    a.line(x+dx*scale,top+dy*scale,nx-dx*scale,ny-dy*scale,{arrow:true,dash:i===count-1?'7 5':''});
  });
  pts.forEach(([x,t],i)=>{
    const [label,detail]=l.steps[i];
    a.rect(x-width/2,t-h/2,width,h,i===0?a.tint:'#edf3ec',{stroke:i===0?a.accent:rule,radius:6});
    const tx=x-width/2+15;
    const next=a.text(tx,t-h/2+6,label,width-30,{size:24,weight:740,fill:a.accent});
    a.text(tx,next+1,detail,width-30,{size:20});
  });
  return a.text(M,center+ry+h/2+28,l.return,INNER,{size:22,weight:680,fill:a.accent});
}

function quadrants(a,y,l) {
  assert.equal(l.quadrants.length,4);
  const x=M+104,w=INNER-104, half=w/2, t=y+44;
  const h=46+Math.max(...l.quadrants.map(([label,detail])=>totalHeight(label,half-50,27)+totalHeight(detail,half-50,22)));
  a.text(M,y,l.axes[1],INNER,{size:21,weight:690,fill:a.accent});
  l.quadrants.forEach(([label,detail],i)=>{
    const px=x+(i%2)*half, py=t+Math.floor(i/2)*h;
    a.rect(px,py,half-2,h-2,[a.tint,'#e8f1e6','#f5f2e7','#edf1f4'][i]);
    const next=a.text(px+21,py+12,label,half-44,{size:27,weight:750});
    a.text(px+21,next+8,detail,half-46,{size:22,fill:soft});
  });
  a.line(x-20,t+2*h,x-20,t-4,{arrow:true});
  a.line(x-20,t+2*h+12,x+w,t+2*h+12,{arrow:true});
  return a.text(x,t+2*h+24,l.axes[0],w,{size:21,weight:690,fill:a.accent});
}

function shares(a,y,l) {
  const segments=l.segments, colors=['#14665d','#3e7194','#4f5b93','#79516e','#a66542'];
  assert.ok(segments.length>=2 && segments.every(([,v])=>typeof v==='number' && v>0));
  assert.ok(Math.abs(segments.reduce((s,[,v])=>s+v,0)-100)<1e-9,'Percent illustration must account for 100%');
  let cursor=M;
  segments.forEach(([,percent],i)=>{
    const w=percent/100*INNER;
    a.rect(cursor,y,w,84,colors[i%colors.length]);
    if(w>=49) a.text(cursor+w/2,y+22,percent+'%',w-5,{center:true,size:w<79?20:26,weight:740,fill:'#ffffff'});
    cursor+=w;
  });
  const gap=28,w=(INNER-gap)/2;
  let t=y+116,last=t;
  segments.forEach(([name,v],i)=>{
    const x=M+(i%2)*(w+gap);
    if(i%2===0) t=last;
    a.circle(x+8,t+18,7,colors[i%colors.length]);
    last=Math.max(last,a.text(x+28,t,name+'  '+v+'%',w-30,{size:23,weight:650})+19);
  });
  return a.text(M,last+3,l.total_note,INNER,{size:21,fill:soft});
}

const layout = {
  compare:(a,y,l)=>sheet(a,y,l,false), matrix:(a,y,l)=>sheet(a,y,l,true),
  sequence:messageSequence,state:transitions,decision:decisions,boundary:systems,trace:evidence,
  annotation:document,timeline:pathway,interval:timing,metric:fraction,hierarchy:tree,
  cycle:feedback,quadrant:quadrants,proportion:shares,
};

export function render(design) {
  assert.ok(families[design.family] && typeof design.title==='string' && typeof design.inference==='string',
    'Unknown visual form, or missing title and inference');
  const art=new Art(design.color);
  const header=art.text(M,54,design.title,INNER,{size:43,weight:780});
  art.line(M,header+18,M+INNER,header+18,{stroke:rule,width:1.35});
  art.rect(M,header+16,74,4,art.accent);
  let bottom=layout[design.family](art,header+49,design.layout);
  if(design.note){
    art.line(M,bottom+24,M+INNER,bottom+24,{stroke:rule,width:1});
    bottom=art.text(M,bottom+35,design.note,INNER,{size:20,fill:soft});
  }
  const H=Math.ceil(bottom+53);
  assert.ok(H>280 && H<3000,'Artwork is either empty or too dense');
  const metadata=escape(JSON.stringify({id:design.id,family:design.family,citations:design.citations}));
  const defs='<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="context-stroke"/></marker></defs>';
  return '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+
    '" viewBox="0 0 '+W+' '+H+'" role="img" aria-labelledby="title desc" data-diagram-family="'+design.family+
    '">\n<title id="title">'+escape(design.title)+'</title><desc id="desc">'+escape(design.inference+(design.note?' '+design.note:''))+
    '</desc><metadata>'+metadata+'</metadata><style>text{font-family:"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",Arial,sans-serif}.mono{font-family:"SFMono-Regular","Noto Sans Mono",Consolas,monospace}</style>'+
    defs+'<rect width="'+W+'" height="'+H+'" fill="'+paper+'"/>\n'+art.parts.join('\n')+'\n</svg>\n';
}
