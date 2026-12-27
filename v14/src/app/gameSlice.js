import { createSlice } from "@reduxjs/toolkit";
import baseCharacters from "../data/baseCharacters.js";
import {
  composeCatalog, normalizeManagerData, normalizePlayerState, normalizeTicketState,
  normalizeUiPreferences, DEFAULT_MANAGER_DATA, DEFAULT_UI_PREFERENCES
} from "../domain/gameRules.js";

const initialState={
  cards:baseCharacters,managerData:{...DEFAULT_MANAGER_DATA},
  player:{owned:{},favorites:[],cardProgress:{}},tickets:normalizeTicketState(null),
  preferences:{...DEFAULT_UI_PREFERENCES},lastDraw:[],ready:false,
  managerReadFailed:false,dirtyLocal:false,dirtyManager:false,notice:""
};
const slice=createSlice({
  name:"game",initialState,
  reducers:{
    hydrateGame(state,action){
      const p=action.payload;
      state.managerData=normalizeManagerData(p.managerData);
      state.player=normalizePlayerState(p.state);
      state.tickets=normalizeTicketState(p.ticketState);
      state.preferences=normalizeUiPreferences(p.uiPreferences);
      state.cards=composeCatalog(baseCharacters,state.managerData);
      state.managerReadFailed=Boolean(p.managerReadFailed);state.ready=true;
      state.dirtyLocal=false;state.dirtyManager=false;state.notice=p.notice||"";
    },
    setPlayer(state,action){state.player=normalizePlayerState(action.payload);state.dirtyLocal=true;},
    setTickets(state,action){state.tickets=action.payload;state.dirtyLocal=true;},
    setPreferences(state,action){state.preferences=normalizeUiPreferences(action.payload);state.dirtyLocal=true;},
    setManagerData(state,action){state.managerData=normalizeManagerData(action.payload);state.cards=composeCatalog(baseCharacters,state.managerData);state.dirtyManager=true;},
    setLastDraw(state,action){state.lastDraw=action.payload||[];},
    setNotice(state,action){state.notice=String(action.payload||"");},
    markLocalClean(state){state.dirtyLocal=false;},
    markManagerClean(state){state.dirtyManager=false;}
  }
});
export const {hydrateGame,setPlayer,setTickets,setPreferences,setManagerData,setLastDraw,setNotice,markLocalClean,markManagerClean}=slice.actions;
export default slice.reducer;
