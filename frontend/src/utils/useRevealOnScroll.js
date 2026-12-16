import { useEffect } from 'react';

/**
 * Observes matching elements and adds `.is-visible` once they enter the viewport
 * for smooth Web Summit-style staggered image/card reveal without layout shifts.
 */
export function useRevealOnScroll(selector, depKey) {
  useEffect(() => {
    const elements = Array.from(document.querySelectorAll(selector));
    if (!elements.length) return undefined;

    if (typeof IntersectionObserver === 'undefined') {
      elements.forEach((el) => el.classList.add('is-visible'));
      return undefined;
    }

    const revealIfInView = (el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight + 80 && rect.bottom > -80) {
        el.classList.add('is-visible');
        return true;
      }
      return false;
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.01, rootMargin: '120px 0px 120px 0px' }
    );

    elements.forEach((el) => {
      if (!el.classList.contains('is-visible') && !revealIfInView(el)) {
        observer.observe(el);
      }
    });

    return () => observer.disconnect();
  }, [selector, depKey]);
}
