import { TOTAL_PAGES } from './pagesData.js';

export const VALID_VIEWS = Object.freeze(['landing', 'proposal', 'celebration']);

/**
 * Normalize a 1-based page number.
 * When loop is true, wraps values > totalPages back to 1 (and < 1 to totalPages).
 * @param {number} page
 * @param {number} totalPages
 * @param {boolean} loop
 */
function normalizePage(page, totalPages, loop) {
  if (loop) {
    return ((((page - 1) % totalPages) + totalPages) % totalPages) + 1;
  }
  return Math.min(Math.max(page, 1), totalPages);
}

/**
 * Create an isolated, zero-dependency state manager.
 * @param {object} [options]
 * @param {number} [options.totalPages]
 * @param {boolean} [options.loopPages]
 */
export function createAppState({ totalPages = TOTAL_PAGES, loopPages = true } = {}) {
  const initialState = {
    currentView: 'landing', // 'landing' | 'proposal' | 'celebration'
    currentPage: 1,         // 1..totalPages
    noClickCount: 0,
    popupOpen: false,       // Landing Name Trap modal currently visible
    popupDismissed: false,  // Landing Name Trap modal has been dismissed at least once
    acceptedOnPage: null,
  };

  let state = { ...initialState };
  const listeners = new Set();

  function getState() {
    return { ...state };
  }

  function emit() {
    const snapshot = getState();
    listeners.forEach((listener) => listener(snapshot));
  }

  function patch(partial) {
    state = { ...state, ...partial };
    emit();
    return getState();
  }

  function subscribe(listener) {
    if (typeof listener !== 'function') {
      throw new TypeError('State subscriber must be a function.');
    }
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function setView(view) {
    if (!VALID_VIEWS.includes(view)) {
      throw new RangeError(`Invalid view "${view}". Expected one of: ${VALID_VIEWS.join(', ')}`);
    }
    return patch({ currentView: view });
  }

  function openPopup() {
    return patch({ popupOpen: true });
  }

  function dismissPopup() {
    return patch({ popupOpen: false, popupDismissed: true });
  }

  function resetPopup() {
    return patch({ popupOpen: false, popupDismissed: false });
  }

  function startProposal() {
    return patch({
      currentView: 'proposal',
      currentPage: 1,
      popupOpen: false,
    });
  }

  function goToPage(pageNumber) {
    return patch({
      currentPage: normalizePage(pageNumber, totalPages, loopPages),
    });
  }

  function nextPage() {
    return goToPage(state.currentPage + 1);
  }

  function prevPage() {
    return goToPage(state.currentPage - 1);
  }

  /**
   * Handle a "No" tap: increments total noClickCount and advances currentPage,
   * wrapping seamlessly from totalPages (8) -> 1 when loopPages is enabled.
   */
  function registerNoClick() {
    return patch({
      noClickCount: state.noClickCount + 1,
      currentPage: normalizePage(state.currentPage + 1, totalPages, loopPages),
    });
  }

  /**
   * Handle a "Yes" tap: records the winning page and transitions to celebration.
   */
  function registerYesClick() {
    return patch({
      acceptedOnPage: state.currentPage,
      currentView: 'celebration',
      popupOpen: false,
    });
  }

  function reset() {
    state = { ...initialState };
    emit();
    return getState();
  }

  return {
    getState,
    subscribe,
    setView,
    openPopup,
    dismissPopup,
    resetPopup,
    startProposal,
    goToPage,
    nextPage,
    prevPage,
    registerNoClick,
    registerYesClick,
    reset,
    totalPages,
  };
}

export const appState = createAppState();
