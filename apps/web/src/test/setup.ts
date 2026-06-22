import '@testing-library/jest-dom/vitest';

// Mantine requires window.matchMedia — jsdom doesn't implement it
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
});

// ResizeObserver is not available in jsdom
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// IntersectionObserver is not available in jsdom
class MockIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() { return []; }
}
global.IntersectionObserver = MockIntersectionObserver as any;

// HTMLDialogElement is not fully supported in jsdom
HTMLDialogElement.prototype.show = function() {};
HTMLDialogElement.prototype.showModal = function() {};
HTMLDialogElement.prototype.close = function() {};
