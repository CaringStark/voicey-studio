import { create } from 'zustand';

const TOUR_STORAGE_KEY = 'voicey_studio_tour_v1';

export function hasCompletedStudioTour(): boolean {
  try {
    return window.localStorage.getItem(TOUR_STORAGE_KEY) === 'done';
  } catch {
    return false;
  }
}

function markStudioTourCompleted(): void {
  try {
    window.localStorage.setItem(TOUR_STORAGE_KEY, 'done');
  } catch {
    // Storage may be unavailable in private mode; the tour will simply offer itself again.
  }
}

interface TourState {
  active: boolean;
  stepIndex: number;
  startTour: () => void;
  nextStep: () => void;
  prevStep: () => void;
  closeTour: () => void;
}

export const useTourStore = create<TourState>((set, get) => ({
  active: false,
  stepIndex: 0,
  startTour: () => set({ active: true, stepIndex: 0 }),
  nextStep: () => {
    const state = get();
    set({ stepIndex: state.stepIndex + 1 });
  },
  prevStep: () => {
    const state = get();
    set({ stepIndex: Math.max(0, state.stepIndex - 1) });
  },
  closeTour: () => {
    markStudioTourCompleted();
    set({ active: false, stepIndex: 0 });
  },
}));
