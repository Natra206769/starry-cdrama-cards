/* showcase.js — Independent galleries for LR/EX and SP. */
const SHOWCASE_SECTIONS={
  rare:{rarities:["LR","EX"],trackId:"showcaseTrackRare",statusId:"showcaseStatusRare",countId:"showcaseCountRare",emptyText:"Chưa có thẻ LR hoặc EX."},
  sp:{rarities:["SP"],trackId:"showcaseTrackSP",statusId:"showcaseStatusSP",countId:"showcaseCountSP",emptyText:"Chưa có thẻ SP."}
};
const showcaseRotationTimers={rare:0,sp:0};
const showcaseTransitionTimers={rare:0,sp:0};
const showcaseVisibleCards={rare:[],sp:[]};
const SHOWCASE_TRANSITION_MS=720;

function getShowcasePool(sectionKey="rare"){
  const config=SHOWCASE_SECTIONS[sectionKey];if(!config)return [];
  const eligible=new Set(config.rarities);
  return characters.filter(card=>eligible.has(String(card.rarity||"").toUpperCase()));
}
function buildShowcaseCard(card,slotClass){
  const rarity=String(card.rarity||"LR").toUpperCase(),info=rarityInfo[rarity]||rarityInfo.LR;
  const owned=!isSpecialCard(card)&&(Number(state.owned[card.id])||0)>0;
  const article=document.createElement("article");
  article.className="mini-card showcase-card "+(slotClass||"");
  article.classList.add("rarity-"+rarityCssKey(rarity));
  if(owned||isSpecialCard(card)){
    const progress=state.cardProgress&&state.cardProgress[card.id];
    const stars=Math.max(1,Math.min(5,Math.floor(Number(progress&&progress.stars)||1)));
    if(owned){article.classList.add("owned-star-level-"+stars);const frame=document.createElement("span");frame.className="mini-star-frame star-frame-"+stars;frame.setAttribute("aria-hidden","true");article.appendChild(frame);}
    article.addEventListener("click",()=>showCharacterDetails(card.id,isSpecialCard(card)));
    article.setAttribute("role","button");article.setAttribute("tabindex","0");
    article.setAttribute("aria-label",isSpecialCard(card)?"Xem thẻ SP "+card.name+", "+formatUsdPrice(card.priceUsd):"Xem thẻ "+card.name+", "+rarity+", "+stars+" sao");
    article.addEventListener("keydown",event=>{if((event.key==="Enter"||event.key===" ")&&event.target===article){event.preventDefault();showCharacterDetails(card.id,isSpecialCard(card));}});
  }
  article.style.setProperty("--rarity",info.color);article.style.setProperty("--art1",card.art1||"#292f46");article.style.setProperty("--art2",card.art2||"#111522");article.style.setProperty("--accent",card.accent||info.color);
  const art=document.createElement("div");art.className="mini-art";
  const initials=document.createElement("strong");initials.textContent=card.initials||makeInitials(card.chinese,card.name);art.appendChild(initials);
  setCardImage(art,card,"mini-photo","Ảnh thẻ "+card.name);
  const photo=art.querySelector(".mini-photo");if(photo){photo.loading="eager";photo.decoding="async";}
  if(owned){const progress=state.cardProgress&&state.cardProgress[card.id],stars=Math.max(1,Math.min(5,Math.floor(Number(progress&&progress.stars)||1)));art.classList.add("star-art-level-"+stars);const foil=document.createElement("span");foil.className="mini-star-art-overlay star-art-level-"+stars;foil.setAttribute("aria-hidden","true");art.appendChild(foil);}
  article.appendChild(art);
  const badge=document.createElement("span");badge.className="mini-count showcase-status";badge.textContent=isSpecialCard(card)?"CHỈ TRƯNG BÀY":(owned?"ĐÃ SỞ HỮU":"TRONG KHO");article.appendChild(badge);
  const infoBox=document.createElement("div");infoBox.className="mini-info";
  const tier=document.createElement("div");tier.className="mini-rarity";tier.textContent=rarity+" · "+(info.shortLabel||"HIẾM").toUpperCase();
  const name=document.createElement("h3");name.textContent=card.name||"Chưa đặt tên";
  const meta=document.createElement("p");meta.textContent=isSpecialCard(card)?[card.chinese,card.birthYear?"Sinh "+card.birthYear:"Năm sinh chưa cập nhật"].filter(Boolean).join(" · "):[card.movie,card.role,card.chinese,card.birthYear?"Sinh "+card.birthYear:"Năm sinh chưa cập nhật"].filter(Boolean).join(" · ");
  infoBox.append(tier,name,meta);
  if(isSpecialCard(card)){const price=document.createElement("strong");price.className="showcase-price";price.textContent=formatUsdPrice(card.priceUsd);infoBox.appendChild(price);}
  if(owned){const progress=state.cardProgress&&state.cardProgress[card.id],stars=Math.max(1,Math.min(5,Math.floor(Number(progress&&progress.stars)||1))),mark=document.createElement("small");mark.className="mini-upgrade-progress";mark.textContent="★".repeat(stars)+"☆".repeat(5-stars);mark.setAttribute("aria-label",stars+" sao");infoBox.appendChild(mark);}
  article.appendChild(infoBox);return article;
}
function stopShowcaseRotation(){
  for(const key of Object.keys(SHOWCASE_SECTIONS)){
    if(showcaseRotationTimers[key]){window.clearInterval(showcaseRotationTimers[key]);showcaseRotationTimers[key]=0;}
    if(showcaseTransitionTimers[key]){window.clearTimeout(showcaseTransitionTimers[key]);showcaseTransitionTimers[key]=0;}
  }
}
function chooseNextShowcaseCard(sectionKey){
  const visibleIds=new Set(showcaseVisibleCards[sectionKey].map(card=>card.id));
  const candidates=getShowcasePool(sectionKey).filter(card=>!visibleIds.has(card.id));
  return candidates[Math.floor(Math.random()*candidates.length)]||null;
}
async function advanceShowcase(sectionKey){
  const config=SHOWCASE_SECTIONS[sectionKey],page=$("page-showcase"),track=config?$(config.trackId):null,visible=showcaseVisibleCards[sectionKey];
  if(!config||!page||!page.classList.contains("active")||!track||!visible||visible.length!==3)return;
  if(document.visibilityState==="hidden"||track.dataset.rotating==="1")return;
  const pool=getShowcasePool(sectionKey);if(pool.length<3)return;
  track.dataset.rotating="1";
  const [leftCard,centerCard,rightCard]=Array.from(track.children);
  if(!leftCard||!centerCard||!rightCard){track.dataset.rotating="0";return;}
  if(pool.length===3){
    leftCard.classList.remove("showcase-slot-left");leftCard.classList.add("showcase-slot-center");
    centerCard.classList.remove("showcase-slot-center");centerCard.classList.add("showcase-slot-right");
    rightCard.classList.remove("showcase-slot-right");rightCard.classList.add("showcase-slot-left");
    showcaseTransitionTimers[sectionKey]=window.setTimeout(()=>{
      track.replaceChildren(rightCard,leftCard,centerCard);
      showcaseVisibleCards[sectionKey]=[visible[2],visible[0],visible[1]];
      track.dataset.rotating="0";showcaseTransitionTimers[sectionKey]=0;
    },SHOWCASE_TRANSITION_MS+40);
    return;
  }
  const next=chooseNextShowcaseCard(sectionKey);
  if(!next){track.dataset.rotating="0";return;}
  const entering=buildShowcaseCard(next,"showcase-enter-left");
  track.insertBefore(entering,leftCard);
  const incomingPhoto=entering.querySelector(".mini-photo");
  if(incomingPhoto&&typeof incomingPhoto.decode==="function"){
    try{await incomingPhoto.decode();}catch(error){/* Keep the card's existing fallback behavior. */}
  }
  if(!track.isConnected||track.dataset.rotating!=="1"||!page.classList.contains("active")){
    entering.remove();track.dataset.rotating="0";return;
  }
  leftCard.classList.remove("showcase-slot-left");leftCard.classList.add("showcase-slot-center");
  centerCard.classList.remove("showcase-slot-center");centerCard.classList.add("showcase-slot-right");
  rightCard.classList.remove("showcase-slot-right");rightCard.classList.add("showcase-exit-right");
  window.requestAnimationFrame(()=>window.requestAnimationFrame(()=>{
    entering.classList.remove("showcase-enter-left");
    entering.classList.add("showcase-slot-left");
  }));
  showcaseTransitionTimers[sectionKey]=window.setTimeout(()=>{
    rightCard.remove();
    showcaseVisibleCards[sectionKey]=[next,visible[0],visible[1]];
    track.dataset.rotating="0";showcaseTransitionTimers[sectionKey]=0;
  },SHOWCASE_TRANSITION_MS+40);
}
function renderShowcaseSection(sectionKey){
  const config=SHOWCASE_SECTIONS[sectionKey];if(!config)return;
  const track=$(config.trackId),status=$(config.statusId),count=$(config.countId);if(!track||!status)return;
  track.replaceChildren();track.dataset.rotating="0";
  const pool=getShowcasePool(sectionKey);if(count)count.textContent=String(pool.length);
  if(!pool.length){showcaseVisibleCards[sectionKey]=[];status.textContent=config.emptyText;status.hidden=false;track.hidden=true;return;}
  status.textContent="";status.hidden=true;track.hidden=false;
  const shuffled=pool.slice();for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
  const visible=shuffled.slice(0,3);showcaseVisibleCards[sectionKey]=visible;
  const slots=visible.length===1?["showcase-slot-center"]:visible.length===2?["showcase-slot-left","showcase-slot-right"]:["showcase-slot-left","showcase-slot-center","showcase-slot-right"];
  visible.forEach((card,index)=>track.appendChild(buildShowcaseCard(card,slots[index])));
  if(pool.length>=3)showcaseRotationTimers[sectionKey]=window.setInterval(()=>advanceShowcase(sectionKey),5000);
}
function renderShowcase(){stopShowcaseRotation();renderShowcaseSection("rare");renderShowcaseSection("sp");}
