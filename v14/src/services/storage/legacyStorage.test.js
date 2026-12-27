import {describe,expect,it} from "vitest";
import {DATABASE,STORAGE_KEYS,createLegacyBackup,readLegacyLocalData,writeLegacyLocalData} from "./legacyStorage.js";
function fakeStorage(entries={}){return {values:{...entries},getItem(key){return Object.hasOwn(this.values,key)?this.values[key]:null;},setItem(key,value){this.values[key]=String(value);}};}
describe("V13 persistence compatibility",()=>{
  it("retains exact localStorage and IndexedDB identifiers",()=>{
    expect(STORAGE_KEYS).toEqual({player:"starry-cbiz-cards-v1",tickets:"starry-cdrama-ticket-state-v1",preferences:"starry-cdrama-ui-preferences-v1"});
    expect(DATABASE).toEqual({name:"starry-cbiz-manager-db",version:1,store:"appData",managerRecord:"managerData"});
  });
  it("loads V13 player, ticket and preference payloads",()=>{
    const storage=fakeStorage({
      [STORAGE_KEYS.player]:JSON.stringify({owned:{a:2},favorites:["a"]}),
      [STORAGE_KEYS.tickets]:JSON.stringify({tickets:5,movieTickets:2,lastAccrualAt:1800000000000}),
      [STORAGE_KEYS.preferences]:JSON.stringify({theme:"violet",density:"compact"})
    });
    const snapshot=readLegacyLocalData(storage,1800000000000);
    expect(snapshot.state.owned.a).toBe(2);expect(snapshot.ticketState.tickets).toBe(5);
    expect(snapshot.ticketState.movieTickets).toBe(2);expect(snapshot.uiPreferences.theme).toBe("violet");
  });
  it("writes to original keys without renaming them",()=>{
    const storage=fakeStorage();
    expect(writeLegacyLocalData({state:{owned:{a:1}},ticketState:{tickets:4,movieTickets:0},uiPreferences:{theme:"classic",density:"comfortable"}},storage)).toBe(true);
    expect(JSON.parse(storage.values[STORAGE_KEYS.player]).owned.a).toBe(1);
    expect(JSON.parse(storage.values[STORAGE_KEYS.tickets]).tickets).toBe(4);
  });
  it("exports the V5 envelope with its original four sections",()=>{
    const backup=createLegacyBackup({managerData:{custom:[{id:"c"}]},state:{owned:{c:1}},ticketState:{tickets:10},uiPreferences:{theme:"classic"}},new Date("2026-12-27T00:00:00.000Z"));
    expect(backup.version).toBe(5);
    expect(Object.keys(backup)).toEqual(["app","version","createdAt","managerData","state","uiPreferences","ticketState"]);
  });
});
