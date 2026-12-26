// A deliberately conservative source-range editor. Never serialize the full document.
const VOID = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const RAW = new Set('script style textarea title xmp iframe noembed noframes plaintext'.split(' '));
const BLOCK = new Set('p h1 h2 h3 h4 h5 h6 li blockquote td th figcaption div dt dd'.split(' '));
const INLINE = new Set('a abbr b bdi bdo br cite code del em i ins kbd mark q s samp small span strong sub sup time u var wbr'.split(' '));
const PROTECTED = new Set('head script style template noscript pre code math svg canvas iframe object embed form button input select option textarea video audio picture img details summary'.split(' '));
const PROTECT_CLASS = /(?:^|\s)(?:simulation|simulazione|simulator|widget|interactive|interactive-demo|interactive-widget|interactive-simulation|sim-container|controls|chart|plot|graph|grafico|animation|animazione|katex|mathjax)(?:\s|$)/i;
const ATTR_PROTECT = /\s(?:data-(?:studio-protect|no-edit)|contenteditable\s*=\s*(?:"false"|'false'|false)|on[a-z]+\s*=)/i;
const CLASS = /\sclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;
export const escapeHTML = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
export const escapeAttr = s => escapeHTML(s).replace(/"/g,'&quot;').replace(/'/g,'&#39;');
export function decodeHTML(s) { const t=document.createElement('textarea'); t.innerHTML=s.replace(/</g,'&lt;'); return t.value; }
function tagEnd(s,i){let q='';for(let j=i;j<s.length;j++){let c=s[j];if(q){if(c===q)q='';}else if(c==='"'||c==="'")q=c;else if(c==='>')return j+1;}return -1;}
export function scan(source){
  const nodes=[],texts=[],stack=[];let i=0;
  const addText=(start,end)=>{if(end>start)texts.push({start,end,parent:stack.at(-1)||null});};
  while(i<source.length){
    const at=source.indexOf('<',i);if(at<0){addText(i,source.length);break;}addText(i,at);i=at;
    if(source.startsWith('<!--',i)){let end=source.indexOf('-->',i+4);i=end<0?source.length:end+3;continue;}
    if(source.startsWith('<![CDATA[',i)){let end=source.indexOf(']]>',i+9);i=end<0?source.length:end+3;continue;}
    if(/^<[!?]/.test(source.slice(i,i+2))){let end=tagEnd(source,i+2);i=end<0?source.length:end;continue;}
    const m=/^<(\/)?([a-zA-Z][a-zA-Z0-9:_-]*)(?=[\s/>])/.exec(source.slice(i));
    if(!m){addText(i,i+1);i++;continue;}
    const end=tagEnd(source,i+m[0].length);if(end<0)break;
    const tag=m[2].toLowerCase();
    if(m[1]){let k=stack.length-1;while(k>=0&&stack[k].tag!==tag)k--;if(k>=0){const n=stack[k];n.closeStart=i;n.end=end;n.closed=true;for(let j=k+1;j<stack.length;j++)stack[j].invalid=true;stack.length=k;}i=end;continue;}
    const open=source.slice(i,end),parent=stack.at(-1)||null, cls=CLASS.exec(open);
    const foreign=tag==='svg'||tag==='math'||parent?.foreign;
    const self=VOID.has(tag)||(foreign&&/\/\s*>$/.test(open));
    const n={tag,start:i,openEnd:end,closeStart:end,end,closed:self,parent,children:[],foreign:!!foreign,protected:PROTECTED.has(tag)||ATTR_PROTECT.test(open)||PROTECT_CLASS.test(cls?.[1]||cls?.[2]||cls?.[3]||'')};
    nodes.push(n);if(parent)parent.children.push(n);i=end;
    if(self)continue;
    if(RAW.has(tag)){
      if(tag==='plaintext'){n.closeStart=source.length;n.end=source.length;break;}
      const re=new RegExp('</'+tag+'(?=[\\s/>])','ig');re.lastIndex=i;const close=re.exec(source);
      if(close){const e=tagEnd(source,close.index+close[0].length);if(e>0){n.closeStart=close.index;n.end=e;n.closed=true;i=e;continue;}}
      i=source.length;continue;
    }
    stack.push(n);
  }
  for(const n of stack)n.invalid=true;
  return {nodes,texts};
}
function protectedBy(n){for(;n;n=n.parent)if(n.protected||n.foreign)return true;return false;}
function inlineOnly(n){return n.children.every(c=>INLINE.has(c.tag)&&c.closed&&!c.invalid&&!c.protected&&!c.foreign&&inlineOnly(c));}
function inUnclosed(n){for(;n;n=n.parent)if(n.invalid&&n.tag!=='html'&&n.tag!=='body')return true;return false;}
function mathPattern(singleDollar){return new RegExp(String.raw`(?<!\\)\\\(([\s\S]*?)\\\)|(?<!\\)\\\[([\s\S]*?)\\\]|(?<![\\$])\$\$([\s\S]*?)\$\$|\[latex\]([\s\S]*?)\[\/latex\]`+(singleDollar?String.raw`|(?<![\\$])\$(?![\s$])([^$\n]+?)(?<![\\\s])\$(?!\$)`:''),'gi');}
export function analyze(source,{singleDollar=false}={}){
  const {nodes,texts}=scan(source), blocks=[],math=[];
  for(const n of nodes){
    if(!BLOCK.has(n.tag)||!n.closed||n.invalid||inUnclosed(n.parent)||protectedBy(n)||!inlineOnly(n))continue;
    if(n.tag==='div'&&!source.slice(n.openEnd,n.closeStart).trim())continue;
    // Do not make a block editable if it contains comments, since these may be WP metadata.
    if(source.slice(n.openEnd,n.closeStart).includes('<!--'))continue;
    if(n.parent&&['table','thead','tbody','tfoot','tr','ul','ol','dl'].includes(n.parent.tag)&&!['li','td','th','dt','dd'].includes(n.tag))continue;
    blocks.push({...n,id:'b'+blocks.length,math:[]});
  }
  for(const t of texts){
    if(protectedBy(t.parent)||inUnclosed(t.parent))continue;
    const raw=source.slice(t.start,t.end),re=mathPattern(singleDollar);let m;
    while((m=re.exec(raw))){const index=m.slice(1).findIndex(v=>v!==undefined);if(index<0)continue;const delimiters=[['\\(','\\)'],['\\[','\\]'],['$$','$$'],['[latex]','[/latex]'],['$','$']];const [left,right]=delimiters[index];const start=t.start+m.index,end=start+m[0].length;const owner=blocks.find(b=>start>=b.openEnd&&end<=b.closeStart);const f={id:'m'+math.length,start,end,raw:m[0],latex:m[index+1],left:m[0].slice(0,left.length),right:m[0].slice(-right.length),display:index===1||index===2,owner:owner?.id||null};math.push(f);if(owner)owner.math.push(f);}
  }
  return {source,nodes,blocks,math};
}
export function applyPatches(source,patches){
  const ordered=[...patches].sort((a,b)=>a.start-b.start||a.end-b.end);let pos=0,out='';
  for(const p of ordered){if(p.start<pos||p.end<p.start||p.end>source.length)throw new Error('Intervalli HTML sovrapposti o non validi.');out+=source.slice(pos,p.start)+p.text;pos=p.end;}
  return out+source.slice(pos);
}
export function mapOffset(offset,patches){let delta=0;for(const p of patches){if(p.end<=offset)delta+=p.text.length-(p.end-p.start);else if(p.start<offset)throw new Error('Posizione interna a una modifica.');}return offset+delta;}
export function visualMarkup(model,marker){
  const patches=[];
  for(const b of model.blocks){patches.push({start:b.openEnd-1,end:b.openEnd-1,text:` data-sas-block="${marker}-${b.id}"`});}
  for(const f of model.math){patches.push({start:f.start,end:f.end,text:`<span data-sas-math="${marker}-${f.id}" contenteditable="false">${escapeHTML(decodeHTML(f.raw))}</span>`});}
  return applyPatches(model.source,patches);
}
// Compose only a sandbox document, never the exported HTML.
export function wrapDocument(source,head){
  const {nodes}=scan(source);const h=nodes.find(n=>n.tag==='head'&&(!n.parent||n.parent.tag==='html'));const html=nodes.find(n=>n.tag==='html'&&!n.parent);
  if(h)return source.slice(0,h.openEnd)+head+source.slice(h.openEnd);
  if(html)return source.slice(0,html.openEnd)+'<head>'+head+'</head>'+source.slice(html.openEnd);
  const doctype=/^\s*<!doctype[^>]*>/i.exec(source);if(doctype)source=source.slice(doctype[0].length);
  if(nodes.some(n=>n.tag==='body'&&!n.parent))return '<!doctype html><html lang="it"><head>'+head+'</head>'+source+'</html>';
  return '<!doctype html><html lang="it"><head>'+head+'</head><body>'+source+'</body></html>';
}
export function frameHead({network=false,base='',preview=false,mathURL='',singleDollar=false}={}){
  const remote=network?' https:':'';const scripts=preview?`'unsafe-inline'${network?" 'unsafe-eval' https:":''}${mathURL?' '+mathURL:''}`:"'none'";
  const csp=`default-src 'none'; script-src ${scripts}; style-src 'unsafe-inline'${remote}; img-src data: blob:${remote}; font-src data:${remote}; media-src data: blob:${remote}; connect-src ${network?'https:':"'none'"}; frame-src ${network?'https:':"'none'"}; object-src 'none'; base-uri ${network?'https:':"'none'"}; form-action 'none'`;
  const config={tex:{packages:['base','ams','newcommand','noundefined'],inlineMath:singleDollar?[['\\(','\\)'],['$','$']]:[['\\(','\\)']],displayMath:[['$$','$$'],['\\[','\\]']]},svg:{fontCache:'none'},options:{enableMenu:false}};
  const mj=mathURL?`<script>window.MathJax=${JSON.stringify(config)};</script><script defer src="${escapeAttr(mathURL)}"></script>`:'';
  return `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${escapeAttr(csp)}"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width, initial-scale=1">${network&&base?`<base href="${escapeAttr(base)}">`:''}<style>body{margin:0;padding:20px;font-family:system-ui,-apple-system,sans-serif;line-height:1.6;color:#202b3b;overflow-wrap:anywhere}img{max-width:100%;height:auto}table{max-width:100%}pre{overflow:auto}*{box-sizing:border-box}</style>${mj}`;
}
export class History {
  constructor(initial){this.entries=[initial];this.index=0;this.group='';this.time=0;}
  record(value,group=''){if(value===this.entries[this.index])return;const now=Date.now();if(group&&group===this.group&&now-this.time<750&&this.index===this.entries.length-1&&this.index>0){this.entries[this.index]=value;}else{this.entries.splice(this.index+1);this.entries.push(value);this.index++;if(this.entries.length>80){this.entries.shift();this.index--;}}this.group=group;this.time=now;}
  boundary(){this.group='';}
  undo(){this.boundary();return this.index>0?this.entries[--this.index]:null;}
  redo(){this.boundary();return this.index<this.entries.length-1?this.entries[++this.index]:null;}
  get canUndo(){return this.index>0;}get canRedo(){return this.index<this.entries.length-1;}
}
