import {describe,expect,it} from "vitest";
import {
  PITY_GUARANTEE_AFTER_MISSES,accrueHourlyTickets,attemptStarUpgrade,
  buildActorRankingData,composeManagerEntries,countExchangeableCopies,exchangeDuplicates,
  normalizeManagerData,
  getAvailableRarityWeights,getPityAdjustedRarityWeights,normalizeTicketState,
  recordPityResult,weightedDraw
} from "./gameRules.js";
const cards=[
  {id:"a",name:"Diễn viên A",movie:"Phim 1",role:"Vai 1",rarity:"R",gender:"female"},
  {id:"b",name:"Diễn viên A",movie:"Phim 2",role:"Vai 2",rarity:"SR",gender:"female"},
  {id:"c",name:"Diễn viên A",movie:"Phim 3",role:"Vai 3",rarity:"SSR",gender:"female"},
  {id:"d",name:"Diễn viên B",movie:"Phim 1",role:"Vai 1",rarity:"UR",gender:"male"},
  {id:"sp",name:"SP A",rarity:"SP",priceUsd:120}
];
describe("V13 rules preserved by V14",()=>{
  it("keeps SP at one per thousand when present",()=>{
    const weights=getAvailableRarityWeights(cards);
    expect(weights.reduce((sum,x)=>sum+x.weight,0)).toBeCloseTo(1000);
    expect(weights.find(x=>x.rarity==="SP").weight).toBe(1);
  });
  it("guarantees UR/LR/EX on next draw after 19 misses",()=>{
    const weights=getPityAdjustedRarityWeights(cards,PITY_GUARANTEE_AFTER_MISSES-1);
    expect(weights.filter(x=>["UR","LR","EX"].includes(x.rarity)).reduce((sum,x)=>sum+x.weight,0)).toBeCloseTo(1000);
  });
  it("resets pity on rare result and caps misses",()=>{
    expect(recordPityResult(12,"UR",cards)).toBe(0);
    expect(recordPityResult(18,"R",cards)).toBe(19);
  });
  it("accrues three tickets per hour without a storage cap",()=>{
    const start=1800000000000,d=new Date(start),day=String(d.getFullYear())+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
    const initial=normalizeTicketState({tickets:2,movieTickets:0,earnedToday:2,day,lastAccrualAt:start,missedRareDraws:0,completedMovies:{}},start);
    const next=accrueHourlyTickets(initial,start+4*60*60*1000);
    expect(next.tickets).toBe(14);expect(next.lastAccrualAt).toBe(start+4*60*60*1000);
  });
  it("consumes copies on failed star-upgrade attempts",()=>{
    const result=attemptStarUpgrade({owned:{a:3},favorites:[],cardProgress:{}},"a",()=>.99);
    expect(result.success).toBe(false);expect(result.playerState.owned.a).toBe(1);expect(result.stars).toBe(1);
  });
  it("exchanges duplicate copies while retaining one of each card",()=>{
    const player={owned:{a:6,b:1},favorites:[],cardProgress:{}};
    expect(countExchangeableCopies(cards,player)).toBe(5);
    const result=exchangeDuplicates({a:5},cards,player,{tickets:0,movieTickets:0});
    expect(result.playerState.owned.a).toBe(1);expect(result.ticketState.movieTickets).toBe(1);
  });
  it("scores actors from distinct movie-role-rarity card identities",()=>{
    const actor=buildActorRankingData([...cards,{...cards[0],id:"duplicate"}]).find(x=>x.name==="Diễn viên A");
    expect(actor.cardCount).toBe(3);expect(actor.filmCount).toBe(3);
    expect(actor.beautyScore).toBeCloseTo((3+5+8)/3+1.5);
  });
  it("migrates old rarity schemas using the same V13 tier mapping",()=>{
    const schemaOne=normalizeManagerData({
      raritySchemaVersion:1,
      custom:[{id:"old-sp",rarity:"SP"},{id:"old-plus",rarity:"SSR+"},{id:"old-n",rarity:"N"}],
      overrides:{legacy:{id:"legacy",rarity:"UR"}}
    });
    expect(schemaOne.raritySchemaVersion).toBe(3);
    expect(schemaOne.custom.map(card=>card.rarity)).toEqual(["EX","UR","R"]);
    expect(schemaOne.overrides.legacy.rarity).toBe("LR");
  });
  it("only maps MR to EX for rarity schema version 2",()=>{
    const data=normalizeManagerData({
      raritySchemaVersion:2,custom:[{id:"sp",rarity:"SP"},{id:"mr",rarity:"MR"}]
    });
    expect(data.custom.map(card=>card.rarity)).toEqual(["SP","EX"]);
  });
  it("keeps hidden built-in cards in the manager list but excludes them from play",()=>{
    const manager={hidden:["a"],custom:[{id:"custom",name:"Tự thêm",rarity:"SR"}],deleted:["b"]};
    const managerRows=composeManagerEntries(cards,manager);
    expect(managerRows.find(card=>card.id==="a")._hidden).toBe(true);
    expect(managerRows.some(card=>card.id==="b")).toBe(false);
    expect(managerRows.some(card=>card.id==="custom")).toBe(true);
  });
  it("handles an empty draw pool safely",()=>expect(weightedDraw([],0)).toBeNull());
});
