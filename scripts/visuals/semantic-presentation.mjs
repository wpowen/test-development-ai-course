/** Generate an accessible reading view from the same reviewed drawings. */
export function textRows(spec) {
  const l=spec.layout;
  switch(spec.family){
    case 'compare': case 'matrix':
      return l.rows.map(([key,...values])=>[key,...values.map((v,i)=>l.columns[i]+'：'+v)]);
    case 'sequence':
      return l.events.map(([from,to,label,kind])=>[kind==='phase'?label:l.actors[from]+' → '+l.actors[to],
        ...(kind==='phase'?[]:[label])]);
    case 'state': {
      const state=new Map(l.states.map(([id,label])=>[id,label]));
      return l.transitions.map(([from,to,guard])=>[state.get(from)+' → '+state.get(to),guard]);
    }
    case 'decision':
      return [l.root,...l.branches.map(([condition,result])=>[condition,result])];
    case 'boundary':
      return [...l.zones.map(([title,scope,objects])=>[title,scope,...objects.map(([k,v])=>k+'：'+v)]),
        ...(l.links??[]).map(([from,to,note])=>[l.zones[from][0]+' → '+l.zones[to][0],note])];
    case 'trace':
      return [[l.case],...l.observations.map(([label,detail,result])=>[label,detail,result])];
    case 'annotation':
      return [[l.artifact],...l.records.map(([field,value,explanation])=>[field,value,explanation])];
    case 'timeline':
      return [[l.axis],...l.stops.map(([when,topic,detail])=>[when,topic,detail])];
    case 'interval':
      return [[l.axis],...l.spans.map(([from,to,label])=>[label,l.ticks[from]+' → '+l.ticks[to]])];
    case 'metric':
      return [['分子和分母',l.numerator+' ÷ '+l.denominator],...l.checks];
    case 'hierarchy':
      return [l.root,...l.groups.map(([group,items])=>[group,...items.map(([k,v])=>k+'：'+v)])];
    case 'cycle':
      return [...l.steps,[l.return]];
    case 'quadrant':
      return [l.axes,...l.quadrants];
    case 'proportion':
      return [[l.total_note],...l.segments.map(([label,value])=>[label,value+'%'])];
    default: throw new Error('Missing text equivalent for '+spec.family);
  }
}
const orderedFamilies = new Set(['sequence', 'timeline', 'cycle']);

export function presentationSource(visuals, designs) {
  const entries = visuals.filter(row => row.public && (row.kind === 'module' || row.primary_page_ids.length))
    .sort((a, b) => a.path < b.path ? -1 : Number(a.path > b.path))
    .map(row => {
      const spec = designs.get(row.id);
      return [row.path, {
        title: spec.title,
        question: spec.question,
        inference: spec.inference,
        note: spec.note ?? '',
        sha256: row.sha256,
        family: spec.family,
        ordered: orderedFamilies.has(spec.family),
        rows: textRows(spec).map(parts => parts.filter(Boolean)).filter(parts => parts.length),
      }];
    });
  return `// Generated from the reviewed course diagram designs by scripts/visuals/semantic-presentation.mjs.
export type DiagramPresentation = {
  title: string;
  question: string;
  inference: string;
  note: string;
  sha256: string;
  family: string;
  ordered: boolean;
  rows: string[][];
};

export const semanticDiagrams: Record<string, DiagramPresentation> = {
${entries.map(([path, diagram]) => '  ' + JSON.stringify(path) + ': ' + JSON.stringify(diagram) + ',').join('\n')}
};
`;
}
