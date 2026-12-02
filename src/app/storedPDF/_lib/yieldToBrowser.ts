/** Lets the browser paint and handle clicks (Cancel, Stop) between two pages of heavy work. */
export function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
