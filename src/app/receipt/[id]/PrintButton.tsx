"use client";

export default function PrintButton() {
  return (
    <button onClick={() => window.print()} className="no-print btn-primary mt-6 w-full font-sans">
      Print
    </button>
  );
}
