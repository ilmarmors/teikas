// Going back keeps the visitor's place in the list, but a new tab has nothing to go back to; the link then opens the list.
/** @param {{length:number}} history @param {string} referrer @param {string} origin @param {string} base @returns {boolean} */
export function canGoBack(history, referrer, origin, base) {
 if(history.length<2)return false;
 try{const from=new URL(referrer);return from.origin===origin&&from.pathname.startsWith(base);}catch{return false;}
}
/** @param {string} base */
export function installBackLink(base) {
 /** @type {HTMLAnchorElement|null} */(document.querySelector('[data-back]'))?.addEventListener('click',event=>{
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||!canGoBack(history,document.referrer,location.origin,base))return;
  event.preventDefault();history.back();
 });
}
