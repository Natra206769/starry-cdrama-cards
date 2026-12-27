export const STORAGE_KEYS = Object.freeze({
  player: "starry-cbiz-cards-v1",
  tickets: "starry-cdrama-ticket-state-v1",
  preferences: "starry-cdrama-ui-preferences-v1"
});
export const DATABASE = Object.freeze({
  name: "starry-cbiz-manager-db", version: 1, store: "appData", managerRecord: "managerData"
});
export const RARITY_INFO = Object.freeze({
  R:{label:"R · RARE",shortLabel:"Hiếm",color:"#aab5c9",weight:685,luck:25,effect:"r",art:["#67513f","#1c1a1b","#e6c69c"]},
  SR:{label:"SR · SUPER RARE",shortLabel:"Siêu hiếm",color:"#72b6ff",weight:180,luck:50,effect:"sr",art:["#214b57","#101a25","#6ec6c2"]},
  SSR:{label:"SSR · SUPER RARE",shortLabel:"Rất hiếm",color:"#c18aff",weight:80,luck:78,effect:"ssr",art:["#45415e","#171526","#b7a9ef"]},
  UR:{label:"UR · ULTRA RARE",shortLabel:"Cực hiếm",color:"#ffca75",weight:28,luck:88,effect:"ur",art:["#5a3d29","#1b1520","#ffca75"]},
  LR:{label:"LR · LEGENDARY RARE",shortLabel:"Huyền thoại",color:"#ff5b6e",weight:18,luck:94,effect:"lr",art:["#5e2736","#1b111c","#ff8493"]},
  EX:{label:"EX · EXTRA RARE",shortLabel:"Thần thoại",color:"#35d399",weight:8,luck:99,effect:"ex",art:["#145b49","#0d211d","#a7f3d0"]},
  SP:{label:"SP · SPECIAL",shortLabel:"Đặc biệt",color:"#ff85d4",weight:1,luck:100,effect:"sp",art:["#682a67","#190f2b","#ff85d4"]}
});
export const TOTAL_RARITY_WEIGHT=1000;
export const PITY_RARITIES=new Set(["UR","LR","EX"]);
export const PITY_START_AFTER_MISSES=10;
export const PITY_GUARANTEE_AFTER_MISSES=20;
export const STAR_UPGRADE_RULES=Object.freeze({
  1:{rate:80,cost:2,next:2},2:{rate:60,cost:3,next:3},
  3:{rate:40,cost:4,next:4},4:{rate:25,cost:6,next:5}
});
export const LEADERBOARD_RARITY_POINTS=Object.freeze({R:3,SR:5,SSR:8,UR:11,LR:15,EX:20});
export const TICKET_INTERVAL_MS=60*60*1000;
export const DEFAULT_MANAGER_DATA=Object.freeze({
  raritySchemaVersion:3,custom:[],overrides:{},hidden:[],deleted:[],
  actorMetadata:{},movieMetadata:{},moviePreferences:{},collectionPresets:[]
});
export const DEFAULT_UI_PREFERENCES=Object.freeze({theme:"classic",density:"comfortable"});

