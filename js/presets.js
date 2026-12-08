/**
 * Presets fechados de sugestões rápidas (chips) e cenários de demonstração voláteis.
 * Todos os dados residem exclusivamente em memória (zero persistência).
 */

export const FIELD_CHIPS = Object.freeze({
  custoFixoVenda: Object.freeze([
    Object.freeze({ label: 'R$ 0', value: '0,00' }),
    Object.freeze({ label: 'R$ 4,00 (Shopee)', value: '4,00' }),
    Object.freeze({ label: 'R$ 6,00 (ML)', value: '6,00' }),
  ]),
  aliquotaImposto: Object.freeze([
    Object.freeze({ label: '0% (MEI)', value: '0' }),
    Object.freeze({ label: '6% (Simples)', value: '6' }),
    Object.freeze({ label: '11,2%', value: '11,2' }),
  ]),
  taxaCanal: Object.freeze([
    Object.freeze({ label: '0% (Pix)', value: '0' }),
    Object.freeze({ label: '3,5% (Crédito)', value: '3,5' }),
    Object.freeze({ label: '14% (Shopee)', value: '14' }),
    Object.freeze({ label: '16% (ML)', value: '16' }),
  ]),
  comissaoVenda: Object.freeze([
    Object.freeze({ label: '0%', value: '0' }),
    Object.freeze({ label: '3%', value: '3' }),
    Object.freeze({ label: '5%', value: '5' }),
    Object.freeze({ label: '10%', value: '10' }),
  ]),
  margemDesejada: Object.freeze([
    Object.freeze({ label: '15%', value: '15' }),
    Object.freeze({ label: '25%', value: '25' }),
    Object.freeze({ label: '35%', value: '35' }),
  ]),
  custoFixoMensal: Object.freeze([
    Object.freeze({ label: 'R$ 1.500', value: '1.500,00' }),
    Object.freeze({ label: 'R$ 3.500', value: '3.500,00' }),
    Object.freeze({ label: 'R$ 8.000', value: '8.000,00' }),
  ]),
  descontoSimulado: Object.freeze([
    Object.freeze({ label: '5%', value: '5' }),
    Object.freeze({ label: '10%', value: '10' }),
    Object.freeze({ label: '15%', value: '15' }),
    Object.freeze({ label: '20%', value: '20' }),
  ]),
});

export const DEMO_SCENARIOS = Object.freeze([
  Object.freeze({
    id: 'marketplace',
    title: 'Produto em Marketplace',
    subtitle: 'E-commerce · Taxa 16% + R$ 6,00',
    badge: 'E-commerce',
    mode: 'formar',
    values: Object.freeze({
      custoProduto: '42,00',
      custoFixoVenda: '6,00',
      aliquotaImposto: '6',
      taxaCanal: '16',
      comissaoVenda: '2',
      margemDesejada: '20',
      precoPraticado: '',
      custoFixoMensal: '4.500,00',
      descontoSimulado: '',
    }),
  }),
  Object.freeze({
    id: 'delivery',
    title: 'Combo Artesanal',
    subtitle: 'Delivery · App 23% + Embalagem',
    badge: 'Delivery',
    mode: 'formar',
    values: Object.freeze({
      custoProduto: '18,50',
      custoFixoVenda: '3,50',
      aliquotaImposto: '4',
      taxaCanal: '23',
      comissaoVenda: '0',
      margemDesejada: '22',
      precoPraticado: '',
      custoFixoMensal: '6.000,00',
      descontoSimulado: '',
    }),
  }),
  Object.freeze({
    id: 'b2b',
    title: 'Projeto / Serviço B2B',
    subtitle: 'Serviços · Imposto 11,2% + Margem 30%',
    badge: 'B2B',
    mode: 'formar',
    values: Object.freeze({
      custoProduto: '450,00',
      custoFixoVenda: '50,00',
      aliquotaImposto: '11,2',
      taxaCanal: '2,5',
      comissaoVenda: '5',
      margemDesejada: '30',
      precoPraticado: '',
      custoFixoMensal: '3.000,00',
      descontoSimulado: '',
    }),
  }),
]);

export const CHANNEL_COMPARISONS = Object.freeze([
  Object.freeze({ name: 'Venda Direta (Pix)', taxaCanal: 0, tarifaFixaExtra: 0 }),
  Object.freeze({ name: 'Cartão de Crédito', taxaCanal: 3.5, tarifaFixaExtra: 0 }),
  Object.freeze({ name: 'Shopee (Padrão)', taxaCanal: 14, tarifaFixaExtra: 4 }),
  Object.freeze({ name: 'Mercado Livre', taxaCanal: 16, tarifaFixaExtra: 6 }),
]);
