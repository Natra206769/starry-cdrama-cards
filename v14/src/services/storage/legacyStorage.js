import {
  DATABASE, DEFAULT_MANAGER_DATA, DEFAULT_UI_PREFERENCES, STORAGE_KEYS,
  normalizeManagerData, normalizePlayerState, normalizeTicketState, normalizeUiPreferences
} from "../../domain/gameRules.js";

function parseJson(storage,key){
  try{const raw=storage?.getItem(key);return raw===null||raw===undefined?null:JSON.parse(raw);}catch{return null;}
}
function openLegacyDatabase(indexedDb=globalThis.indexedDB){
  return new Promise((resolve,reject)=>{
    if(!indexedDb){reject(new Error("Trình duyệt không hỗ trợ IndexedDB."));return;}
    const request=indexedDb.open(DATABASE.name,DATABASE.version);
    request.onupgradeneeded=()=>{
      const db=request.result;
      if(!db.objectStoreNames.contains(DATABASE.store))db.createObjectStore(DATABASE.store);
    };
    request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>db.close();resolve(db);};
    request.onerror=()=>reject(request.error||new Error("Không mở được kho dữ liệu."));
    request.onblocked=()=>reject(new Error("Kho dữ liệu đang bị khóa bởi tab khác."));
  });
}
export async function readLegacyManagerData(indexedDb=globalThis.indexedDB){
  const db=await openLegacyDatabase(indexedDb);
  let saved;
  try{
    saved=await new Promise((resolve,reject)=>{
      const tx=db.transaction(DATABASE.store,"readonly");
      const request=tx.objectStore(DATABASE.store).get(DATABASE.managerRecord);
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error||new Error("Không đọc được dữ liệu thẻ."));
      tx.onabort=()=>reject(tx.error||new Error("Không thể đọc kho dữ liệu."));
    });
  }finally{db.close();}
  const normalized=normalizeManagerData(saved||DEFAULT_MANAGER_DATA);
  if(saved&&typeof saved==="object"&&JSON.stringify(normalized)!==JSON.stringify(saved)){
    try{await writeLegacyManagerData(normalized,indexedDb);}
    catch(error){console.warn("Không thể lưu chuẩn hóa dữ liệu thẻ:",error);}
  }
  return normalized;
}
export async function writeLegacyManagerData(managerData,indexedDb=globalThis.indexedDB){
  const db=await openLegacyDatabase(indexedDb);
  try{
    await new Promise((resolve,reject)=>{
      const tx=db.transaction(DATABASE.store,"readwrite");
      tx.objectStore(DATABASE.store).put(managerData,DATABASE.managerRecord);
      tx.oncomplete=resolve;
      tx.onerror=()=>reject(tx.error||new Error("Không thể lưu dữ liệu thẻ."));
      tx.onabort=()=>reject(tx.error||new Error("Thao tác lưu dữ liệu đã bị hủy."));
    });
    return true;
  }finally{db.close();}
}
export function readLegacyLocalData(storage=globalThis.localStorage,now=Date.now()){
  return {
    state:normalizePlayerState(parseJson(storage,STORAGE_KEYS.player)),
    ticketState:normalizeTicketState(parseJson(storage,STORAGE_KEYS.tickets),now),
    uiPreferences:normalizeUiPreferences(parseJson(storage,STORAGE_KEYS.preferences)||DEFAULT_UI_PREFERENCES)
  };
}
export function writeLegacyLocalData({state,ticketState,uiPreferences},storage=globalThis.localStorage){
  if(!storage)return false;
  try{
    storage.setItem(STORAGE_KEYS.player,JSON.stringify(normalizePlayerState(state)));
    storage.setItem(STORAGE_KEYS.tickets,JSON.stringify(ticketState));
    storage.setItem(STORAGE_KEYS.preferences,JSON.stringify(normalizeUiPreferences(uiPreferences)));
    return true;
  }catch(error){console.error("Không thể lưu dữ liệu game:",error);return false;}
}
export function createLegacyBackup({managerData,state,ticketState,uiPreferences},now=new Date()){
  return {app:"Starry C-Drama Cards",version:5,createdAt:now.toISOString(),managerData,
    state:normalizePlayerState(state),uiPreferences:normalizeUiPreferences(uiPreferences),ticketState};
}
export {openLegacyDatabase,DATABASE,STORAGE_KEYS};
