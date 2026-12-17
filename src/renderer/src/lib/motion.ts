/** Staggered fade-up used for cards as a view opens. */
export const fadeUp = (i: number): object => ({
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, delay: 0.06 * i, ease: [0.2, 0.8, 0.2, 1] }
})
