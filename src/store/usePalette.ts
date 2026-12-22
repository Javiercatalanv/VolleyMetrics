import { create } from 'zustand';

/** Whether the desktop's search box is open. Never saved. */
export const usePalette = create<{ open: boolean; show: () => void; hide: () => void }>()((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}));