export function normalizedSearchKey(value){
  return String(value??"").replace(/[Đđ]/g,"d").normalize("NFD")
    .replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("vi").replace(/\s+/g," ").trim();
}
export function isGenericCollectionTitle(value){
  return new Set(["bo suu tap chan dung","bo suu tap","chan dung su kien"]).has(normalizedSearchKey(value));
}
export function isSpecialCard(card){return String(card?.rarity||"").toUpperCase()==="SP";}
export function normalizePlayerState(saved){
  const raw=saved&&typeof saved==="object"&&!Array.isArray(saved)?saved:{};
  const owned=raw.owned&&typeof raw.owned==="object"&&!Array.isArray(raw.owned)?{...raw.owned}:{};
  const favorites=Array.isArray(raw.favorites)?[...new Set(raw.favorites.map(String))]:[];
  const source=raw.cardProgress&&typeof raw.cardProgress==="object"&&!Array.isArray(raw.cardProgress)?raw.cardProgress:{};
  const cardProgress={};
  for(const [id,value] of Object.entries(source)){
    if(!value||typeof value!=="object"||Array.isArray(value))continue;
    cardProgress[id]={stars:Math.max(1,Math.min(5,Math.floor(Number(value.stars)||1)))};
  }
  return {owned,favorites,cardProgress};
}
export function normalizeManagerData(saved){
  const raw=saved&&typeof saved==="object"&&!Array.isArray(saved)?saved:{};
  const fromRaritySchemaVersion=Number(raw.raritySchemaVersion||0);
  const legacyRarityMap=fromRaritySchemaVersion<2
    ?{"SSR+":"UR",UR:"LR",SP:"EX",MR:"EX"}
    :{MR:"EX"};
  const normalizeManagedCard=card=>{
    const clean={...(card&&typeof card==="object"?card:{})};
    if(fromRaritySchemaVersion<3){
      const migrated=legacyRarityMap[String(clean.rarity||"").toUpperCase()];
      if(migrated)clean.rarity=migrated;
    }
    if(String(clean.rarity||"").toUpperCase()==="N")clean.rarity="R";
    delete clean.costume;delete clean.quote;delete clean.style;
    const year=Number(clean.birthYear);
    clean.birthYear=Number.isInteger(year)&&year>=1900&&year<=new Date().getFullYear()?year:null;
    const price=Number(clean.priceUsd);
    clean.priceUsd=Number.isFinite(price)&&price>0?Math.round(price*100)/100:null;
    return clean;
  };
  const rawOverrides=raw.overrides&&typeof raw.overrides==="object"&&!Array.isArray(raw.overrides)?raw.overrides:{};
  return {
    ...DEFAULT_MANAGER_DATA,...raw,
    raritySchemaVersion:3,
    custom:Array.isArray(raw.custom)?raw.custom.map(normalizeManagedCard):[],
    overrides:Object.fromEntries(Object.entries(rawOverrides).map(([id,card])=>[id,normalizeManagedCard(card)])),
    hidden:Array.isArray(raw.hidden)?raw.hidden:[],deleted:Array.isArray(raw.deleted)?raw.deleted:[],
    actorMetadata:raw.actorMetadata&&typeof raw.actorMetadata==="object"&&!Array.isArray(raw.actorMetadata)?raw.actorMetadata:{},
    movieMetadata:raw.movieMetadata&&typeof raw.movieMetadata==="object"&&!Array.isArray(raw.movieMetadata)?raw.movieMetadata:{},
    moviePreferences:raw.moviePreferences&&typeof raw.moviePreferences==="object"&&!Array.isArray(raw.moviePreferences)?raw.moviePreferences:{},
    collectionPresets:Array.isArray(raw.collectionPresets)?raw.collectionPresets:[]
  };
}
export function composeManagerEntries(baseCards,managerData){
  const manager=normalizeManagerData(managerData),deleted=new Set(manager.deleted),hidden=new Set(manager.hidden);
  const baseIds=new Set(baseCards.map(card=>card.id));
  const entries=baseCards.filter(card=>!deleted.has(card.id)).map(card=>({
    ...card,...(manager.overrides[card.id]||{}),_builtIn:true,_hidden:hidden.has(card.id)
  }));
  for(const card of manager.custom)if(card&&card.id&&!baseIds.has(card.id)&&!deleted.has(card.id)){
    entries.push({...card,_builtIn:false,_hidden:false});
  }
  return entries;
}
export function composeCatalog(baseCards,managerData){
  return composeManagerEntries(baseCards,managerData).filter(card=>!card._hidden)
    .map(({_builtIn,_hidden,...card})=>card);
}
export function localDayKey(timestamp=Date.now()){
  const d=new Date(timestamp);
  return String(d.getFullYear())+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
}
export function accrueHourlyTickets(saved,now=Date.now()){
  const state={...saved,completedMovies:{...(saved.completedMovies||{})}},today=localDayKey(now);
  if(state.day!==today){state.day=today;state.earnedToday=0;}
  const due=Math.floor(Math.max(0,now-state.lastAccrualAt)/TICKET_INTERVAL_MS);
  if(due>0){state.tickets+=due*3;state.earnedToday+=due*3;state.lastAccrualAt+=due*TICKET_INTERVAL_MS;}
  return state;
}
export function normalizeTicketState(saved,now=Date.now()){
  const today=localDayKey(now);
  if(!saved||typeof saved!=="object"||!Number.isFinite(Number(saved.lastAccrualAt))){
    return {tickets:1,movieTickets:0,earnedToday:1,day:today,lastAccrualAt:now,missedRareDraws:0,completedMovies:{}};
  }
  const state={
    tickets:Math.max(0,Math.floor(Number(saved.tickets)||0)),
    movieTickets:Math.max(0,Math.floor(Number(saved.movieTickets)||0)),
    earnedToday:Math.max(0,Math.floor(Number(saved.earnedToday)||0)),
    day:typeof saved.day==="string"?saved.day:today,
    lastAccrualAt:Math.min(now,Math.max(0,Number(saved.lastAccrualAt)||now)),
    missedRareDraws:Math.max(0,Math.min(19,Math.floor(Number(saved.missedRareDraws)||0))),
    completedMovies:saved.completedMovies&&typeof saved.completedMovies==="object"&&!Array.isArray(saved.completedMovies)?{...saved.completedMovies}:{}
  };
  return accrueHourlyTickets(state,now);
}
export function getAvailableRarityWeights(pool){
  const available=Object.entries(RARITY_INFO).filter(([rarity,info])=>info.weight>0&&pool.some(card=>card.rarity===rarity));
  if(!available.length)return [];
  const hasSP=available.some(([rarity])=>rarity==="SP");
  const nonSP=available.filter(([rarity])=>rarity!=="SP");
  const nonSPTotal=nonSP.reduce((sum,[,info])=>sum+info.weight,0);
  if(hasSP&&nonSPTotal===0)return available.map(([rarity,info])=>({rarity,weight:rarity==="SP"?TOTAL_RARITY_WEIGHT:0,info}));
  if(hasSP)return available.map(([rarity,info])=>({rarity,info,weight:rarity==="SP"?1:info.weight*(999/nonSPTotal)}));
  const total=available.reduce((sum,[,info])=>sum+info.weight,0);
  return available.map(([rarity,info])=>({rarity,info,weight:total?info.weight*TOTAL_RARITY_WEIGHT/total:0}));
}
export function getPityAdjustedRarityWeights(pool,misses=0){
  const available=getAvailableRarityWeights(pool),total=available.reduce((sum,item)=>sum+item.weight,0);
  if(!total)return [];
  const rare=available.filter(item=>PITY_RARITIES.has(item.rarity)),common=available.filter(item=>!PITY_RARITIES.has(item.rarity));
  const rareBase=rare.reduce((sum,item)=>sum+item.weight,0),commonBase=common.reduce((sum,item)=>sum+item.weight,0);
  if(!rareBase||!commonBase)return available;
  const base=rareBase/total;
  let probability=base;
  if(misses>=PITY_START_AFTER_MISSES){
    const steps=Math.min(PITY_GUARANTEE_AFTER_MISSES-PITY_START_AFTER_MISSES,misses-PITY_START_AFTER_MISSES+1);
    probability=base+(1-base)*steps/(PITY_GUARANTEE_AFTER_MISSES-PITY_START_AFTER_MISSES);
  }
  return available.map(item=>({...item,weight:PITY_RARITIES.has(item.rarity)
    ?item.weight*(probability*total/rareBase)
    :item.weight*((1-probability)*total/commonBase)}));
}
export function weightedDraw(pool,misses=0,usePity=true,random=Math.random){
  if(!Array.isArray(pool)||!pool.length)return null;
  const weights=usePity?getPityAdjustedRarityWeights(pool,misses):getAvailableRarityWeights(pool);
  const total=weights.reduce((sum,item)=>sum+item.weight,0);
  if(!(total>0))return null;
  let roll=random()*total,chosen=weights[0].rarity;
  for(const item of weights){roll-=item.weight;if(roll<0){chosen=item.rarity;break;}}
  const tierPool=pool.filter(card=>card.rarity===chosen);
  return tierPool[Math.floor(random()*tierPool.length)]||null;
}
export function recordPityResult(misses,rarity,catalog){
  const hasRare=catalog.some(card=>PITY_RARITIES.has(String(card.rarity||"").toUpperCase()));
  if(!hasRare||PITY_RARITIES.has(String(rarity||"").toUpperCase()))return 0;
  return Math.min(19,Math.max(0,misses)+1);
}
export function movieCompletionSnapshot(name,catalog,player){
  const key=normalizedSearchKey(name);
  if(!key||isGenericCollectionTitle(name))return {key,complete:false};
  const list=catalog.filter(card=>!isSpecialCard(card)&&normalizedSearchKey(card.movie)===key);
  return {key,complete:list.length>0&&list.every(card=>(Number(player.owned[card.id])||0)>0)};
}
export function rewardCompletedMovies(previous,catalog,player,ticketState){
  const next={...ticketState,completedMovies:{...(ticketState.completedMovies||{})}},rewarded=[];
  for(const [key,wasComplete] of previous){
    if(!key||wasComplete||next.completedMovies[key])continue;
    const name=catalog.find(card=>normalizedSearchKey(card.movie)===key)?.movie||key;
    if(!movieCompletionSnapshot(name,catalog,player).complete)continue;
    next.tickets+=15;next.completedMovies[key]=true;rewarded.push(name);
  }
  return {ticketState:next,rewarded};
}
export function countExchangeableCopies(catalog,player){
  return catalog.filter(card=>!isSpecialCard(card)).reduce((sum,card)=>sum+Math.max(0,Math.floor(Number(player.owned[card.id])||0)-1),0);
}
export function sortExchangeableCards(catalog,player){
  return catalog.filter(card=>!isSpecialCard(card)&&(Number(player.owned[card.id])||0)>1).sort((a,b)=>{
    const ac=Math.max(0,Math.floor(Number(player.owned[a.id])||0)-1),bc=Math.max(0,Math.floor(Number(player.owned[b.id])||0)-1);
    return bc-ac||String(a.name).localeCompare(String(b.name),"vi")||String(a.movie).localeCompare(String(b.movie),"vi");
  });
}
export function exchangeDuplicates(selection,catalog,player,tickets){
  const selected=Object.entries(selection).filter(([,n])=>Number(n)>0),total=selected.reduce((sum,[,n])=>sum+Math.floor(Number(n)||0),0);
  if(total<5||total%5!==0)throw new Error("Số bản sao đổi phải là bội số của 5.");
  const owned={...player.owned};
  for(const [id,raw] of selected){
    const count=Math.floor(Number(raw)||0),current=Math.max(0,Math.floor(Number(owned[id])||0));
    const card=catalog.find(item=>item.id===id);
    if(!card||isSpecialCard(card)||current-count<1)throw new Error("Mỗi thẻ phải giữ lại ít nhất một bản sao.");
    owned[id]=current-count;
  }
  return {playerState:{...player,owned},ticketState:{...tickets,movieTickets:tickets.movieTickets+total/5},ticketCount:total/5,exchangedCopies:total};
}
export function getUpgradeProgress(player,id){
  return {stars:Math.max(1,Math.min(5,Math.floor(Number(player.cardProgress?.[id]?.stars)||1)))};
}
export function attemptStarUpgrade(player,id,random=Math.random){
  const owned=Math.max(0,Math.floor(Number(player.owned[id])||0)),progress=getUpgradeProgress(player,id),rule=STAR_UPGRADE_RULES[progress.stars];
  if(!rule)throw new Error("Thẻ đã đạt tối đa 5 sao.");
  if(owned-1<rule.cost)throw new Error("Không đủ bản sao cùng thẻ để nâng sao.");
  const success=random()*100<rule.rate,nextOwned={...player.owned,[id]:owned-rule.cost};
  const cardProgress={...(player.cardProgress||{}),[id]:{stars:success?rule.next:progress.stars}};
  return {playerState:{...player,owned:nextOwned,cardProgress},success,rule,stars:success?rule.next:progress.stars};
}
export function rarityPoints(card){return LEADERBOARD_RARITY_POINTS[String(card.rarity||"R").toUpperCase()]??3;}
export function buildActorRankingData(catalog){
  const groups=new Map();
  for(const card of catalog){
    if(isSpecialCard(card))continue;
    const key=normalizedSearchKey(card.name);if(!key)continue;
    if(!groups.has(key))groups.set(key,{key,name:String(card.name||"").trim(),cards:[],genderCounts:{male:0,female:0},movies:new Set(),birthYear:card.birthYear||null});
    const actor=groups.get(key);actor.cards.push(card);
    if(!actor.birthYear&&card.birthYear)actor.birthYear=card.birthYear;
    if(card.movie&&!isGenericCollectionTitle(card.movie))actor.movies.add(normalizedSearchKey(card.movie));
  }
  return [...groups.values()].map(actor=>{
    const unique=new Map();
    actor.cards.forEach((card,index)=>{
      const identity=[normalizedSearchKey(card.movie),normalizedSearchKey(card.role),String(card.rarity||"R").toUpperCase()].join("::");
      unique.set(identity||String(card.id||index),card);
    });
    actor.systemCards=[...unique.values()];
    for(const card of actor.systemCards)if(card.gender==="male"||card.gender==="female")actor.genderCounts[card.gender]++;
    actor.gender=actor.genderCounts.female>actor.genderCounts.male?"female":actor.genderCounts.male>actor.genderCounts.female?"male":
      (actor.systemCards.find(card=>["male","female"].includes(card.gender))?.gender||"other");
    actor.filmCount=actor.movies.size;
    actor.catalogCardPoints=actor.systemCards.reduce((sum,card)=>sum+rarityPoints(card),0);
    actor.cardCount=actor.systemCards.length;
    actor.filmBonusPerFilm=actor.filmCount>=10?1:actor.filmCount>=5?0.75:actor.filmCount>=3?0.5:0;
    actor.beautyScore=actor.filmCount===1?actor.catalogCardPoints:actor.filmCount>1
      ?actor.catalogCardPoints/actor.filmCount+actor.filmCount*actor.filmBonusPerFilm:0;
    return actor;
  });
}
export function buildSpecialRankingData(catalog){
  return catalog.filter(card=>isSpecialCard(card)&&Number(card.priceUsd)>0).slice()
    .sort((a,b)=>(Number(b.priceUsd)||0)-(Number(a.priceUsd)||0)||String(a.name).localeCompare(String(b.name),"vi"));
}
export function normalizeUiPreferences(value){
  const raw=value&&typeof value==="object"?value:{},themes=["classic","rose","ocean","jade","violet"];
  return {theme:themes.includes(raw.theme)?raw.theme:"classic",density:raw.density==="compact"?"compact":"comfortable"};
}
export function validateBackup(backup){
  if(!backup||backup.app!=="Starry C-Drama Cards"||!backup.managerData||typeof backup.managerData!=="object"||
    !backup.state||typeof backup.state!=="object"||Array.isArray(backup.state))
    throw new Error("Tệp không đúng định dạng sao lưu của Starry C-Drama Cards.");
  return {
    managerData:normalizeManagerData(backup.managerData),state:normalizePlayerState(backup.state),
    ticketState:backup.ticketState&&typeof backup.ticketState==="object"?backup.ticketState:null,
    uiPreferences:normalizeUiPreferences(backup.uiPreferences),createdAt:backup.createdAt||null,version:Number(backup.version)||1
  };
}
export function formatUsdPrice(value){
  const price=Number(value);
  return Number.isFinite(price)&&price>0?new Intl.NumberFormat("de-DE",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(price):"Chưa đặt giá";
}
export function makeInitials(chinese,name){
  return (chinese&&String(chinese).trim()?Array.from(String(chinese).trim()).slice(-2).join(""):
    String(name||"").trim().split(/\s+/).slice(-2).map(part=>Array.from(part)[0]||"").join(""))||"✦";
}
