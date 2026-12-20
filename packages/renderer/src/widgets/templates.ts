import { themeCss, type WidgetTheme } from "./tokens.ts";

export const WIDGET_KINDS = ["list", "stat", "card", "draft"] as const;
export type WidgetKind = (typeof WIDGET_KINDS)[number];

/** limit for the template and its data after zlib */
export const MAX_TEMPLATE_BYTES = 4096;

// every string of the state is escaped, widgets have no network so a button only sends a token
const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
body{font:14px/1.4 -apple-system,system-ui,sans-serif;color:var(--fg);background:var(--bg);padding:8px}
.c{background:var(--sf);border:1px solid var(--ln);border-radius:16px;padding:12px 14px}
.h{font-weight:600}
.m{color:var(--mu);font-size:12.5px}
.r{display:flex;justify-content:space-between;gap:8px;padding-top:8px;margin-top:8px;border-top:1px solid var(--ln)}
.r b{font-weight:600}
.dot{display:inline-block;width:8px;height:8px;border-radius:4px;margin-right:6px;background:var(--mu)}
.up{background:var(--up)}.deg{background:var(--deg)}.down{background:var(--down)}.mnt{background:var(--mnt)}.acc{background:var(--ac)}
.big{font-size:28px;font-weight:700;letter-spacing:-.02em;margin-top:6px}
.g{display:flex;gap:3px;align-items:flex-end;height:28px;margin-top:8px}
.g i{flex:1;background:var(--ac);border-radius:2px}
.b{display:flex;gap:6px;margin-top:8px}
button{flex:1;border:0;border-radius:12px;padding:8px 6px;font:600 13px inherit;color:var(--fg);background:var(--s2)}
button.p{background:var(--ac);color:var(--on)}
.n{text-align:center;margin-top:6px}
`;

const VIEWS: Record<WidgetKind, string> = {
  list: `function view(s){var h='<div class=c><div class=h>'+e(s.t)+'</div>'+(s.s?'<div class=m>'+e(s.s)+'</div>':'');
(s.r||[]).forEach(function(r){h+='<div class=r><div><span class="dot '+(r[2]||'')+'"></span><b>'+e(r[0])+'</b><div class=m>'+e(r[1]||'')+'</div></div>'+(r[3]&&r[3].length?'<div class=b>'+r[3].map(function(x){return btn(x)}).join('')+'</div>':'')+'</div>'});
if(s.m){h+='<div class="m n">'+(s.o?'<button data-q="'+e(s.o)+'">'+s.m+'</button>':s.m)+'</div>'}
return h+'</div>'}`,
  stat: `function view(s){var h='<div class=c><div class=m>'+e(s.l)+'</div><div class=big>'+e(s.v)+'</div>';
if(s.d){h+='<div class=m><span class="dot '+(s.k||'')+'"></span>'+e(s.d)+'</div>'}
if(s.g&&s.g.length){h+='<div class=g>'+s.g.map(function(x){return'<i style="height:'+Math.max(4,x)+'%"></i>'}).join('')+'</div>'}
return h+'</div>'}`,
  card: `function view(s){var h='<div class=c><div class=h>'+e(s.t)+'</div>'+(s.s?'<div class=m>'+e(s.s)+'</div>':'');
(s.r||[]).forEach(function(r){h+='<div class=r><span class=m>'+e(r[0])+'</span><b>'+e(r[1])+'</b></div>'});
if(s.m){h+='<div class="m n">'+(s.o?'<button data-q="'+e(s.o)+'">'+s.m+'</button>':s.m)+'</div>'}
return h+'</div>'}`,
  draft: `function view(s){var h='<div class=c>'+(s.s?'<div class=m>'+e(s.s)+'</div>':'')+'<div class=h>'+e(s.t)+'</div>';
(s.r||[]).forEach(function(r){h+='<div class=r><span class=m>'+e(r[0])+'</span><b>'+e(r[1])+'</b></div>'});
if(s.b&&s.b.length){h+='<div class=b>'+s.b.map(function(x){return btn(x)}).join('')+'</div>'}
return h+'</div>'}`,
};

const CORE = `
var W=window.TelegramWidget,D=document,A=D.getElementById("a"),busy=0,note="";
function e(s){return String(s).replace(/[&<>"]/g,function(c){return"&#"+c.charCodeAt(0)+";"})}
function btn(x){return'<button'+(x[2]?' class=p':'')+' data-q="'+e(x[1])+'">'+e(x[0])+'</button>'}
function theme(){var l=W?W.colorScheme=="light":matchMedia("(prefers-color-scheme: light)").matches;D.documentElement.className=l?"lt":""}
function st(){try{return JSON.parse(W.chatData)}catch(x){return null}}
function draw(){var s=W&&st();A.innerHTML=(s?view(s):'<p class="m n">...</p>')+(note?'<p class="m n">'+e(note)+'</p>':"")}
A.onclick=function(ev){var b=ev.target;while(b&&b.tagName!="BUTTON"){b=b.parentNode}if(!b||busy||!W){return}busy=1;note="...";draw();W.request(b.getAttribute("data-q")).then(function(r){busy=0;note=r&&r.result||"";draw()},function(){busy=0;note="!";draw()})};
theme();draw();
if(W){W.onEvent("themeChanged",theme);W.onEvent("chatDataChanged",draw);W.ready()}
`;

const minify = (code: string): string => code.replace(/\n\s*/g, "");

/** The HTML of a widget: markup shell, the template of its kind and the shared runtime */
export function widgetTemplate(kind: WidgetKind, theme?: WidgetTheme): string {
  return `<style>${minify(`${themeCss(theme)}${CSS}`)}</style><div id=a></div><script>${minify(VIEWS[kind])}${minify(CORE)}</script>`;
}
