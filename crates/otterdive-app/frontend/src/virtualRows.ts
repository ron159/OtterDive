// Keep the native scroll container and selection. Overlapping rows keep their
// DOM identity as the viewport moves, including an ongoing drag selection.
export function mountVirtualRows(
  list: HTMLElement,
  viewport: HTMLElement,
  count: () => number,
  offset: (row: number) => number,
  create: (row: number) => HTMLElement,
) {
  const top = document.createElement("div");
  const bottom = document.createElement("div");
  const savedScrollTop = list === viewport ? viewport.scrollTop : undefined;
  bottom.style.height = offset(count()) + "px";
  list.style.display = "block";
  list.replaceChildren(top, bottom);
  if (savedScrollTop !== undefined) viewport.scrollTop = savedScrollTop;
  const nodes = new Map<number, HTMLElement>();
  let frame = 0;
  let first = 0;
  let end = 0;

  function rowAt(y: number) {
    let low = 0, high = count();
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (offset(mid + 1) <= y) low = mid + 1;
      else high = mid;
    }
    return low;
  }
  function origin() {
    return list === viewport
      ? 0
      : list.getBoundingClientRect().top - viewport.getBoundingClientRect().top + viewport.scrollTop;
  }
  function update(changedRow = -1) {
    const length = count();
    const y = viewport.scrollTop - origin();
    let from = Math.max(0, rowAt(y) - 20);
    let to = Math.min(length, rowAt(y + viewport.clientHeight) + 21);
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed && (list.contains(selection.anchorNode) || list.contains(selection.focusNode))) {
      from = Math.min(first, from);
      to = Math.max(Math.min(length, end), to);
    }
    for (const [index, node] of nodes) {
      if (index < from || index >= to || index === changedRow) {
        node.remove();
        nodes.delete(index);
      }
    }
    let next: HTMLElement = bottom;
    for (let i = to - 1; i >= from; i--) {
      let node = nodes.get(i);
      if (!node) {
        node = create(i);
        list.insertBefore(node, next);
        nodes.set(i, node);
      }
      next = node;
    }
    top.style.height = offset(from) + "px";
    bottom.style.height = (offset(length) - offset(to)) + "px";
    first = from;
    end = to;
  }
  function schedule() {
    if (!frame) {
      frame = requestAnimationFrame(() => {
        frame = 0;
        update();
      });
    }
  }
  const observer = new ResizeObserver(schedule);
  observer.observe(viewport);
  viewport.addEventListener("scroll", schedule, { passive: true });
  update();
  return {
    update,
    replace(index: number, node: HTMLElement) {
      if (nodes.has(index)) nodes.set(index, node);
    },
    reveal(row: number) {
      const y = origin() + offset(row);
      if (viewport.scrollTop > y) viewport.scrollTop = y;
      else if (y + offset(row + 1) - offset(row) > viewport.scrollTop + viewport.clientHeight) {
        viewport.scrollTop = y + offset(row + 1) - offset(row) - viewport.clientHeight;
      }
      update();
    },
    dispose() {
      observer.disconnect();
      viewport.removeEventListener("scroll", schedule);
      cancelAnimationFrame(frame);
    },
  };
}
