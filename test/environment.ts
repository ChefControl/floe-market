// Simulation suites run directly in Node. Only browser suites install DOM and WebGL fixtures.
if (typeof window !== 'undefined') await import('./setup');
export {};
