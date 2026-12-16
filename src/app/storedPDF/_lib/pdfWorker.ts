// Browser only. Points PDF.js at a copy of its worker served from our own origin.
// `pdfjs-dist` is pinned in package.json to the exact version `react-pdf` uses: a different version
// makes PDF.js refuse the worker. Bump the pin together with `react-pdf`.
export function setOwnPdfWorker(pdfjs: { GlobalWorkerOptions: { workerSrc: string } }): void {
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
}
