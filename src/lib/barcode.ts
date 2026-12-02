// Code 128 (set B) barcodes for order codes like "FF-00012", drawn as SVG.
// Any USB/Bluetooth barcode scanner reads these and "types" the code followed by Enter,
// and phone cameras read them through the browser's BarcodeDetector.

// Bar/space widths for each Code 128 symbol value 0..106 (106 = stop, which has a 7th bar).
const PATTERNS = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
  "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
  "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
  "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
  "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
  "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
  "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
  "114131", "311141", "411131", "211412", "211214", "211232", "2331112",
];
const START_B = 104;
const STOP = 106;

/** Bar widths (alternating bar, space, bar, …) in modules for `text`, which must be printable ASCII. */
export function code128(text: string): number[] {
  const values = [...text].map((ch) => {
    const v = ch.charCodeAt(0) - 32;
    if (v < 0 || v > 94) throw new Error(`Code 128 B cannot encode ${JSON.stringify(ch)}`);
    return v;
  });
  const checksum = values.reduce((sum, v, i) => sum + v * (i + 1), START_B) % 103;
  return [START_B, ...values, checksum, STOP].flatMap((v) => [...PATTERNS[v]].map(Number));
}

/** An SVG barcode for `text`. `module` is the width of the thinnest bar in px. */
export function barcodeSvg(text: string, { module = 2, height = 48 }: { module?: number; height?: number } = {}): string {
  const quiet = 10; // blank margin each side, needed by scanners
  let x = quiet;
  const rects: string[] = [];
  code128(text).forEach((w, i) => {
    if (i % 2 === 0) rects.push(`<rect x="${x * module}" y="0" width="${w * module}" height="${height}"/>`);
    x += w;
  });
  const width = (x + quiet) * module;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" shape-rendering="crispEdges" role="img" aria-label="${text}"><rect width="${width}" height="${height}" fill="#fff"/><g fill="#000">${rects.join("")}</g></svg>`;
}

/**
 * The order number in a scanned or typed order code: "FF-00012", "ff00012", " FF-12 " -> 12.
 * Plain numbers are not treated as codes, so typing "12" in a search box still searches.
 */
export function parseOrderCode(raw: string): number | null {
  const m = /^\s*FF-?(\d{1,9})\s*$/i.exec(raw);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isInteger(n) && n > 0 ? n : null;
}
