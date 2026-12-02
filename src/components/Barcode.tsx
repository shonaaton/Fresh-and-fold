import { barcodeSvg } from "@/lib/barcode";

/** A scannable Code 128 barcode with the text printed under it. */
export function Barcode({ value, module = 2, height = 48, className = "" }: { value: string; module?: number; height?: number; className?: string }) {
  return (
    <div className={`inline-flex flex-col items-center ${className}`}>
      <span className="block max-w-full [&>svg]:h-auto [&>svg]:max-w-full" dangerouslySetInnerHTML={{ __html: barcodeSvg(value, { module, height }) }} />
      <span className="mt-0.5 font-mono text-[11px] tracking-[0.2em]">{value}</span>
    </div>
  );
}
