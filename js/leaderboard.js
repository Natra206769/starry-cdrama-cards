/* leaderboard.js — Actor points excluding SP + dedicated SP USD price ranking. */
let leaderboardGender="all";
let leaderboardView="actors";
const MAX_LEADERBOARD_ENTRIES=100;

function leaderboardTextKey(value){return normalizedSearchKey(String(value||"").trim());}
function leaderboardMovieTitle(card){const title=String(card.movie||"").trim();return title&&!isGenericCollectionTitle(title)?title:"";}
function leaderboardCardIdentity(card){
  const movie=leaderboardTextKey(card.movie),role=leaderboardTextKey(card.role);
  const rarity=String(card.rarity||"R").toUpperCase();
  return [movie,role,rarity].join("::");
}
function leaderboardDistinctCards(cards){
  const map=new Map();
  cards.forEach((card,index)=>{
    const identity=leaderboardCardIdentity(card);
    map.set(identity||String(card.id||index),card);
  });
  return [...map.values()];
}
function rarityPoints(card){
  const rarity=String(card.rarity||"R").toUpperCase();
  return leaderboardRarityPoints[rarity]??3;
}

function buildActorRankingData(){
  const byName=new Map();
  for(const card of characters){
    if(isSpecialCard(card))continue;
    const key=leaderboardTextKey(card.name);if(!key)continue;
    if(!byName.has(key))byName.set(key,{key,name:String(card.name||"").trim(),cards:[],genderCounts:{male:0,female:0},movies:new Set(),birthYear:validBirthYear(card.birthYear)});
    const actor=byName.get(key);actor.cards.push(card);
    if(!actor.birthYear&&validBirthYear(card.birthYear))actor.birthYear=validBirthYear(card.birthYear);
    const movie=leaderboardMovieTitle(card);
    if(movie)actor.movies.add(leaderboardTextKey(movie));
  }
  return [...byName.values()].map(actor=>{
    actor.systemCards=leaderboardDistinctCards(actor.cards);
    for(const card of actor.systemCards)if(card.gender==="male"||card.gender==="female")actor.genderCounts[card.gender]++;
    actor.gender=actor.genderCounts.female>actor.genderCounts.male?"female":actor.genderCounts.male>actor.genderCounts.female?"male":(actor.systemCards.find(card=>card.gender==="male"||card.gender==="female")?.gender||"other");
    actor.filmCount=actor.movies.size;
    actor.catalogCardPoints=actor.systemCards.reduce((sum,card)=>sum+rarityPoints(card),0);
    actor.cardCount=actor.systemCards.length;
    // Bonus per film: 1–2 films = 0; 3–4 = 0.5; 5–9 = 0.75; 10+ = 1.
    actor.filmBonusPerFilm=actor.filmCount>=10?1:actor.filmCount>=5?0.75:actor.filmCount>=3?0.5:0;
    actor.beautyScore=actor.filmCount===1
      ?actor.catalogCardPoints
      :actor.filmCount>1
        ?(actor.catalogCardPoints/actor.filmCount)+(actor.filmCount*actor.filmBonusPerFilm)
        :0;
    return actor;
  });
}

