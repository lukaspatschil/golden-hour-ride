/** An element of index.html by id. They are all there from the start, so a missing one is a bug worth an error. */
export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error('missing #' + id);
  return el as T;
};
