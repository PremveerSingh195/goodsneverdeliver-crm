import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type DashboardDateRange = "today" | "7d" | "30d" | "90d" | "custom";

interface UiState {
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  dashboardRange: DashboardDateRange;
  customFromDate: string;
  customToDate: string;
  compactTables: boolean;
}

const initialState: UiState = {
  sidebarCollapsed: false,
  mobileNavOpen: false,
  dashboardRange: "30d",
  customFromDate: "",
  customToDate: "",
  compactTables: false,
};

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    toggleSidebarCollapsed(state) {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },
    setSidebarCollapsed(state, action: PayloadAction<boolean>) {
      state.sidebarCollapsed = action.payload;
    },
    setMobileNavOpen(state, action: PayloadAction<boolean>) {
      state.mobileNavOpen = action.payload;
    },
    setDashboardRange(state, action: PayloadAction<DashboardDateRange>) {
      state.dashboardRange = action.payload;
    },
    setCustomDateRange(
      state,
      action: PayloadAction<{ from: string; to: string }>
    ) {
      state.dashboardRange = "custom";
      state.customFromDate = action.payload.from;
      state.customToDate = action.payload.to;
    },
    toggleCompactTables(state) {
      state.compactTables = !state.compactTables;
    },
  },
});

export const {
  toggleSidebarCollapsed,
  setSidebarCollapsed,
  setMobileNavOpen,
  setDashboardRange,
  setCustomDateRange,
  toggleCompactTables,
} = uiSlice.actions;

export default uiSlice.reducer;
