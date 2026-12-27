import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  Album, Award, Check, ChevronRight, Coins, Download, Film, Gem, Heart, Home,
  ImagePlus, Layers, Save, Search, Settings, ShieldCheck, Sparkles, Star,
  Trash2, Upload, Users, X
} from "lucide-react";
import baseCharacters from "../data/baseCharacters.js";
import {
  RARITY_INFO, STAR_UPGRADE_RULES, accrueHourlyTickets, attemptStarUpgrade,
  buildActorRankingData, buildSpecialRankingData, countExchangeableCopies,
  composeManagerEntries, exchangeDuplicates, formatUsdPrice, getUpgradeProgress, isGenericCollectionTitle,
  isSpecialCard, makeInitials, movieCompletionSnapshot, normalizedSearchKey,
  normalizeManagerData, recordPityResult, rewardCompletedMovies, sortExchangeableCards,
  validateBackup, weightedDraw
} from "../domain/gameRules.js";
import {
  createLegacyBackup, readLegacyLocalData, readLegacyManagerData,
  writeLegacyLocalData, writeLegacyManagerData
} from "../services/storage/legacyStorage.js";
import {
  hydrateGame, markLocalClean, markManagerClean, setLastDraw, setManagerData,
  setNotice, setPlayer, setPreferences, setTickets
} from "./gameSlice.js";