function compareVietnamese(a,b){return String(a).localeCompare(String(b),"vi",{sensitivity:"base"});}
function leaderboardRarityColor(rarity){
  const colors={R:"#aab5c9",SR:"#72b6ff",SSR:"#c18aff",UR:"#ffca75",LR:"#ff5b6e",EX:"#35d399",SP:"#ff85d4"};
  return colors[String(rarity||"R").toUpperCase()]||colors.R;
}
function leaderboardAvatarSource(item){
  const rarityOrder={SP:7,EX:6,LR:5,UR:4,SSR:3,SR:2,R:1};
  const card=[...(item.systemCards||item.cards||[])].sort((a,b)=>(rarityOrder[String(b.rarity||"R").toUpperCase()]||0)-(rarityOrder[String(a.rarity||"R").toUpperCase()]||0)||compareVietnamese(a.movie,b.movie))[0];
  return card?{src:card.photo||"",alt:"Ảnh đại diện thẻ của "+item.name,accent:leaderboardRarityColor(card.rarity),initials:card.initials||makeInitials(card.chinese,item.name),fallback:card.photoFallback||""}:{src:"",alt:"",accent:leaderboardRarityColor("R"),initials:makeInitials("",item.name),fallback:""};
}
function makeLeaderboardAvatar(item){
  const avatar=document.createElement("div");avatar.className="leaderboard-avatar";
  const source=leaderboardAvatarSource(item);avatar.style.setProperty("--avatar-accent",source?.accent||leaderboardRarityColor("R"));
  const initials=source?.initials||makeInitials("",item.name);
  const mark=document.createElement("span");mark.textContent=initials;avatar.appendChild(mark);
  if(source?.src){
    const image=document.createElement("img");image.alt=source.alt;image.loading="lazy";image.referrerPolicy="no-referrer";
    image.onerror=()=>{
      if(source.fallback&&image.dataset.fallbackTried!=="1"){image.dataset.fallbackTried="1";image.src=source.fallback;}
      else image.remove();
    };
    image.src=source.src;avatar.appendChild(image);
  }
  return avatar;
}
function leaderboardOpenEntry(item){const firstCard=(item.systemCards||item.cards||[])[0];openActorProfile(firstCard||item.name);}
function openLeaderboardImagePreview(image,item){
  if(!image?.currentSrc&&!image?.src)return;
  let dialog=document.getElementById("leaderboardImagePreview");
  if(!dialog){
    dialog=document.createElement("dialog");dialog.id="leaderboardImagePreview";
    dialog.style.cssText="border:1px solid rgba(205,185,255,.28);border-radius:18px;padding:14px;background:rgba(12,14,27,.97);color:#fff;max-width:min(92vw,760px);max-height:92dvh;overflow:visible;box-shadow:0 24px 90px rgba(0,0,0,.72);";
    const close=document.createElement("button");close.type="button";close.textContent="✕";close.setAttribute("aria-label","Đóng ảnh");
    close.style.cssText="position:absolute;right:8px;top:8px;z-index:2;width:36px;height:36px;border:1px solid rgba(255,255,255,.2);border-radius:50%;background:rgba(10,12,22,.8);color:#fff;font-size:18px;cursor:pointer;";
    const preview=document.createElement("img");preview.id="leaderboardImagePreviewContent";preview.alt="";preview.style.cssText="display:block;max-width:calc(92vw - 28px);max-height:calc(88dvh - 28px);width:auto;height:auto;object-fit:contain;border-radius:10px;";
    close.addEventListener("click",()=>dialog.close());dialog.addEventListener("click",event=>{if(event.target===dialog)dialog.close();});
    dialog.append(close,preview);dialog.addEventListener("close",()=>{preview.removeAttribute("src");});document.body.appendChild(dialog);
  }
  const preview=dialog.querySelector("#leaderboardImagePreviewContent");
  preview.alt="Ảnh diễn viên "+item.name;preview.src=image.currentSrc||image.src;
  if(typeof dialog.showModal==="function"){if(!dialog.open)dialog.showModal();}else dialog.setAttribute("open","");
}
function makeLeaderboardEntry(item,rank,podium=false){
  const element=document.createElement(podium?"article":"li");
  element.className="leaderboard-entry rank-"+rank+(podium?" is-podium":"")+(rank>=4&&rank<=10?" is-top-ten":"");
  element.tabIndex=0;element.setAttribute("role","button");
  element.setAttribute("aria-label","Hạng "+rank+": "+item.name+". Mở hồ sơ diễn viên.");
  element.title="Nhấn để mở hồ sơ diễn viên";
  const badge=document.createElement("span");badge.className="leaderboard-rank-badge";badge.textContent=rank===1?"♛ "+rank:String(rank).padStart(2,"0");
  const avatar=makeLeaderboardAvatar(item);
  avatar.classList.add("leaderboard-avatar-zoom");
  const avatarImage=avatar.querySelector("img");
  if(avatarImage){
    avatarImage.tabIndex=0;avatarImage.setAttribute("role","button");avatarImage.setAttribute("aria-label","Xem ảnh "+item.name);avatarImage.title="Nhấn để xem ảnh";
    avatarImage.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();openLeaderboardImagePreview(avatarImage,item);});
    avatarImage.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();event.stopPropagation();openLeaderboardImagePreview(avatarImage,item);}});
  }
  const identity=document.createElement("div");identity.className="leaderboard-identity";
  const name=document.createElement("strong");name.textContent=item.name;
  const meta=document.createElement("small");meta.textContent=item.birthYear?String(item.birthYear):"Năm sinh chưa cập nhật";
  identity.append(name,meta);
  const metric=document.createElement("div");metric.className="leaderboard-metric";
  const score=document.createElement("strong"),label=document.createElement("span");
  score.textContent=item.beautyScore.toLocaleString("vi-VN",{maximumFractionDigits:2});
  label.textContent="ĐIỂM NHAN SẮC";
  metric.append(score,label);element.append(badge,avatar,identity,metric);
  element.addEventListener("click",()=>leaderboardOpenEntry(item));
  element.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();leaderboardOpenEntry(item);}});
  return element;
}
function makeSPPriceEntry(card,rank,podium=false){
  const element=document.createElement(podium?"article":"li");
  element.className="leaderboard-entry sp-price-entry rank-"+rank+(podium?" is-podium":"");
  element.tabIndex=0;element.setAttribute("role","button");
  element.setAttribute("aria-label","Hạng "+rank+": thẻ SP "+card.name+", giá "+formatUsdPrice(card.priceUsd));
  const badge=document.createElement("span");badge.className="leaderboard-rank-badge";badge.textContent=rank===1?"✧ "+rank:String(rank).padStart(2,"0");
  const avatar=makeLeaderboardAvatar({name:card.name,systemCards:[card]});
  avatar.classList.add("leaderboard-avatar-zoom");
  const avatarImage=avatar.querySelector("img");
  if(avatarImage){
    avatarImage.tabIndex=0;avatarImage.setAttribute("role","button");avatarImage.setAttribute("aria-label","Xem ảnh thẻ SP "+card.name);avatarImage.title="Nhấn để xem ảnh";
    avatarImage.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();openLeaderboardImagePreview(avatarImage,{name:card.name});});
    avatarImage.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();event.stopPropagation();openLeaderboardImagePreview(avatarImage,{name:card.name});}});
  }
  const identity=document.createElement("div");identity.className="leaderboard-identity";
  const name=document.createElement("strong");name.textContent=card.name;
  const meta=document.createElement("small");meta.textContent=[card.chinese,card.birthYear?String(card.birthYear):"Năm sinh chưa cập nhật"].filter(Boolean).join(" · ");
  identity.append(name,meta);
  const metric=document.createElement("div");metric.className="leaderboard-metric";
  const price=document.createElement("strong");price.textContent=formatUsdPrice(card.priceUsd);
  const label=document.createElement("span");label.textContent="GIÁ THẺ SP · USD";
  metric.append(price,label);element.append(badge,avatar,identity,metric);
  const open=()=>showCharacterDetails(card.id,true);
  element.addEventListener("click",open);
  element.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();open();}});
  return element;
}

