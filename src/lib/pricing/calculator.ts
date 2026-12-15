import type { ColorMode, DuplexMode, PaperSize, PriceQuoteResponse } from '@/types/smartprint';

/**
 * Configurable server-side PKR rate matrix (Phase 1 default rates; managed in Admin Pricing in Phase 6).
 */
export const SERVER_PRINT_RATES_PKR: Record<PaperSize, Record<ColorMode, number>> = {
  A4: { bw: 10, color: 35 },
  Letter: { bw: 12, color: 38 },
  A3: { bw: 25, color: 75 },
};

export function calculateServerQuote(params: {
  totalPages: number;
  copies: number;
  colorMode: ColorMode;
  paperSize: PaperSize;
  duplex: DuplexMode;
}): PriceQuoteResponse {
  const { totalPages, copies, colorMode, paperSize, duplex } = params;
  const costPerPagePkr = SERVER_PRINT_RATES_PKR[paperSize][colorMode];
  const subtotalPkr = totalPages * copies * costPerPagePkr;
  // 10% paper saving discount on double-sided jobs of 2+ pages
  const duplexDiscountPkr =
    duplex === 'double' && totalPages * copies >= 2 ? Math.round(subtotalPkr * 0.1) : 0;
  const totalPkr = Math.max(costPerPagePkr, subtotalPkr - duplexDiscountPkr);

  return {
    ok: true,
    currency: 'PKR',
    totalPages,
    copies,
    printingTypeLabel: colorMode === 'color' ? 'Color' : 'Black & White',
    paperSize,
    duplex,
    costPerPagePkr,
    subtotalPkr,
    duplexDiscountPkr,
    totalPkr,
    rateSource: 'SmartPrint Server Rate Matrix (PKR)',
  };
}
