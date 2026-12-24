/**
 * A page takes taps from its first paint. When part of a page arrives late (a movie page's
 * showtimes), React shows it with a View Transition over the whole page, and until that ends, most
 * of a second, the browser gives no tap to anything under it. So there are no transitions until
 * the reader's first press or key, or a Back: every move between pages follows one of those, and
 * its posters fly as before. Told that there are none (the throw), React shows the late part at once.
 *
 * Inline and first in the page: the late part can arrive before any script file.
 */
const script = `(function(){
var own=document.startViewTransition,on=true;if(!own)return;
["click","keydown","popstate"].forEach(function(n){addEventListener(n,function(){on=false},{capture:true,once:true})});
document.startViewTransition=function(){if(on)throw new Error("still loading");return own.apply(document,arguments)};
})();`;

export function LiveOnLoad() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
