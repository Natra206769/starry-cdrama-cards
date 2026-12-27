import { configureStore, createSlice } from "@reduxjs/toolkit";

const appSlice = createSlice({
  name: "app",
  initialState: {
    activeSection: "home"
  },
  reducers: {
    setActiveSection(state, action) {
      state.activeSection = action.payload;
    }
  }
});

export const { setActiveSection } = appSlice.actions;

export const store = configureStore({
  reducer: {
    app: appSlice.reducer
  }
});