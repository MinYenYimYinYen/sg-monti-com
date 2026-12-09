// Browser only: PDF.js cannot load on the server. Imported only by code that runs in a click handler or a
// thunk, and it loads `react-pdf` on demand, so nothing PDF.js is pulled in when a screen is rendered.

/** A box on a page as fractions (0 to 1) of the page's width and height, from the page's top left. */
export type PageBox = { x: number; y: number; width: number; height: number };

// The same worker, at the same version of PDF.js, that `StoredPdfPageCanvas` sets. Setting it again is harmless.
function workerSrcFor(version: string): string {
  return `//unpkg.com/pdfjs-dist@${version}/build/pdf.worker.min.mjs`;
}

/**
 * Draws only `box` of a stored page to a new canvas. Each stored page is a one-page PDF, so the page drawn is
 * always the first. `sizeFor` is told the page's own size in points and returns how large to draw the box
 * (see `pictureCaptureSize`), so the layout rule stays pure and this file stays plumbing.
 *
 * The page is drawn shifted so the box lands on the canvas, which is the size of the box and not of the page.
 * The bytes are copied first: PDF.js hands the buffer it is given to its worker and empties it, and the
 * cached page must stay usable.
 */
export async function renderPageRegion({
  blob,
  box,
  sizeFor,
}: {
  blob: Blob;
  box: PageBox;
  sizeFor: (pageSize: { widthPoints: number; heightPoints: number }) => { scale: number; widthPx: number; heightPx: number };
}): Promise<HTMLCanvasElement> {
  const { pdfjs } = await import("react-pdf");
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrcFor(pdfjs.version);

  const data = new Uint8Array(await blob.arrayBuffer());
  const pdf = await pdfjs.getDocument({ data }).promise;
  try {
    const page = await pdf.getPage(1);
    const pageSize = page.getViewport({ scale: 1 });
    const { scale, widthPx, heightPx } = sizeFor({ widthPoints: pageSize.width, heightPoints: pageSize.height });
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    canvas.width = widthPx;
    canvas.height = heightPx;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser could not prepare the picture.");

    await page.render({
      canvas,
      canvasContext: context,
      viewport,
      // Moves the page up and left by the box's own offset, so the box's top left is the canvas's.
      transform: [1, 0, 0, 1, -box.x * viewport.width, -box.y * viewport.height],
      // JPEG has no alpha, so the page is drawn on white rather than left transparent.
      background: "#ffffff",
    }).promise;
    return canvas;
  } finally {
    await pdf.destroy();
  }
}
