// react-dom decides at load time whether the browser has animation events, by
// looking for window.AnimationEvent. jsdom has none, so React would never wire
// onAnimationEnd. Import this before anything that loads react-dom.
if (typeof window !== 'undefined' && !('AnimationEvent' in window)) {
  (window as unknown as { AnimationEvent: typeof Event }).AnimationEvent = class AnimationEvent extends Event {};
}
export {};
