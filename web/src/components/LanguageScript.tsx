import { LANGUAGE_COOKIE } from "../lib/locale";

/**
 * What the language switch does besides being a link (LanguageSwitch.tsx; design.md §0.6, M29).
 * An inline script at the end of the page: it works from the first paint, so a tap on a slow phone
 * counts before React is ready, and it can put the page in place before it is painted.
 *
 * On a click: the choice goes into the cookie, for a year and for every Wadi site when this is one
 * (`.wadi.pk`); the link gets the address as it is now (a filter pressed a moment ago, `#`); and
 * the reader's place is noted in the tab's `sessionStorage`: which block is near the top of the
 * screen and how far down. Both languages have the same blocks in the same order; only their
 * heights differ. A click that opens another tab is not a choice yet.
 *
 * The new page takes the old one's step in the tab's history: Back goes to the page before, never to
 * the same page in the other language. (Safari also asks for `/` as a direct visit on Back, which
 * would follow the cookie straight to Urdu again.)
 *
 * On the next page: the same block goes to the same height. The place is
 * held while content settles, four seconds after loading at most, and let go as soon as the reader scrolls, taps
 * or types. Positions are by layout: an entrance animation moves only the paint.
 *
 * Between the two the browser fades one page into the other (globals.css, "Changing language"). Every
 * other page load asks for that too, since the stylesheet can't tell them apart, so it is skipped
 * unless the switch was pressed. React's own transitions (a movie page's showtimes arriving) stand
 * aside meanwhile: told that there are none, React shows its change at once. The new page's entrances are over before it shows: the reader is
 * already here.
 */
const script = `(function(){
var KEY="ckw-place",BLOCKS=":is(main,footer) :is(section,li,h1,h2,h3)",ROWS=".movie-row-list";
var all=function(css){return [].slice.call(document.querySelectorAll(css))};
var depth=function(e){for(var d=0;e;e=e.offsetParent)d+=e.offsetTop;return d};
var tall=function(){return document.documentElement.scrollHeight};
var keys=false,going=false;
addEventListener("pageswap",function(e){if(!going&&e.viewTransition)e.viewTransition.skipTransition()});
addEventListener("pagereveal",function(e){var v=e.viewTransition;if(!v)return;
var own=document.startViewTransition,on=true,off=function(){on=false};v.finished.then(off,off);
document.startViewTransition=function(){if(on)throw new Error("changing language");return own.apply(document,arguments)}});
addEventListener("pageshow",function(){going=false});
addEventListener("keydown",function(){keys=true},true);addEventListener("pointerdown",function(){keys=false},true);
document.addEventListener("click",function(e){
var a=e.target.closest&&e.target.closest("a[data-language]");
if(!a||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
var ur=a.dataset.language==="ur",path=location.pathname.replace(/^\\/ur(?=\\/|$)/,"")||"/";
if(ur)path=path==="/"?"/ur":"/ur"+path;
a.href=path+location.search+location.hash;
document.cookie="${LANGUAGE_COOKIE}="+(ur?"ur":"en")+";path=/;max-age=31536000;samesite=lax"+(location.protocol==="https:"?";secure":"")+(/(^|\\.)wadi\\.pk$/.test(location.hostname)?";domain=.wadi.pk":"");
try{
var b=all(BLOCKS),line=scrollY+innerHeight*.3,at=-1;
b.forEach(function(el,i){if(el.offsetHeight>1&&depth(el)<=line)at=i});
var p={t:Date.now(),n:b.length,i:at,o:at<0?0:depth(b[at])-scrollY,y:scrollY,h:tall(),k:keys,
r:all(ROWS).map(function(el){return Math.abs(el.scrollLeft)})},s={};
s[path+location.search]=p;
sessionStorage.setItem(KEY,JSON.stringify(s))}catch(x){}
e.preventDefault();going=true;location.replace(a.href);
},true);
try{
var s=JSON.parse(sessionStorage.getItem(KEY)||"{}"),p=s[location.pathname+location.search];
if(!p)return;
var nav=performance.getEntriesByType("navigation")[0];
sessionStorage.removeItem(KEY);
if(nav&&nav.type!=="navigate"||Date.now()-p.t>30000)return;
document.documentElement.setAttribute("data-here","");
var put=function(){
if(p.y>0){var b=all(BLOCKS),y=b.length===p.n&&p.i>=0?depth(b[p.i])-p.o:p.y/p.h*tall();
if(Math.abs(y-scrollY)>1)scrollTo({top:y,behavior:"instant"})}
all(ROWS).forEach(function(el,i){if(p.r[i]&&!el.scrollLeft)
el.scrollTo({left:p.r[i]*(getComputedStyle(el).direction==="rtl"?-1:1),behavior:"instant"})})};
put();
all('[data-in="wait"]').forEach(function(el){if(el.getBoundingClientRect().top<innerHeight)el.setAttribute("data-in","go")});
document.getAnimations().forEach(function(m){if(m.timeline===document.timeline&&(m.transitionProperty||/^(enter|detail)-/.test(m.animationName)))m.finish()});
var ro=new ResizeObserver(put),on=["wheel","touchstart","pointerdown","keydown"];
// Hydration can insert hero tags without resizing the body. Recheck the
// saved block when the list matches, before the reader starts navigating.
var mo=new MutationObserver(function(){
if(all(BLOCKS).length===p.n){put();mo.disconnect()}
});
if(all(BLOCKS).length!==p.n)mo.observe(document.body,{childList:true,subtree:true});
var stop=function(){ro.disconnect();mo.disconnect();on.forEach(function(n){removeEventListener(n,stop)})};
ro.observe(document.body);on.forEach(function(n){addEventListener(n,stop,{passive:true})});
addEventListener("load",function(){setTimeout(stop,4000)});
if(p.k){var a=all("a[data-language]").filter(function(el){return el.offsetWidth})[0];if(a)a.focus({preventScroll:true})}
}catch(x){}
})();`;

export function LanguageScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
