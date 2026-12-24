/* showcase.js — Carousel luân phiên các thẻ từ cấp LR trở lên. */
let showcaseRotationTimer=0;
let showcaseTransitionTimer=0;
let showcaseVisibleCards=[];

function getShowcasePool(){
  const eligible=new Set(["LR","EX","SP"]);
  return characters.filter(card=>eligible.has(String(card.rarity||"").toUpperCase()));
}

function buildShowcaseCard(card,slotClass){
  const rarity=String(card.rarity||"LR").toUpperCase();
  const info=rarityInfo[rarity]||rarityInfo.LR;
  const owned=!isSpecialCard(card)&&(Number(state.owned[card.id])||0)>0;
  const article=document.createElement("article");
  article.className="mini-card showcase-card "+(slotClass||"");
  article.classList.add("rarity-"+rarityCssKey(rarity));
  if(owned||isSpecialCard(card)){
    const progress=state.cardProgress&&state.cardProgress[card.id];
    const stars=Math.max(1,Math.min(5,Math.floor(Number(progress&&progress.stars)||1)));
    if(owned){
      article.classList.add("owned-star-level-"+stars);
      const frame=document.createElement("span");
      frame.className="mini-star-frame star-frame-"+stars;
      frame.setAttribute("aria-hidden","true");
      article.appendChild(frame);
    }
    article.addEventListener("click",()=>showCharacterDetails(card.id,isSpecialCard(card)));
    article.setAttribute("role","button");
    article.setAttribute("tabindex","0");
    article.setAttribute("aria-label",isSpecialCard(card)?"Xem thẻ SP "+card.name+", "+formatUsdPrice(card.priceUsd):"Xem thẻ "+card.name+", "+rarity+", "+stars+" sao");
    article.addEventListener("keydown",event=>{
      if((event.key==="Enter"||event.key===" ")&&event.target===article){
        event.preventDefault();
        showCharacterDetails(card.id,isSpecialCard(card));
      }
    });
  }
  article.style.setProperty("--rarity",info.color);
  article.style.setProperty("--art1",card.art1||"#292f46");
  article.style.setProperty("--art2",card.art2||"#111522");
  article.style.setProperty("--accent",card.accent||info.color);
  const art=document.createElement("div");
  art.className="mini-art";
  const initials=document.createElement("strong");
  initials.textContent=card.initials||makeInitials(card.chinese,card.name);
  art.appendChild(initials);
  setCardImage(art,card,"mini-photo","Ảnh thẻ "+card.name);
  const showcasePhoto=art.querySelector(".mini-photo");
  if(showcasePhoto){showcasePhoto.loading="eager";showcasePhoto.decoding="async";}
  if(owned){
    const progress=state.cardProgress&&state.cardProgress[card.id];
    const stars=Math.max(1,Math.min(5,Math.floor(Number(progress&&progress.stars)||1)));
    if(owned)art.classList.add("star-art-level-"+stars);
    if(owned){const foil=document.createElement("span");foil.className="mini-star-art-overlay star-art-level-"+stars;foil.setAttribute("aria-hidden","true");art.appendChild(foil);}
  }
  article.appendChild(art);
  const badge=document.createElement("span");
  badge.className="mini-count showcase-status";
  badge.textContent=isSpecialCard(card)?"CHỈ TRƯNG BÀY":(owned?"ĐÃ SỞ HỮU":"TRONG KHO");
  article.appendChild(badge);
  const infoBox=document.createElement("div");
  infoBox.className="mini-info";
  const tier=document.createElement("div");
  tier.className="mini-rarity";
  tier.textContent=rarity+" · "+(info.shortLabel||"HIẾM").toUpperCase();
  const name=document.createElement("h3");
  name.textContent=card.name||"Chưa đặt tên";
  const meta=document.createElement("p");
  meta.textContent=isSpecialCard(card)?[card.chinese,card.birthYear?"Sinh "+card.birthYear:"Năm sinh chưa cập nhật"].filter(Boolean).join(" · "):[card.movie,card.role,card.chinese,card.birthYear?"Sinh "+card.birthYear:"Năm sinh chưa cập nhật"].filter(Boolean).join(" · ");
  infoBox.append(tier,name,meta);
  if(isSpecialCard(card)){const price=document.createElement("strong");price.className="showcase-price";price.textContent=formatUsdPrice(card.priceUsd);infoBox.appendChild(price);}
  if(owned){
    const progress=state.cardProgress&&state.cardProgress[card.id];
    const stars=Math.max(1,Math.min(5,Math.floor(Number(progress&&progress.stars)||1)));
    const mark=document.createElement("small");
    mark.className="mini-upgrade-progress";
    mark.textContent="★".repeat(stars)+"☆".repeat(5-stars);
    mark.setAttribute("aria-label",stars+" sao");
    infoBox.appendChild(mark);
  }
  article.appendChild(infoBox);
  return article;
}