function renderActorLeaderboard(){
  const podium=$("leaderboardPodium"),list=$("leaderboardList"),empty=$("leaderboardEmpty"),topTenLabel=$("leaderboardTopTenLabel");
  podium.replaceChildren();list.replaceChildren();podium.hidden=true;list.hidden=true;if(topTenLabel)topTenLabel.hidden=true;
  document.querySelectorAll("[data-rank-gender]").forEach(button=>{
    const active=button.dataset.rankGender===leaderboardGender;button.classList.toggle("active",active);button.setAttribute("aria-pressed",String(active));
  });
  const query=leaderboardTextKey($("leaderboardSearch")?.value||"");
  const matches=buildActorRankingData().filter(actor=>(leaderboardGender==="all"||actor.gender===leaderboardGender)&&actor.filmCount>0&&leaderboardTextKey(actor.name).includes(query))
    .sort((a,b)=>b.beautyScore-a.beautyScore||b.filmCount-a.filmCount||b.catalogCardPoints-a.catalogCardPoints||compareVietnamese(a.name,b.name));
  const sorted=matches.slice(0,MAX_LEADERBOARD_ENTRIES);
  $("leaderboardActorCount").textContent=String(sorted.length);
  $("leaderboardCountLabel").textContent="diễn viên · top 100";
  $("leaderboardRules").textContent="Điểm diễn viên: 1 phim = P; từ 2 phim = P/N + N×điểm cộng mỗi phim (1–2 phim: 0; 3–4: 0,5; 5–9: 0,75; từ 10: 1). P = tổng điểm thẻ thường, N = số phim. SP không tham gia điểm diễn viên.";
  empty.hidden=sorted.length>0;
  if(!sorted.length){
    $("leaderboardEmptyTitle").textContent=query?"Không tìm thấy kết quả phù hợp":"Chưa có dữ liệu diễn viên để tính điểm";
    $("leaderboardEmptyText").textContent=query?"Thử từ khóa khác hoặc xóa nội dung tìm kiếm.":"Hãy gắn tên phim cụ thể vào thẻ trong kho. Thứ hạng dùng toàn bộ dữ liệu thẻ thường, không phải thẻ bạn sở hữu.";
    return;
  }
  if(sorted.length>=3){
    podium.hidden=false;list.hidden=sorted.length<=3;if(topTenLabel)topTenLabel.hidden=sorted.length<=3;
    const top=sorted.slice(0,3),displayOrder=[top[1],top[0],top[2]];
    displayOrder.forEach(item=>podium.appendChild(makeLeaderboardEntry(item,sorted.indexOf(item)+1,true)));
    sorted.slice(3).forEach((item,index)=>list.appendChild(makeLeaderboardEntry(item,index+4,false)));
  }else{
    list.hidden=false;sorted.forEach((item,index)=>list.appendChild(makeLeaderboardEntry(item,index+1,false)));
  }
}
function renderSPPriceLeaderboard(){
  const podium=$("spPricePodium"),list=$("spPriceList"),empty=$("spPriceEmpty"),topLabel=$("spPriceTopLabel");
  podium.replaceChildren();list.replaceChildren();podium.hidden=true;list.hidden=true;if(topLabel)topLabel.hidden=true;
  const query=leaderboardTextKey($("spPriceSearch")?.value||"");
  const matches=characters.filter(card=>isSpecialCard(card)&&Number(card.priceUsd)>0&&
    (!query||leaderboardTextKey([card.name,card.chinese].join(" ")).includes(query)))
    .sort((a,b)=>(Number(b.priceUsd)||0)-(Number(a.priceUsd)||0)||compareVietnamese(a.name,b.name));
  const sorted=matches;
  $("leaderboardActorCount").textContent=String(sorted.length);
  $("leaderboardCountLabel").textContent="thẻ SP · xếp theo USD";
  empty.hidden=sorted.length>0;
  if(!sorted.length)return;
  if(sorted.length>=3){
    podium.hidden=false;list.hidden=sorted.length<=3;if(topLabel)topLabel.hidden=sorted.length<=3;
    const top=sorted.slice(0,3),displayOrder=[top[1],top[0],top[2]];
    displayOrder.forEach(card=>podium.appendChild(makeSPPriceEntry(card,sorted.indexOf(card)+1,true)));
    sorted.slice(3).forEach((card,index)=>list.appendChild(makeSPPriceEntry(card,index+4,false)));
  }else{
    list.hidden=false;sorted.forEach((card,index)=>list.appendChild(makeSPPriceEntry(card,index+1,false)));
  }
}
function renderLeaderboard(){
  const page=$("page-leaderboard");if(!page)return;
  const actorPanel=$("actorRankingPanel"),spPanel=$("spPriceRankingPanel");
  if(actorPanel)actorPanel.hidden=leaderboardView!=="actors";
  if(spPanel)spPanel.hidden=leaderboardView!=="sp";
  document.querySelectorAll("[data-leaderboard-view]").forEach(button=>{
    const active=button.dataset.leaderboardView===leaderboardView;
    button.classList.toggle("active",active);button.setAttribute("aria-selected",String(active));
  });
  if(leaderboardView==="sp")renderSPPriceLeaderboard();
  else renderActorLeaderboard();
}
for(const button of document.querySelectorAll("[data-leaderboard-view]"))button.addEventListener("click",()=>{leaderboardView=button.dataset.leaderboardView==="sp"?"sp":"actors";renderLeaderboard();});
for(const button of document.querySelectorAll("[data-rank-gender]"))button.addEventListener("click",()=>{leaderboardGender=button.dataset.rankGender;renderLeaderboard();});
$("leaderboardSearch")?.addEventListener("input",renderLeaderboard);
$("spPriceSearch")?.addEventListener("input",renderLeaderboard);
$("leaderboardAddCardsBtn").addEventListener("click",()=>{showAppPage("manager");startAddCharacter();});
$("spPriceAddCardBtn")?.addEventListener("click",()=>{showAppPage("manager");startAddCharacter();$("fieldRarity").value="SP";syncCardFormRarity();});