const NAV=[
  {id:"home",label:"Tổng quan",icon:Home},{id:"summon",label:"Triệu hồi",icon:Sparkles},
  {id:"collection",label:"Thư viện",icon:Album},{id:"showcase",label:"Trưng bày",icon:Layers},
  {id:"upgrade",label:"Nâng sao",icon:Star},{id:"ranking",label:"Xếp hạng",icon:Award},
  {id:"manager",label:"Quản lý thẻ",icon:Users},{id:"settings",label:"Cài đặt",icon:Settings}
];
function CardImage({card,className=""}){
  const [src,setSrc]=useState(card.photo||"");
  useEffect(()=>setSrc(card.photo||""),[card.photo]);
  const info=RARITY_INFO[card.rarity]||RARITY_INFO.R;
  return <div className={"card-art "+className} style={{"--rarity":info.color,"--art-one":card.art1||info.art[0],"--art-two":card.art2||info.art[1],"--accent":card.accent||info.color}}>
    <span className="card-initials">{card.initials||makeInitials(card.chinese,card.name)}</span>
    {src&&<img src={src} alt={card.name} loading="lazy" onError={()=>setSrc(src===card.photo&&card.photoFallback?card.photoFallback:"")}/>}
    <span className="card-art-tier">{card.rarity}</span>
  </div>;
}
function CardTile({card,count=0,stars=1,onClick,favourite=false}){
  const info=RARITY_INFO[card.rarity]||RARITY_INFO.R;
  return <button type="button" className="card-tile" style={{"--rarity":info.color}} onClick={onClick}>
    <CardImage card={card}/>
    <span className="card-tile-copy"><span className="card-tier">{card.rarity} · {info.shortLabel}</span>
      <strong>{card.name}</strong><small>{isSpecialCard(card)?formatUsdPrice(card.priceUsd):[card.movie,card.role].filter(Boolean).join(" · ")}</small>
      <span className="card-tile-footer">{count>0?<b>×{count}</b>:<i>Chưa sở hữu</i>}{favourite&&<Heart size={13} fill="currentColor"/>}
      {count>0&&<span className="stars">{"★".repeat(stars)}{"☆".repeat(5-stars)}</span>}</span>
    </span>
  </button>;
}
function Heading({kicker,title,description,action}){
  return <div className="section-heading"><div><span className="eyebrow">{kicker}</span><h1>{title}</h1>{description&&<p>{description}</p>}</div>{action}</div>;
}
function Empty({title,description}){
  return <div className="empty-state"><Sparkles size={24}/><strong>{title}</strong><p>{description}</p></div>;
}
function Stat({icon:Icon,label,value}){
  return <div className="stat-card"><span className="stat-icon"><Icon size={17}/></span><small>{label}</small><strong>{value}</strong></div>;
}
function Detail({card,player,onClose,onFavorite}){
  if(!card)return null;
  const count=Number(player.owned[card.id])||0,progress=getUpgradeProgress(player,card.id);
  return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}>
    <section className="detail-modal" role="dialog" aria-modal="true" aria-label={"Hồ sơ "+card.name}>
      <button className="icon-button modal-close" onClick={onClose} aria-label="Đóng"><X/></button>
      <div className="detail-visual"><CardImage card={card}/></div>
      <div className="detail-copy"><span className="eyebrow">{card.rarity} · {RARITY_INFO[card.rarity]?.shortLabel}</span><h2>{card.name}</h2>
        {card.chinese&&<p className="chinese">{card.chinese}</p>}
        <p>{isSpecialCard(card)?"Thẻ trưng bày SP":[card.movie,card.role].filter(Boolean).join(" · ")}</p>
        <p>{card.birthYear?"Sinh năm "+card.birthYear:"Năm sinh chưa cập nhật"}</p>
        <div className="detail-metrics"><span><b>{count}</b><small>Bản sở hữu</small></span><span><b>{progress.stars}/5</b><small>Cấp sao</small></span></div>
        <button className="secondary-button" onClick={()=>onFavorite(card.id)}><Heart size={16}/>{player.favorites.includes(card.id)?"Bỏ yêu thích":"Thêm yêu thích"}</button>
        {card.photoCredit&&<small className="photo-credit">{card.photoCredit} · {card.photoLicense||"Nguồn ảnh"}</small>}
      </div>
    </section>
  </div>;
}
function HomePage({cards,player,tickets,onNavigate}){
  const collectible=cards.filter(card=>!isSpecialCard(card));
  const owned=collectible.filter(card=>(Number(player.owned[card.id])||0)>0);
  const copies=Object.values(player.owned).reduce((sum,n)=>sum+Math.max(0,Number(n)||0),0);
  const progress=collectible.length?Math.round(owned.length/collectible.length*100):0;
  return <div className="page-stack">
    <section className="hero-panel"><div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/>
      <div className="hero-copy"><span className="eyebrow">STARRY · DRAMA COLLECTION</span><h1>Mỗi lá bài là<br/><em>một câu chuyện.</em></h1>
        <p>Không gian lưu giữ những nhân vật và bộ phim bạn yêu thích.</p>
        <button className="primary-button" onClick={()=>onNavigate("summon")}><Sparkles size={16}/>Triệu hồi thẻ</button>
      </div><div className="hero-crystal"><Gem size={84} strokeWidth={1}/><span>V14</span></div>
    </section>
    <div className="stats-grid"><Stat icon={Album} label="Thẻ đã sở hữu" value={owned.length+" / "+collectible.length}/>
      <Stat icon={Layers} label="Tổng bản sao" value={copies.toLocaleString("vi-VN")}/>
      <Stat icon={Coins} label="Vé triệu hồi" value={tickets.tickets.toLocaleString("vi-VN")}/>
      <Stat icon={Film} label="Vé quay theo phim" value={tickets.movieTickets.toLocaleString("vi-VN")}/>
    </div>
    <section className="panel"><div className="panel-heading"><div><span className="eyebrow">COLLECTION STATUS</span><h2>Tiến độ sưu tầm</h2></div><strong className="progress-number">{progress}%</strong></div>
      <div className="progress-track"><span style={{width:progress+"%"}}/></div>
      <div className="rarity-summary">{Object.keys(RARITY_INFO).map(tier=><div key={tier} className="rarity-count" style={{"--rarity":RARITY_INFO[tier].color}}><b>{tier}</b><span>{cards.filter(card=>card.rarity===tier).length}</span></div>)}</div>
    </section>
    <section className="panel"><div className="panel-heading"><div><span className="eyebrow">YOUR LIBRARY</span><h2>Thẻ trong thư viện</h2></div><button className="text-button" onClick={()=>onNavigate("collection")}>Mở thư viện <ChevronRight size={15}/></button></div>
      {owned.length?<div className="card-grid compact-grid">{owned.slice(0,4).map(card=><CardTile key={card.id} card={card} count={Number(player.owned[card.id])||0} stars={getUpgradeProgress(player,card.id).stars} onClick={()=>onNavigate("collection")}/>)}</div>
      :<Empty title="Thư viện đang chờ những lá bài đầu tiên" description="Mở thẻ để bắt đầu xây dựng bộ sưu tập."/>}
    </section>
  </div>;
}
function SummonPage({cards,player,tickets,onDraw,onExchange,lastDraw,busy}){
  const [movie,setMovie]=useState(""),[selection,setSelection]=useState({}),[query,setQuery]=useState(""),[message,setMessage]=useState("");
  const exchangeable=useMemo(()=>sortExchangeableCards(cards,player),[cards,player]);
  const total=Object.values(selection).reduce((sum,n)=>sum+Math.max(0,Number(n)||0),0);
  const movies=useMemo(()=>{
    const map=new Map();
    cards.filter(card=>!isSpecialCard(card)).forEach(card=>{
      const key=normalizedSearchKey(card.movie);if(!key||isGenericCollectionTitle(card.movie))return;
      if(!map.has(key))map.set(key,{name:card.movie,count:0});map.get(key).count++;
    });
    return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name,"vi"));
  },[cards]);
  const confirmExchange=()=>{
    try{onExchange(selection);setSelection({});setMessage("Đã đổi "+total+" bản sao thành "+total/5+" vé phim.");}
    catch(error){setMessage(error.message);}
  };
  return <div className="page-stack"><Heading kicker="SUMMONING GATE" title="Triệu hồi" description="Mỗi giờ tự nhận 3 vé. Không giới hạn số vé tích lũy."/>
    <section className="summon-layout"><div className="summon-stage">
      {lastDraw.length?<div className="result-grid">{lastDraw.map((card,i)=><div className="result-card" key={card.id+"-"+i} style={{"--rarity":RARITY_INFO[card.rarity]?.color}}>
        <CardImage card={card}/><b>{card.rarity}</b><strong>{card.name}</strong><small>{card.movie||formatUsdPrice(card.priceUsd)}</small>
      </div>)}</div>:<div className="summon-emblem"><Sparkles size={54}/><span>STARRY</span><small>THE NEXT CARD IS WAITING</small></div>}
      <div className="summon-actions"><button className="primary-button" onClick={()=>onDraw(1)} disabled={busy||tickets.tickets<1}>Mở 1 thẻ · 1 vé</button>
        <button className="primary-button" onClick={()=>onDraw(3)} disabled={busy||tickets.tickets<3}>Mở 3 thẻ · 3 vé</button></div>
      <div className="draw-odds"><span className="eyebrow">TỈ LỆ HIỆN TẠI</span>{Object.entries(RARITY_INFO).map(([tier,info])=><span key={tier} style={{"--rarity":info.color}}>{tier}</span>)}
        <small>Pity UR / LR / EX: {tickets.missedRareDraws}/20 lượt hụt</small></div>
    </div>
    <div className="panel targeted-panel"><span className="eyebrow">MOVIE SELECT</span><h2>Quay theo phim</h2>
      <p>Dùng 1 vé phim để nhận ngẫu nhiên một thẻ thuộc phim đã chọn.</p>
      <select value={movie} onChange={e=>setMovie(e.target.value)}><option value="">Chọn phim muốn sưu tầm</option>{movies.map(item=><option key={item.name} value={item.name}>{item.name} · {item.count} thẻ</option>)}</select>
      <button className="secondary-button full-button" onClick={()=>onDraw(1,movie)} disabled={busy||!movie||tickets.movieTickets<1}>Quay 1 thẻ phim · 1 vé phim</button>
      <div className="ticket-balance"><b>{tickets.movieTickets}</b><span>vé quay theo phim</span></div>
    </div></section>
    <section className="panel"><div className="panel-heading"><div><span className="eyebrow">DUPLICATE EXCHANGE</span><h2>Đổi bản sao trùng</h2></div><strong className="progress-number">{countExchangeableCopies(cards,player)}</strong></div>
      <p className="muted">5 bản sao trùng = 1 vé quay theo phim. Mỗi thẻ luôn giữ lại ít nhất 1 bản.</p>
      <div className="exchange-list">{exchangeable.filter(card=>normalizedSearchKey([card.name,card.movie,card.rarity].join(" ")).includes(normalizedSearchKey(query))).map(card=>{
        const available=Math.max(0,Math.floor(Number(player.owned[card.id])||0)-1);
        return <label className="exchange-row" key={card.id}><span><b>{card.name}</b><small>{card.movie} · {card.rarity} · có thể đổi {available}</small></span>
          <input type="number" min="0" max={available} value={selection[card.id]??0}
            onChange={e=>setSelection(prev=>({...prev,[card.id]:Math.min(available,Math.max(0,Math.floor(Number(e.target.value)||0)))}))}/></label>;
      })}{!exchangeable.length&&<Empty title="Chưa có bản sao trùng" description="Bản sao ngoài thẻ đầu tiên có thể đổi thành vé phim."/>}</div>
      <div className="exchange-footer"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tìm thẻ..."/>
        <span>{total} bản sao · {Math.floor(total/5)} vé</span><button className="secondary-button" disabled={total<5||total%5!==0} onClick={confirmExchange}>Xác nhận đổi</button></div>
      {message&&<p className="inline-message">{message}</p>}
    </section>
  </div>;
}
function CollectionPage({cards,player,onSelect}){
  const [mode,setMode]=useState("owned"),[query,setQuery]=useState(""),[tier,setTier]=useState("all");
  const filtered=cards.filter(card=>!isSpecialCard(card)).filter(card=>mode==="catalog"||(Number(player.owned[card.id])||0)>0)
    .filter(card=>tier==="all"||card.rarity===tier)
    .filter(card=>!query||normalizedSearchKey([card.name,card.chinese,card.movie,card.role,card.rarity].join(" ")).includes(normalizedSearchKey(query)))
    .sort((a,b)=>a.name.localeCompare(b.name,"vi")||a.movie.localeCompare(b.movie,"vi"));
  return <div className="page-stack"><Heading kicker="DRAMA LIBRARY" title="Thư viện thẻ" description="Tìm kiếm theo diễn viên, phim, vai diễn hoặc cấp hiếm."/>
    <section className="panel"><div className="toolbar"><div className="segmented"><button className={mode==="owned"?"active":""} onClick={()=>setMode("owned")}>Của tôi</button><button className={mode==="catalog"?"active":""} onClick={()=>setMode("catalog")}>Toàn bộ kho</button></div>
      <label className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tìm diễn viên / phim..."/></label>
      <select value={tier} onChange={e=>setTier(e.target.value)}><option value="all">Tất cả cấp</option>{Object.keys(RARITY_INFO).filter(x=>x!=="SP").map(x=><option key={x}>{x}</option>)}</select></div>
      <div className="collection-count">{filtered.length} phiên bản thẻ</div>
      {filtered.length?<div className="card-grid">{filtered.map(card=><CardTile key={card.id} card={card} count={Number(player.owned[card.id])||0}
        stars={getUpgradeProgress(player,card.id).stars} favourite={player.favorites.includes(card.id)} onClick={()=>onSelect(card)}/>)}</div>
        :<Empty title="Không tìm thấy thẻ" description="Thử thay đổi từ khóa hoặc chế độ xem."/>}
    </section></div>;
}
function ShowcasePage({cards,onSelect}){
  const [rareIndex,setRareIndex]=useState(0),[spIndex,setSpIndex]=useState(0);
  useEffect(()=>{const t=window.setInterval(()=>{setRareIndex(n=>n+1);setSpIndex(n=>n+1);},5000);return ()=>window.clearInterval(t);},[]);
  const gallery=(title,description,pool,index)=><section className="panel showcase-section" key={title}><div className="panel-heading"><div><span className="eyebrow">CURATED DISPLAY</span><h2>{title}</h2><p className="muted">{description}</p></div><span className="pill-count">{pool.length} thẻ</span></div>
    {pool.length?<div className="showcase-grid">{[0,1,2].map(i=>pool[(index+i)%pool.length]).map((card,i)=><button key={card.id+"-"+i} className={"showcase-card showcase-position-"+i} onClick={()=>onSelect(card)}><CardImage card={card}/><span><b>{card.rarity}</b><strong>{card.name}</strong><small>{isSpecialCard(card)?formatUsdPrice(card.priceUsd):card.movie}</small></span></button>)}</div>
      :<Empty title="Chưa có thẻ trong khu trưng bày" description="Thêm thẻ có cấp tương ứng để xuất hiện tại đây."/>}</section>;
  return <div className="page-stack"><Heading kicker="THE STAR GALLERY" title="Trưng bày" description="Hai không gian riêng cho thẻ hiếm và thẻ đặc biệt."/>
    {gallery("LR · EX","Bộ sưu tập huyền thoại và thần thoại.",cards.filter(card=>["LR","EX"].includes(card.rarity)),rareIndex)}
    {gallery("SP COLLECTION","Khu vực trưng bày riêng dành cho SP.",cards.filter(card=>card.rarity==="SP"),spIndex)}</div>;
}
function UpgradePage({cards,player,onUpgrade}){
  const [query,setQuery]=useState(""),[selected,setSelected]=useState("");
  const owned=cards.filter(card=>!isSpecialCard(card)&&(Number(player.owned[card.id])||0)>0)
    .filter(card=>normalizedSearchKey([card.name,card.movie,card.role].join(" ")).includes(normalizedSearchKey(query)))
    .sort((a,b)=>a.name.localeCompare(b.name,"vi"));
  const card=owned.find(item=>item.id===selected)||owned[0],progress=card?getUpgradeProgress(player,card.id):{stars:1};
  const rule=STAR_UPGRADE_RULES[progress.stars],available=card?Math.max(0,Number(player.owned[card.id])-1):0;
  return <div className="page-stack"><Heading kicker="STAR ASCENSION" title="Nâng sao" description="Thất bại vẫn tiêu hao nguyên liệu; thẻ chính được giữ lại."/>
    <section className="upgrade-layout"><div className="panel"><label className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tìm thẻ đã sở hữu..."/></label>
      <div className="upgrade-list">{owned.map(item=><button key={item.id} className={card?.id===item.id?"upgrade-option selected":"upgrade-option"} onClick={()=>setSelected(item.id)}>
        <span className="upgrade-tier" style={{"--rarity":RARITY_INFO[item.rarity]?.color}}>{item.rarity}</span><span><b>{item.name}</b><small>{item.movie} · ×{player.owned[item.id]}</small></span><strong>{"★".repeat(getUpgradeProgress(player,item.id).stars)}</strong></button>)}</div>
    </div>
    {card?<div className="panel upgrade-workbench"><div className="upgrade-preview"><CardImage card={card}/><div className="star-foil">{"★".repeat(progress.stars)}{"☆".repeat(5-progress.stars)}</div></div>
      <span className="eyebrow">ASCENSION RITUAL</span><h2>{card.name}</h2><p>{card.movie} · {card.rarity}</p><div className="upgrade-stars">{"★".repeat(progress.stars)}{"☆".repeat(5-progress.stars)}</div>
      {rule?<><p>{progress.stars}★ → {rule.next}★ · tỷ lệ {rule.rate}%</p><p>Cần {rule.cost} bản sao · hiện có thể dùng {available}</p><button className="primary-button full-button" disabled={available<rule.cost} onClick={()=>onUpgrade(card)}>Tiến hành nâng sao</button></>
        :<p className="success-note"><Check size={16}/>Đã đạt tối đa 5 sao.</p>}</div>
      :<div className="panel"><Empty title="Chưa có thẻ để nâng" description="Hãy sở hữu thẻ và các bản sao của chính thẻ đó."/></div>}</section></div>;
}
function RankingPage({cards,onSelect}){
  const [view,setView]=useState("actors"),[gender,setGender]=useState("all"),[query,setQuery]=useState("");
  const actors=useMemo(()=>buildActorRankingData(cards).filter(a=>a.filmCount>0&&(gender==="all"||a.gender===gender)&&
    (!query||normalizedSearchKey(a.name).includes(normalizedSearchKey(query))))
    .sort((a,b)=>b.beautyScore-a.beautyScore||b.filmCount-a.filmCount||b.catalogCardPoints-a.catalogCardPoints||a.name.localeCompare(b.name,"vi")).slice(0,100),[cards,gender,query]);
  const specials=useMemo(()=>buildSpecialRankingData(cards).filter(c=>!query||normalizedSearchKey([c.name,c.chinese].join(" ")).includes(normalizedSearchKey(query))),[cards,query]);
  return <div className="page-stack"><Heading kicker="STAR LEADERBOARD" title="Xếp hạng" description="Bảng diễn viên và bảng giá thẻ SP được tính riêng."/>
    <div className="segmented wide-segmented"><button className={view==="actors"?"active":""} onClick={()=>setView("actors")}>Diễn viên · Top 100</button><button className={view==="sp"?"active":""} onClick={()=>setView("sp")}>Thẻ SP · Giá USD</button></div>
    <section className="panel"><div className="toolbar"><label className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tìm kiếm..."/></label>
      {view==="actors"&&<select value={gender} onChange={e=>setGender(e.target.value)}><option value="all">Tất cả</option><option value="male">Nam</option><option value="female">Nữ</option></select>}</div>
      {view==="actors"?<><p className="muted">Điểm diễn viên: 1 phim = P; từ 2 phim = P/N + N × điểm cộng mỗi phim. P là tổng điểm các thẻ phân biệt.</p>
        <div className="ranking-list">{actors.map((actor,i)=><button key={actor.key} className="ranking-row" onClick={()=>onSelect(actor.systemCards[0])}>
          <b className="rank-number">{String(i+1).padStart(2,"0")}</b><span className="ranking-avatar">{actor.systemCards[0]?.initials||makeInitials("",actor.name)}</span>
          <span className="ranking-copy"><strong>{actor.name}</strong><small>{actor.filmCount} phim · {actor.cardCount} phiên bản</small></span>
          <strong className="ranking-score">{actor.beautyScore.toLocaleString("vi-VN",{maximumFractionDigits:2})}<small>ĐIỂM</small></strong></button>)}</div>
        {!actors.length&&<Empty title="Chưa có dữ liệu xếp hạng" description="Thẻ cần được liên kết với ít nhất một phim."/>}</>
        :<><div className="ranking-list">{specials.map((card,i)=><button key={card.id} className="ranking-row" onClick={()=>onSelect(card)}>
          <b className="rank-number">{String(i+1).padStart(2,"0")}</b><span className="ranking-avatar"><Gem/></span>
          <span className="ranking-copy"><strong>{card.name}</strong><small>{card.chinese} · SP</small></span>
          <strong className="ranking-score">{formatUsdPrice(card.priceUsd)}<small>USD</small></strong></button>)}</div>
          {!specials.length&&<Empty title="Chưa có thẻ SP hợp lệ" description="Thẻ SP cần có giá USD lớn hơn 0 để xếp hạng."/>}</>}
    </section></div>;
}
const EMPTY_FORM={name:"",chinese:"",movie:"",role:"",gender:"female",birthYear:"",rarity:"SSR",priceUsd:"",photo:""};
function parseCsv(text){
  const rows=[];let row=[],cell="",quoted=false;const source=String(text).replace(/^\uFEFF/,"");
  for(let i=0;i<source.length;i++){const ch=source[i];
    if(ch==='"'){if(quoted&&source[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}
    else if((ch===","||ch===";"||ch==="\t")&&!quoted){row.push(cell.trim());cell="";}
    else if((ch==="\n"||ch==="\r")&&!quoted){if(ch==="\r"&&source[i+1]==="\n")i++;row.push(cell.trim());if(row.some(Boolean))rows.push(row);row=[];cell="";}
    else cell+=ch;
  }
  if(quoted)throw new Error("Tệp CSV có dấu ngoặc kép chưa đóng.");
  row.push(cell.trim());if(row.some(Boolean))rows.push(row);return rows;
}
function ManagerPage({cards,managerEntries,managerData,readFailed,onSave,onToggle,onDelete}){
  const [form,setForm]=useState(EMPTY_FORM),[editing,setEditing]=useState(""),[query,setQuery]=useState("");
  const [photoFile,setPhotoFile]=useState(null),[feedback,setFeedback]=useState(""),[bulkText,setBulkText]=useState("");
  const update=(key,value)=>setForm(old=>({...old,[key]:value}));
  const reset=()=>{setForm(EMPTY_FORM);setEditing("");setPhotoFile(null);};
  const edit=card=>{setEditing(card.id);setForm({name:card.name||"",chinese:card.chinese||"",movie:card.movie||"",role:card.role||"",
    gender:card.gender||"other",birthYear:card.birthYear||"",rarity:card.rarity||"SR",priceUsd:card.priceUsd||"",photo:card.photo||""});setPhotoFile(null);window.scrollTo({top:0,behavior:"smooth"});};
  const save=async event=>{
    event.preventDefault();if(readFailed){setFeedback("Không đọc được IndexedDB; thao tác ghi đã bị khóa.");return;}
    const name=form.name.trim(),sp=form.rarity==="SP",current=managerEntries.find(card=>card.id===editing);
    if(!name||(!sp&&!form.movie.trim())){setFeedback("Hãy nhập tên diễn viên và phim.");return;}
    if(sp&&(!form.chinese.trim()||!(Number(form.priceUsd)>0))){setFeedback("Thẻ SP cần tên tiếng Trung và giá USD lớn hơn 0.");return;}
    if(!editing&&!sp&&!form.photo.trim()&&!photoFile){setFeedback("Thẻ mới cần ảnh đại diện.");return;}
    let photo=form.photo.trim();
    if(photoFile){
      if(photoFile.size>12*1024*1024){setFeedback("Ảnh gốc lớn hơn 12 MB. Hãy chọn ảnh nhỏ hơn.");return;}
      if(!photoFile.type.startsWith("image/")){setFeedback("Tệp đã chọn không phải ảnh hợp lệ.");return;}
      photo=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(photoFile);});
    }
    const next=normalizeManagerData(managerData);next.custom=[...next.custom];next.overrides={...next.overrides};
    const info=RARITY_INFO[form.rarity],fields={name,chinese:form.chinese.trim(),movie:sp?"":form.movie.trim(),role:sp?"":form.role.trim(),
      gender:sp?(current?.gender||"other"):form.gender,birthYear:Number(form.birthYear)||null,rarity:form.rarity,
      priceUsd:sp?Number(form.priceUsd)||null:null,photo:photo||current?.photo||"",photoFallback:photo!==current?.photo?null:(current?.photoFallback||null),
      initials:makeInitials(form.chinese,name),art1:info.art[0],art2:info.art[1],accent:info.art[2]};
    if(editing){const index=next.custom.findIndex(c=>c.id===editing);if(index>=0)next.custom[index]={...next.custom[index],...fields};else next.overrides[editing]={...(current||{}),...fields};}
    else{const id="card-"+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2,9));
      next.custom.push({id,...fields,photoCredit:photo.startsWith("data:image/")?"Ảnh do người dùng thêm":"",photoLicense:"Ảnh cá nhân"});}
    const actorKey=normalizedSearchKey(name);if(form.birthYear)next.actorMetadata[actorKey]={birthYear:Number(form.birthYear)};
    if(await onSave(next)){setFeedback(editing?"Đã cập nhật thẻ.":"Đã thêm thẻ.");reset();}
    else setFeedback("Không lưu được IndexedDB; dữ liệu cũ vẫn được giữ.");
  };
  const importCsv=async()=>{
    if(readFailed){setFeedback("Không đọc được IndexedDB; không thể nhập.");return;}
    try{
      const rows=parseCsv(bulkText);if(rows.length<2)throw new Error("Cần tiêu đề và ít nhất một dòng dữ liệu.");
      const headers=rows[0].map(normalizedSearchKey),find=(...names)=>headers.findIndex(h=>names.some(n=>h===normalizedSearchKey(n)));
      const map={name:find("Tên diễn viên","Name","Actor"),movie:find("Tên phim","Movie","Drama"),role:find("Vai diễn","Role"),
        chinese:find("Tên tiếng Trung","Chinese"),rarity:find("Độ hiếm","Rarity"),gender:find("Giới tính","Gender"),
        birthYear:find("Năm sinh","Birth year"),photo:find("Ảnh URL","Photo URL")};
      if(map.name<0||map.birthYear<0)throw new Error("Thiếu cột Tên diễn viên hoặc Năm sinh.");
      const next=normalizeManagerData(managerData);next.custom=[...next.custom];
      const seen=new Set(managerEntries.map(c=>[normalizedSearchKey(c.name),normalizedSearchKey(c.movie),normalizedSearchKey(c.role),c.rarity].join("|")));
      let added=0;
      for(const cells of rows.slice(1)){
        const get=k=>map[k]>=0?String(cells[map[k]]||"").trim():"",name=get("name"),movie=get("movie");
        const rarity=RARITY_INFO[get("rarity").toUpperCase()]?get("rarity").toUpperCase():"SSR";if(!name||!movie)continue;
        const role=get("role"),sig=[normalizedSearchKey(name),normalizedSearchKey(movie),normalizedSearchKey(role),rarity].join("|");if(seen.has(sig))continue;
        const year=Number(get("birthYear"))||null,id="card-"+(globalThis.crypto?.randomUUID?.()||Math.random().toString(36).slice(2));
        const info=RARITY_INFO[rarity];next.custom.push({id,name,movie,role,chinese:get("chinese"),rarity,
          gender:get("gender").toLowerCase()==="male"?"male":"female",birthYear:year,photo:get("photo"),priceUsd:null,
          initials:makeInitials(get("chinese"),name),art1:info.art[0],art2:info.art[1],accent:info.art[2]});
        seen.add(sig);added++;
      }
      if(!added)throw new Error("Không có thẻ mới để nhập.");
      if(await onSave(next)){setBulkText("");setFeedback("Đã nhập "+added+" thẻ mới; thẻ hiện có và tiến độ sở hữu được giữ nguyên.");}
      else throw new Error("Lưu thất bại.");
    }catch(error){setFeedback(error.message);}
  };
  const entries=managerEntries.filter(card=>normalizedSearchKey([card.name,card.movie,card.rarity].join(" ")).includes(normalizedSearchKey(query)));
  return <div className="page-stack"><Heading kicker="CARD WORKSHOP" title="Quản lý thẻ" description="Thêm, sửa, ẩn, xóa và nhập thẻ hàng loạt."/>
    {readFailed&&<div className="warning-banner"><ShieldCheck size={18}/>Không đọc được IndexedDB V13. Chức năng ghi đã khóa để bảo vệ dữ liệu.</div>}
    <section className="manager-layout"><form className="panel manager-form" onSubmit={save}><div className="panel-heading"><div><span className="eyebrow">CARD EDITOR</span><h2>{editing?"Chỉnh sửa thẻ":"Thêm thẻ mới"}</h2></div><button className="icon-button" type="button" onClick={reset}><X/></button></div>
      <div className="form-grid"><label>Tên diễn viên<input required value={form.name} onChange={e=>update("name",e.target.value)}/></label>
        <label>Tên tiếng Trung<input value={form.chinese} onChange={e=>update("chinese",e.target.value)}/></label>
        <label>Phim<input value={form.movie} disabled={form.rarity==="SP"} onChange={e=>update("movie",e.target.value)}/></label>
        <label>Vai diễn<input value={form.role} disabled={form.rarity==="SP"} onChange={e=>update("role",e.target.value)}/></label>
        <label>Giới tính<select value={form.gender} disabled={form.rarity==="SP"} onChange={e=>update("gender",e.target.value)}><option value="female">Nữ</option><option value="male">Nam</option><option value="other">Khác / nhóm</option></select></label>
        <label>Năm sinh<input type="number" min="1900" max={new Date().getFullYear()} value={form.birthYear} onChange={e=>update("birthYear",e.target.value)}/></label>
        <label>Độ hiếm<select value={form.rarity} onChange={e=>update("rarity",e.target.value)}>{Object.keys(RARITY_INFO).map(t=><option key={t}>{t}</option>)}</select></label>
        {form.rarity==="SP"&&<label>Giá USD<input type="number" min="0.01" step="0.01" value={form.priceUsd} onChange={e=>update("priceUsd",e.target.value)}/></label>}
        <label className="span-two">URL ảnh<input value={form.photo.startsWith("data:image/")?"":form.photo} onChange={e=>{update("photo",e.target.value);setPhotoFile(null);}} placeholder="https://..."/></label>
        <label className="span-two file-field"><ImagePlus size={16}/>Ảnh trên thiết bị<input type="file" accept="image/*" onChange={e=>setPhotoFile(e.target.files?.[0]||null)}/></label></div>
      <div className="form-actions"><button className="primary-button" type="submit" disabled={readFailed}><Save size={16}/>{editing?"Lưu thay đổi":"Lưu thẻ"}</button><button className="secondary-button" type="button" onClick={reset}>Hủy</button></div>
      {feedback&&<p className="inline-message">{feedback}</p>}</form>
      <section className="panel"><div className="panel-heading"><div><span className="eyebrow">BULK IMPORT</span><h2>Nhập thẻ từ CSV</h2></div><Upload size={18}/></div>
        <p className="muted">Cột: Tên diễn viên, Tên phim, Vai diễn, Tên tiếng Trung, Độ hiếm, Giới tính, Năm sinh, Ảnh URL.</p>
        <textarea rows="7" value={bulkText} onChange={e=>setBulkText(e.target.value)} placeholder="Tên diễn viên,Tên phim,Vai diễn,Năm sinh..."/>
        <button className="secondary-button full-button" type="button" disabled={readFailed||!bulkText.trim()} onClick={importCsv}>Phân tích và nhập thẻ</button></section></section>
    <section className="panel"><div className="panel-heading"><div><span className="eyebrow">YOUR CATALOG</span><h2>Danh mục thẻ</h2></div><span className="pill-count">{entries.length}</span></div>
      <label className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tìm diễn viên hoặc phim..."/></label>
      <div className="manager-list">{entries.map(card=><div className="manager-row" key={card.id}><span className="manager-row-tier" style={{"--rarity":RARITY_INFO[card.rarity]?.color}}>{card.rarity}</span>
        <span className="manager-row-copy"><b>{card.name}</b><small>{card.movie||"Thẻ SP"} · {card.role}</small></span>
        <button className="text-button" onClick={()=>edit(card)} disabled={readFailed}>Sửa</button>
        <button className="icon-button danger-icon" onClick={()=>onToggle(card.id)} title={card._hidden?"Hiện thẻ":"Ẩn thẻ"} aria-label={card._hidden?"Hiện thẻ":"Ẩn thẻ"}>{card._hidden?"Hiện":"Ẩn"}</button>
        <button className="icon-button danger-icon" onClick={()=>{if(window.confirm("Xóa thẻ "+card.name+" khỏi danh mục?"))onDelete(card);}} title="Xóa"><Trash2 size={15}/></button>
      </div>)}</div></section>
  </div>;
}
function SettingsPage({preferences,managerData,player,tickets,onPreferences,onRestore,storageError}){
  const [estimate,setEstimate]=useState(null),[message,setMessage]=useState(""),[movie,setMovie]=useState(""),[original,setOriginal]=useState(""),
    [year,setYear]=useState(""),[genres,setGenres]=useState(""),[description,setDescription]=useState(""),[poster,setPoster]=useState("");
  const movieCount=Object.keys(managerData.movieMetadata||{}).length;
  useEffect(()=>{navigator.storage?.estimate?.().then(setEstimate).catch(()=>setEstimate(null));},[]);
  const exportBackup=()=>{
    const backup=createLegacyBackup({managerData,state:player,ticketState:tickets,uiPreferences:preferences});
    const blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download="starry-cbiz-backup-"+new Date().toISOString().slice(0,10)+".json";a.click();URL.revokeObjectURL(url);
  };
  const importBackup=async event=>{
    const file=event.target.files?.[0];if(!file)return;
    try{
      const backup=validateBackup(JSON.parse(await file.text()));
      const copies=Object.values(backup.state.owned).reduce((sum,n)=>sum+Math.max(0,Number(n)||0),0);
      const summary="Khôi phục bản sao lưu ngày "+(backup.createdAt||"không rõ")+"?\nThẻ tự thêm: "+backup.managerData.custom.length+
        "\nThẻ sở hữu: "+Object.values(backup.state.owned).filter(n=>Number(n)>0).length+"\nTổng bản sao: "+copies+
        "\n\nDữ liệu hiện tại sẽ được thay thế.";
      if(window.confirm(summary))setMessage(await onRestore(backup)?"Đã khôi phục JSON V5.":"Không lưu được bản sao lưu.");
    }catch(error){setMessage(error.message);}finally{event.target.value="";}
  };
  const saveMetadata=()=>{
    if(!movie.trim())return;
    const next=normalizeManagerData(managerData),key=normalizedSearchKey(movie);
    next.movieMetadata[key]={title:movie.trim(),originalTitle:original.trim(),year:year.trim(),
      genres:genres.split(/[;,，、]/).map(x=>x.trim()).filter(Boolean),description:description.trim(),poster:poster.trim()};
    onPreferences({managerData:next});setMessage("Đã lưu metadata phim.");
  };
  return <div className="page-stack"><Heading kicker="SYSTEM SETTINGS" title="Cài đặt" description="Sao lưu, khôi phục, giao diện và hồ sơ phim."/>
    <section className="settings-grid"><div className="panel"><span className="eyebrow">APPEARANCE</span><h2>Giao diện</h2>
      <label>Chủ đề<select value={preferences.theme} onChange={e=>onPreferences({theme:e.target.value,density:preferences.density})}>
        <option value="classic">Midnight</option><option value="rose">Rose</option><option value="ocean">Ocean</option><option value="jade">Jade</option><option value="violet">Violet</option></select></label>
      <label>Mật độ<select value={preferences.density} onChange={e=>onPreferences({theme:preferences.theme,density:e.target.value})}><option value="comfortable">Thoải mái</option><option value="compact">Gọn</option></select></label>
    </div>
    <div className="panel"><span className="eyebrow">BACKUP · V5</span><h2>Dữ liệu người chơi</h2><p className="muted">Backup gồm thẻ, ảnh, hồ sơ phim, sở hữu, yêu thích, sao, vé và giao diện.</p>
      <div className="form-actions"><button className="primary-button" onClick={exportBackup}><Download size={16}/>Xuất JSON V5</button>
        <label className="secondary-button file-button"><Upload size={16}/>Khôi phục JSON<input type="file" accept="application/json,.json" onChange={importBackup}/></label></div>
      {message&&<p className="inline-message">{message}</p>}{storageError&&<p className="warning-text">{storageError}</p>}
    </div>
    <div className="panel"><span className="eyebrow">LOCAL STORAGE</span><h2>Dung lượng</h2>
      {estimate?<><p>Đã dùng khoảng {(estimate.usage/1024/1024).toFixed(1)} MB</p><p>Hạn mức ước tính {(estimate.quota/1024/1024).toFixed(1)} MB</p></>:<p className="muted">Trình duyệt chưa cung cấp số liệu.</p>}</div>
    <div className="panel"><span className="eyebrow">MOVIE DOSSIERS</span><h2>Metadata phim</h2>
      <label>Tên phim<input value={movie} onChange={e=>setMovie(e.target.value)}/></label><label>Tên gốc<input value={original} onChange={e=>setOriginal(e.target.value)}/></label>
      <label>Năm phát hành<input value={year} onChange={e=>setYear(e.target.value)}/></label><label>Thể loại<input value={genres} onChange={e=>setGenres(e.target.value)}/></label>
      <label>Poster URL<input value={poster} onChange={e=>setPoster(e.target.value)}/></label><label>Mô tả<textarea rows="3" value={description} onChange={e=>setDescription(e.target.value)}/></label>
      <button className="secondary-button full-button" disabled={!movie.trim()} onClick={saveMetadata}>Lưu hồ sơ phim</button><small className="muted">{movieCount} hồ sơ phim đã lưu</small>
    </div></section></div>;
}
function App(){
  const dispatch=useDispatch(),game=useSelector(state=>state.game);
  const [page,setPage]=useState("home"),[selectedCard,setSelectedCard]=useState(null),[busy,setBusy]=useState(false);
  const [toast,setToast]=useState(""),[storageError,setStorageError]=useState("");
  const {cards,player,tickets,preferences,managerData,ready,dirtyLocal,dirtyManager,managerReadFailed}=game;
  const managerEntries=useMemo(()=>composeManagerEntries(baseCharacters,managerData),[managerData]);
  const notify=useCallback(message=>{setToast(message);window.setTimeout(()=>setToast(""),2800);},[]);
  useEffect(()=>{
    let cancelled=false;
    (async()=>{
      const local=readLegacyLocalData();let manager=null,failed=false,notice="";
      try{manager=await readLegacyManagerData();}
      catch(error){failed=true;notice="Không thể đọc IndexedDB V13: "+error.message+". V14 đã khóa thao tác ghi hồ sơ thẻ để bảo vệ dữ liệu.";}
      if(!cancelled)dispatch(hydrateGame({...local,managerData:manager,managerReadFailed:failed,notice}));
    })();
    return ()=>{cancelled=true;};
  },[dispatch]);
  useEffect(()=>{
    if(!ready||!dirtyLocal)return;
    if(writeLegacyLocalData({state:player,ticketState:tickets,uiPreferences:preferences}))dispatch(markLocalClean());
    else setStorageError("Không thể lưu localStorage. Hãy xuất bản sao lưu và kiểm tra dung lượng trình duyệt.");
  },[ready,dirtyLocal,player,tickets,preferences,dispatch]);
  useEffect(()=>{
    if(!ready||!dirtyManager||managerReadFailed)return;
    let live=true;
    writeLegacyManagerData(managerData).then(()=>{if(live)dispatch(markManagerClean());}).catch(error=>{
      if(live){setStorageError("Không thể lưu IndexedDB: "+error.message);dispatch(setNotice("Không lưu được hồ sơ thẻ. Hãy xuất backup V5 trước khi rời trang."));}
    });
    return ()=>{live=false;};
  },[ready,dirtyManager,managerReadFailed,managerData,dispatch]);
  useEffect(()=>{
    if(!ready)return;
    document.documentElement.dataset.theme=preferences.theme;
    document.documentElement.dataset.density=preferences.density;
  },[ready,preferences]);
  useEffect(()=>{
    if(!ready)return;
    const timer=window.setInterval(()=>{
      const next=accrueHourlyTickets(tickets);
      if(next.tickets!==tickets.tickets||next.earnedToday!==tickets.earnedToday||next.day!==tickets.day||next.lastAccrualAt!==tickets.lastAccrualAt)dispatch(setTickets(next));
    },15000);
    return ()=>window.clearInterval(timer);
  },[ready,tickets,dispatch]);

  const onDraw=(count,movieName="")=>{
    if(busy)return;
    const current=accrueHourlyTickets(tickets),targeted=Boolean(movieName);
    if(targeted&&current.movieTickets<1){notify("Bạn chưa có vé quay theo phim.");return;}
    if(!targeted&&current.tickets<count){notify("Không đủ vé để thực hiện lượt quay.");return;}
    const pool=targeted?cards.filter(card=>normalizedSearchKey(card.movie)===normalizedSearchKey(movieName)):cards;
    if(!pool.length){notify("Không tìm thấy thẻ thuộc phim này.");return;}
    const picks=[];let misses=current.missedRareDraws;
    for(let index=0;index<(targeted?1:count);index++){
      const card=weightedDraw(pool,misses,!targeted);if(!card){notify("Kho thẻ chưa có cấp hiếm phù hợp.");return;}
      picks.push(card);if(!targeted)misses=recordPityResult(misses,card.rarity,cards);
    }
    const owned={...player.owned},completionBefore=new Map();
    for(const card of picks){
      if(isSpecialCard(card))continue;
      const snap=movieCompletionSnapshot(card.movie,cards,{...player,owned:{...owned}});
      if(snap.key&&!completionBefore.has(snap.key))completionBefore.set(snap.key,snap.complete);
      owned[card.id]=(Number(owned[card.id])||0)+1;
    }
    const nextPlayer={...player,owned};
    const nextTickets={...current,tickets:current.tickets-(targeted?0:count),
      movieTickets:current.movieTickets-(targeted?1:0),missedRareDraws:misses};
    const reward=rewardCompletedMovies(completionBefore,cards,nextPlayer,nextTickets);
    dispatch(setPlayer(nextPlayer));dispatch(setTickets(reward.ticketState));dispatch(setLastDraw(picks));
    notify((targeted?"Đã quay được thẻ trong phim "+movieName:"Đã mở "+count+" thẻ")+
      (reward.rewarded.length?" · Hoàn thành phim +"+reward.rewarded.length*15+" vé.":"."));
    setPage("summon");
  };
  const onExchange=selection=>{
    const result=exchangeDuplicates(selection,cards,player,accrueHourlyTickets(tickets));
    dispatch(setPlayer(result.playerState));dispatch(setTickets(result.ticketState));
    notify("Đổi "+result.exchangedCopies+" bản sao lấy "+result.ticketCount+" vé phim.");
  };
  const onUpgrade=card=>{
    try{const result=attemptStarUpgrade(player,card.id);dispatch(setPlayer(result.playerState));
      notify(result.success?"Thành công! Thẻ đã lên "+result.stars+"★.":"Thất bại. Thẻ vẫn ở "+result.stars+"★; bản sao đã tiêu hao.");}
    catch(error){notify(error.message);}
  };
  const onFavorite=id=>{
    const favorites=player.favorites.includes(id)?player.favorites.filter(value=>value!==id):[...player.favorites,id];
    dispatch(setPlayer({...player,favorites}));
  };
  const onManagerSave=async next=>{
    if(managerReadFailed)return false;
    try{await writeLegacyManagerData(next);dispatch(setManagerData(next));return true;}
    catch(error){setStorageError(error.message);return false;}
  };
  const prunePlayerCard=id=>{
    const owned={...player.owned},cardProgress={...(player.cardProgress||{})};
    delete owned[id];delete cardProgress[id];
    dispatch(setPlayer({...player,owned,cardProgress,favorites:player.favorites.filter(item=>item!==id)}));
  };
  const onToggle=async id=>{
    const wasHidden=managerData.hidden.includes(id);
    const next=normalizeManagerData(managerData);
    next.hidden=wasHidden?next.hidden.filter(item=>item!==id):[...next.hidden,id];
    const saved=await onManagerSave(next);
    if(saved&&!wasHidden)prunePlayerCard(id);
  };
  const onDelete=async card=>{
    const next=normalizeManagerData(managerData);
    if(next.custom.some(item=>item.id===card.id))next.custom=next.custom.filter(item=>item.id!==card.id);
    else next.deleted=[...new Set([...next.deleted,card.id])];
    delete next.overrides[card.id];
    if(await onManagerSave(next)){
      prunePlayerCard(card.id);
      if(selectedCard?.id===card.id)setSelectedCard(null);
    }
  };
  const onRestore=async backup=>{
    if(managerReadFailed)return false;
    try{
      await writeLegacyManagerData(backup.managerData);
      const ticketState=backup.ticketState||tickets;
      const saved=writeLegacyLocalData({state:backup.state,ticketState,uiPreferences:backup.uiPreferences});
      if(!saved)return false;
      dispatch(hydrateGame({state:backup.state,ticketState,uiPreferences:backup.uiPreferences,
        managerData:backup.managerData,managerReadFailed:false}));
      return true;
    }catch(error){setStorageError(error.message);return false;}
  };
  const onPreferences=value=>{
    if(value.managerData){if(!managerReadFailed)onManagerSave(value.managerData);}
    else dispatch(setPreferences(value));
  };

  if(!ready)return <div className="boot-screen"><div className="boot-logo"><Sparkles size={38}/></div><strong>STARRY</strong><span>Đang nạp thư viện của bạn…</span></div>;
  return <div className="app-shell"><aside className="sidebar"><div className="brand-lockup"><div className="brand-icon"><Sparkles size={22}/></div><span><b>STARRY</b><small>C-DRAMA CARDS · V14</small></span></div>
    <nav className="side-nav" aria-label="Điều hướng chính">{NAV.map(({id,label,icon:Icon})=><button key={id} className={page===id?"active":""} onClick={()=>setPage(id)}><Icon size={17}/><span>{label}</span>{page===id&&<i/>}</button>)}</nav>
    <div className="sidebar-bottom"><span className="live-dot"/>DỮ LIỆU LƯU TRÊN THIẾT BỊ</div></aside>
    <main className="main-area"><header className="topbar"><div className="topbar-title"><span className="eyebrow">A PRIVATE COLLECTION OF DRAMA STORIES</span><b>{NAV.find(x=>x.id===page)?.label||"Tổng quan"}</b></div>
      <div className="topbar-right"><span className="ticket-chip"><Sparkles size={14}/>{tickets.tickets.toLocaleString("vi-VN")} vé</span><span className="version-tag">V14.0 · REACT</span></div></header>
      {game.notice&&<div className="warning-banner"><ShieldCheck size={17}/><span>{game.notice}</span><button className="icon-button" onClick={()=>dispatch(setNotice(""))}><X size={15}/></button></div>}
      {page==="home"&&<HomePage cards={cards} player={player} tickets={tickets} onNavigate={setPage}/>}
      {page==="summon"&&<SummonPage cards={cards} player={player} tickets={tickets} onDraw={onDraw} onExchange={onExchange} lastDraw={game.lastDraw} busy={busy}/>}
      {page==="collection"&&<CollectionPage cards={cards} player={player} onSelect={setSelectedCard}/>}
      {page==="showcase"&&<ShowcasePage cards={cards} onSelect={setSelectedCard}/>}
      {page==="upgrade"&&<UpgradePage cards={cards} player={player} onUpgrade={onUpgrade}/>}
      {page==="ranking"&&<RankingPage cards={cards} onSelect={setSelectedCard}/>}
      {page==="manager"&&<ManagerPage cards={cards} managerEntries={managerEntries} managerData={managerData} readFailed={managerReadFailed} onSave={onManagerSave} onToggle={onToggle} onDelete={onDelete}/>}
      {page==="settings"&&<SettingsPage preferences={preferences} managerData={managerData} player={player} tickets={tickets} onPreferences={onPreferences} onRestore={onRestore} storageError={storageError}/>}
      {selectedCard&&<Detail card={selectedCard} player={player} onClose={()=>setSelectedCard(null)} onFavorite={onFavorite}/>}
      {toast&&<div className="toast-message" role="status">{toast}</div>}
      {storageError&&<div className="storage-error">{storageError}<button onClick={()=>setStorageError("")}><X size={13}/></button></div>}
    </main>
    <nav className="mobile-nav" aria-label="Điều hướng trên điện thoại">{NAV.filter(x=>["home","summon","collection","showcase","ranking","settings"].includes(x.id)).map(({id,icon:Icon})=><button key={id} className={page===id?"active":""} onClick={()=>setPage(id)}><Icon size={18}/><small>{id==="collection"?"Thư viện":id==="showcase"?"Trưng bày":id==="ranking"?"Xếp hạng":id==="settings"?"Cài đặt":id==="summon"?"Mở thẻ":"Home"}</small></button>)}</nav>
  </div>;
}
export default App;