function stopShowcaseRotation(){
  if(showcaseRotationTimer){window.clearInterval(showcaseRotationTimer);showcaseRotationTimer=0;}
  if(showcaseTransitionTimer){window.clearTimeout(showcaseTransitionTimer);showcaseTransitionTimer=0;}
}

function chooseNextShowcaseCard(){
  const pool=getShowcasePool();
  const visibleIds=new Set(showcaseVisibleCards.map(card=>card.id));
  const candidates=pool.filter(card=>!visibleIds.has(card.id));
  return candidates[Math.floor(Math.random()*candidates.length)]||null;
}

function advanceShowcase(){
  const page=$("page-showcase");
  const track=$("showcaseTrack");
  if(!page||!page.classList.contains("active")||!track||showcaseVisibleCards.length!==3)return;
  if(document.visibilityState==="hidden"||track.dataset.rotating==="1")return;
  const pool=getShowcasePool();
  if(pool.length<3)return;
  track.dataset.rotating="1";
  const [leftCard,centerCard,rightCard]=Array.from(track.children);
  if(pool.length===3){
    /* Khi chỉ có đúng ba thẻ, cả ba tiếp tục xoay vòng mà không tạo thẻ trùng. */
    leftCard.classList.remove("showcase-slot-left");
    leftCard.classList.add("showcase-slot-center");
    centerCard.classList.remove("showcase-slot-center");
    centerCard.classList.add("showcase-slot-right");
    rightCard.classList.remove("showcase-slot-right");
    rightCard.classList.add("showcase-slot-left");
    showcaseTransitionTimer=window.setTimeout(()=>{
      track.replaceChildren(rightCard,leftCard,centerCard);
      showcaseVisibleCards=[showcaseVisibleCards[2],showcaseVisibleCards[0],showcaseVisibleCards[1]];
      track.dataset.rotating="0";
      showcaseTransitionTimer=0;
    },760);
    return;
  }
  const next=chooseNextShowcaseCard();
  if(!next){track.dataset.rotating="0";return;}
  leftCard.classList.remove("showcase-slot-left");
  leftCard.classList.add("showcase-slot-center");
  centerCard.classList.remove("showcase-slot-center");
  centerCard.classList.add("showcase-slot-right");
  rightCard.classList.remove("showcase-slot-right");
  rightCard.classList.add("showcase-exit-right");
  const entering=buildShowcaseCard(next,"showcase-enter-left");
  track.insertBefore(entering,leftCard);
  window.requestAnimationFrame(()=>window.requestAnimationFrame(()=>{
    entering.classList.remove("showcase-enter-left");
    entering.classList.add("showcase-slot-left");
  }));
  showcaseTransitionTimer=window.setTimeout(()=>{
    rightCard.remove();
    showcaseVisibleCards=[next,showcaseVisibleCards[0],showcaseVisibleCards[1]];
    track.dataset.rotating="0";
    showcaseTransitionTimer=0;
  },760);
}

function renderShowcase(){
  stopShowcaseRotation();
  const track=$("showcaseTrack");
  const status=$("showcaseStatus");
  const count=$("showcaseCount");
  if(!track||!status)return;
  track.replaceChildren();
  track.dataset.rotating="0";
  const pool=getShowcasePool();
  if(count)count.textContent=String(pool.length);
  if(!pool.length){
    showcaseVisibleCards=[];
    status.textContent="Chưa có thẻ LR trở lên trong kho thẻ đang hoạt động.";
    track.hidden=true;
    return;
  }
  track.hidden=false;
  const shuffled=pool.slice();
  for(let i=shuffled.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
  }
  showcaseVisibleCards=shuffled.slice(0,3);
  showcaseVisibleCards.forEach((card,index)=>{
    const slot=["showcase-slot-left","showcase-slot-center","showcase-slot-right"][index];
    track.appendChild(buildShowcaseCard(card,slot));
  });
  status.textContent=pool.length<3
    ?"Đang có "+pool.length+"/3 thẻ phù hợp. Thêm thẻ LR trở lên để trưng bày đủ ba vị trí."
    :"Cứ mỗi 5 giây, thẻ bên trái tiến vào trung tâm và ba vị trí tiếp tục luân phiên.";
  if(pool.length>=3){
    showcaseRotationTimer=window.setInterval(advanceShowcase,5000);
  }
}
