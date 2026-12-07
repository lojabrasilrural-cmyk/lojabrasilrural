import type { ShippingQuote } from '../src/types/store.ts';
import { getStoreConfig } from './db.ts';

interface RegionTable {
  regionName: string;
  pacBaseCents: number;
  pacDays: [number, number];
  sedexBaseCents: number;
  sedexDays: [number, number];
  expressBaseCents: number;
  expressDays: [number, number];
}

// Tabela editável por faixa de CEP brasileiro (1º dígito do CEP)
const REGIONAL_SHIPPING_RULES: Record<string, RegionTable> = {
  '0': {
    regionName: 'Grande São Paulo',
    pacBaseCents: 1990,
    pacDays: [3, 5],
    sedexBaseCents: 2990,
    sedexDays: [1, 2],
    expressBaseCents: 3990,
    expressDays: [1, 1],
  },
  '1': {
    regionName: 'Interior de São Paulo',
    pacBaseCents: 2190,
    pacDays: [3, 6],
    sedexBaseCents: 3290,
    sedexDays: [2, 3],
    expressBaseCents: 4490,
    expressDays: [1, 2],
  },
  '2': {
    regionName: 'Rio de Janeiro e Espírito Santo',
    pacBaseCents: 2690,
    pacDays: [4, 7],
    sedexBaseCents: 4290,
    sedexDays: [2, 4],
    expressBaseCents: 5490,
    expressDays: [1, 3],
  },
  '3': {
    regionName: 'Minas Gerais',
    pacBaseCents: 2590,
    pacDays: [4, 7],
    sedexBaseCents: 3990,
    sedexDays: [2, 4],
    expressBaseCents: 5190,
    expressDays: [1, 3],
  },
  '4': {
    regionName: 'Bahia e Sergipe',
    pacBaseCents: 3490,
    pacDays: [6, 10],
    sedexBaseCents: 5990,
    sedexDays: [3, 5],
    expressBaseCents: 6990,
    expressDays: [2, 4],
  },
  '5': {
    regionName: 'Nordeste Oriental',
    pacBaseCents: 3890,
    pacDays: [7, 12],
    sedexBaseCents: 6490,
    sedexDays: [4, 6],
    expressBaseCents: 7490,
    expressDays: [2, 5],
  },
  '6': {
    regionName: 'Norte e Meio-Norte',
    pacBaseCents: 4490,
    pacDays: [8, 15],
    sedexBaseCents: 7490,
    sedexDays: [4, 7],
    expressBaseCents: 8490,
    expressDays: [3, 5],
  },
  '7': {
    regionName: 'Centro-Oeste (GO, MT, MS, DF, TO)',
    pacBaseCents: 2790,
    pacDays: [4, 7],
    sedexBaseCents: 4590,
    sedexDays: [2, 4],
    expressBaseCents: 5590,
    expressDays: [1, 3],
  },
  '8': {
    regionName: 'Paraná e Santa Catarina',
    pacBaseCents: 2490,
    pacDays: [4, 6],
    sedexBaseCents: 3890,
    sedexDays: [2, 3],
    expressBaseCents: 4890,
    expressDays: [1, 2],
  },
  '9': {
    regionName: 'Rio Grande do Sul',
    pacBaseCents: 2790,
    pacDays: [5, 8],
    sedexBaseCents: 4490,
    sedexDays: [2, 4],
    expressBaseCents: 5490,
    expressDays: [1, 3],
  },
};

export function normalizeCep(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function calculateShippingQuotes(
  rawCep: string,
  subtotalCents: number,
  totalUnits: number
): { cepFormatted: string; quotes: ShippingQuote[] } {
  const digits = normalizeCep(rawCep);
  if (digits.length !== 8 || /^(\d)\1{7}$/.test(digits)) {
    throw new Error('CEP inválido. Informe os 8 dígitos do CEP de entrega (ex.: 14010-000).');
  }

  const config = getStoreConfig();
  const region = REGIONAL_SHIPPING_RULES[digits[0]] ?? REGIONAL_SHIPPING_RULES['7'];
  const extraUnitsCost = Math.max(0, totalUnits - 1) * 350;
  const freePac = subtotalCents >= config.freeShippingThresholdCents;

  const quotes: ShippingQuote[] = [
    {
      method: 'pac',
      label: 'PAC Econômico',
      carrier: 'Correios',
      estimatedDaysMin: region.pacDays[0],
      estimatedDaysMax: region.pacDays[1],
      priceCents: freePac ? 0 : region.pacBaseCents + extraUnitsCost,
      isFree: freePac,
      regionName: region.regionName,
    },
    {
      method: 'sedex',
      label: 'SEDEX Rápido',
      carrier: 'Correios',
      estimatedDaysMin: region.sedexDays[0],
      estimatedDaysMax: region.sedexDays[1],
      priceCents: region.sedexBaseCents + extraUnitsCost,
      isFree: false,
      regionName: region.regionName,
    },
    {
      method: 'express_agro',
      label: 'Expresso Agro / Transportadora',
      carrier: 'Jadlog Agro',
      estimatedDaysMin: region.expressDays[0],
      estimatedDaysMax: region.expressDays[1],
      priceCents: region.expressBaseCents + extraUnitsCost,
      isFree: false,
      regionName: region.regionName,
    },
  ];

  return {
    cepFormatted: `${digits.slice(0, 5)}-${digits.slice(5)}`,
    quotes,
  };
}
