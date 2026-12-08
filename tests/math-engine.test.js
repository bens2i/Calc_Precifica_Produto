import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  ERROR_INVALID_DENOMINATOR,
  parseNumericInput,
  sanitizeNonNegative,
  formatCurrencyBRL,
  formatPercentBR,
  formatMarkup,
  classifyMarginHealth,
  calculateMinimumPrice,
  calculateSuggestedPrice,
  calculateCurrentPriceXRay,
  calculateBreakEven,
  calculateDiscountSimulation,
  calculatePriceComposition,
  evaluatePricingSession,
} from '../js/math-engine.js';

const TOLERANCE = 0.01;

function assertClose(actual, expected, message = '') {
  assert.equal(typeof actual, 'number', `Esperava número, recebeu ${typeof actual}. ${message}`);
  assert.ok(Number.isFinite(actual), `Esperava número finito, recebeu ${actual}. ${message}`);
  assert.ok(
    Math.abs(actual - expected) < TOLERANCE,
    `${message} Esperado: ${expected}, Obtido: ${actual} (diferença: ${Math.abs(actual - expected)})`
  );
}

describe('Parser numérico pt-BR / en-US e sanitização', () => {
  it('aceita vírgula e ponto como separador decimal', () => {
    assertClose(parseNumericInput('45,50'), 45.5);
    assertClose(parseNumericInput('45.50'), 45.5);
    assertClose(parseNumericInput('11,2'), 11.2);
    assertClose(parseNumericInput('11.2'), 11.2);
  });

  it('aceita formatos com milhar pt-BR, símbolo R$ e percentual', () => {
    assertClose(parseNumericInput('3.500,00'), 3500);
    assertClose(parseNumericInput('R$ 1.234,56'), 1234.56);
    assertClose(parseNumericInput('18,45%'), 18.45);
    assertClose(parseNumericInput('1.000.000'), 1000000);
  });

  it('sanitiza entradas vazias, inválidas e negativas para 0', () => {
    assert.equal(parseNumericInput(''), 0);
    assert.equal(parseNumericInput('   '), 0);
    assert.equal(parseNumericInput(null), 0);
    assert.equal(parseNumericInput(undefined), 0);
    assert.equal(parseNumericInput('-45,50'), 0);
    assert.equal(parseNumericInput(-100), 0);
    assert.equal(parseNumericInput(NaN), 0);
    assert.equal(parseNumericInput(Infinity), 0);
    assert.equal(sanitizeNonNegative('-12.3'), 0);
  });
});

describe('Formatação pt-BR e semáforo de saúde da margem', () => {
  it('formata moeda BRL, percentual e markup corretamente', () => {
    const brl = formatCurrencyBRL(1234.56);
    assert.ok(brl.includes('1.234,56'), `Formato BRL inesperado: ${brl}`);
    assert.ok(brl.includes('R$'), `Símbolo R$ ausente: ${brl}`);
    assert.equal(formatPercentBR(18.45), '18,45%');
    assert.equal(formatMarkup(2.0408), '2,04x');
    assert.equal(formatMarkup(null), '—');
  });

  it('classifica o semáforo de saúde conforme regras (>=15%, 0.01-14.99%, <=0%)', () => {
    assert.equal(classifyMarginHealth(20, true), 'healthy');
    assert.equal(classifyMarginHealth(15, true), 'healthy');
    assert.equal(classifyMarginHealth(14.99, true), 'warning');
    assert.equal(classifyMarginHealth(0.01, true), 'warning');
    assert.equal(classifyMarginHealth(0, true), 'danger');
    assert.equal(classifyMarginHealth(-5.5, true), 'danger');
    assert.equal(classifyMarginHealth(0, false), 'neutral');
  });
});

describe('Fórmulas "Por Dentro" — Modo 1 (Formar Preço) e Cenários Oficiais', () => {
  it('Cenário 1: Produto em Marketplace (E-commerce)', () => {
    const session = evaluatePricingSession(
      {
        custoProduto: 42.0,
        custoFixoVenda: 6.0,
        aliquotaImposto: 6,
        taxaCanal: 16,
        comissaoVenda: 2,
        margemDesejada: 20,
        custoFixoMensal: 4500.0,
      },
      'formar'
    );

    assert.equal(session.valid, true);
    assert.equal(session.isNeutral, false);
    // PV_min = 48 / (1 - 0.24) = 63.15789...
    assertClose(session.precoMinimo, 63.16, 'Preço mínimo Marketplace');
    // PV_ideal = 48 / (1 - 0.44) = 85.71428...
    assertClose(session.precoAtivo, 85.71, 'Preço ideal Marketplace');
    // LL_u = 85.71428 * 0.20 = 17.14285...
    assertClose(session.lucroLiquidoUnitario, 17.14, 'Lucro líquido Marketplace');
    assertClose(session.margemLiquidaPercent, 20.0, 'Margem líquida Marketplace');
    // Markup = 85.71428 / 42 = 2.0408...
    assertClose(session.markup, 2.04, 'Markup Marketplace');
    assert.equal(session.health, 'healthy');
    // Break-even: ceil(4500 / 17.142857) = ceil(262.5) = 263; Faturamento = 22500
    assert.equal(session.breakEven.status, 'ok');
    assert.equal(session.breakEven.unidadesMinimas, 263);
    assertClose(session.breakEven.faturamentoMinimo, 22500.0, 'Faturamento break-even');
  });

  it('Cenário 2: Combo Artesanal (Delivery)', () => {
    const session = evaluatePricingSession(
      {
        custoProduto: '18,50',
        custoFixoVenda: '3,50',
        aliquotaImposto: 4,
        taxaCanal: 23,
        comissaoVenda: 0,
        margemDesejada: 22,
        custoFixoMensal: '6.000,00',
      },
      'formar'
    );

    assert.equal(session.valid, true);
    // PV_min = 22 / 0.73 = 30.13698...
    assertClose(session.precoMinimo, 30.14, 'Preço mínimo Delivery');
    // PV_ideal = 22 / 0.51 = 43.13725...
    assertClose(session.precoAtivo, 43.14, 'Preço ideal Delivery');
    // LL_u = 9.490196...
    assertClose(session.lucroLiquidoUnitario, 9.49, 'Lucro líquido Delivery');
    assertClose(session.margemLiquidaPercent, 22.0, 'Margem líquida Delivery');
    // Break-even: ceil(6000 / 9.490196) = 633; Faturamento = 6000 / 0.22 = 27272.73
    assert.equal(session.breakEven.unidadesMinimas, 633);
    assertClose(session.breakEven.faturamentoMinimo, 27272.73, 'Faturamento break-even Delivery');
  });

  it('Cenário 3: Projeto / Serviço B2B', () => {
    const session = evaluatePricingSession(
      {
        custoProduto: 450,
        custoFixoVenda: 50,
        aliquotaImposto: '11,2',
        taxaCanal: '2,5',
        comissaoVenda: 5,
        margemDesejada: 30,
        custoFixoMensal: 3000,
      },
      'formar'
    );

    assert.equal(session.valid, true);
    // PV_min = 500 / 0.813 = 615.00615...
    assertClose(session.precoMinimo, 615.01, 'Preço mínimo B2B');
    // PV_ideal = 500 / 0.513 = 974.65886...
    assertClose(session.precoAtivo, 974.66, 'Preço ideal B2B');
    // LL_u = 292.39766...
    assertClose(session.lucroLiquidoUnitario, 292.4, 'Lucro líquido B2B');
    assertClose(session.margemLiquidaPercent, 30.0, 'Margem líquida B2B');
    // Break-even: ceil(3000 / 292.39766) = ceil(10.26) = 11; Faturamento = 10000
    assert.equal(session.breakEven.unidadesMinimas, 11);
    assertClose(session.breakEven.faturamentoMinimo, 10000.0, 'Faturamento break-even B2B');
  });

  it('retorna markup null quando custoProduto é 0 (mesmo com custoFixoVenda > 0)', () => {
    const result = calculateSuggestedPrice({
      custoProduto: 0,
      custoFixoVenda: 10,
      aliquotaImposto: 10,
      margemDesejada: 20,
    });
    assert.equal(result.valid, true);
    assert.equal(result.markup, null);
    assertClose(result.precoIdeal, 14.29);
  });
});

describe('Modo 2 — Raio-X de Preço Atual', () => {
  it('calcula deduções, lucro líquido real e margem real corretamente', () => {
    const result = calculateCurrentPriceXRay({
      custoProduto: 45,
      custoFixoVenda: 5,
      aliquotaImposto: 6,
      taxaCanal: 14,
      comissaoVenda: 0,
      precoPraticado: 100,
    });

    assert.equal(result.valid, true);
    // T% = 20% -> D% = 20, LL_real = 100 - 50 - 20 = 30, M_real = 30%
    assertClose(result.deducoesValor, 20.0);
    assertClose(result.lucroLiquidoReal, 30.0);
    assertClose(result.margemLiquidaRealPercent, 30.0);
    // PV_min = 50 / 0.80 = 62.50
    assertClose(result.precoMinimo, 62.5);
    assertClose(result.markup, 2.22);
  });

  it('identifica prejuízo quando preço praticado está abaixo do preço mínimo', () => {
    const session = evaluatePricingSession(
      {
        custoProduto: 50,
        custoFixoVenda: 10,
        aliquotaImposto: 10,
        taxaCanal: 15,
        precoPraticado: 70,
        custoFixoMensal: 2000,
      },
      'raiox'
    );

    assert.equal(session.valid, true);
    // D% = 70 * 0.25 = 17.50; LL_real = 70 - 60 - 17.50 = -7.50; M = -10.71%
    assertClose(session.lucroLiquidoUnitario, -7.5);
    assertClose(session.margemLiquidaPercent, -10.71);
    assert.equal(session.health, 'danger');
    assert.equal(session.breakEven.status, 'impossible');
  });
});

describe('Simulador de Desconto Promocional', () => {
  it('calcula impacto no lucro e aumento de volume necessário corretamente', () => {
    // PV_ativo = 100, Cu+Cvu = 50, T% = 20%, LL_ativo = 30
    // Desconto d = 10% -> PV_desc = 90, D = 18, LL_desc = 90 - 50 - 18 = 22
    // DeltaV% = ((30 / 22) - 1) * 100 = 36.3636...%
    const sim = calculateDiscountSimulation({
      precoAtivo: 100,
      lucroAtivo: 30,
      custoProduto: 45,
      custoFixoVenda: 5,
      taxaTotalDecimal: 0.2,
      descontoSimulado: 10,
    });

    assert.equal(sim.ativo, true);
    assert.equal(sim.compensavel, true);
    assertClose(sim.precoComDesconto, 90.0);
    assertClose(sim.lucroComDesconto, 22.0);
    assertClose(sim.margemComDescontoPercent, 24.44);
    assertClose(sim.impactoLucroUnitario, -8.0);
    assertClose(sim.aumentoVolumeNecessarioPercent, 36.36);
  });

  it('sinaliza desconto não compensável quando zera ou negativa o lucro', () => {
    const sim = calculateDiscountSimulation({
      precoAtivo: 100,
      lucroAtivo: 10,
      custoProduto: 70,
      custoFixoVenda: 0,
      taxaTotalDecimal: 0.2,
      descontoSimulado: 20,
    });
    // PV_desc = 80, D = 16, LL_desc = 80 - 70 - 16 = -6
    assertClose(sim.lucroComDesconto, -6.0);
    assert.equal(sim.compensavel, false);
    assert.equal(sim.aumentoVolumeNecessarioPercent, null);
  });
});

describe('Casos de Borda e Validações Críticas', () => {
  it('estado neutro com todos os campos vazios retorna R$ 0,00 sem erros', () => {
    const sessionFormar = evaluatePricingSession({}, 'formar');
    assert.equal(sessionFormar.valid, true);
    assert.equal(sessionFormar.isNeutral, true);
    assert.equal(sessionFormar.error, null);
    assert.equal(sessionFormar.precoAtivo, 0);
    assert.equal(sessionFormar.precoMinimo, 0);
    assert.equal(sessionFormar.lucroLiquidoUnitario, 0);
    assert.equal(sessionFormar.health, 'neutral');

    const sessionRaioX = evaluatePricingSession({}, 'raiox');
    assert.equal(sessionRaioX.valid, true);
    assert.equal(sessionRaioX.isNeutral, true);
    assert.equal(sessionRaioX.error, null);
    assert.equal(sessionRaioX.precoAtivo, 0);
    assert.equal(sessionRaioX.health, 'neutral');
  });

  it('bloqueia denominador inválido quando T% >= 100% sem gerar Infinity ou NaN', () => {
    const min100 = calculateMinimumPrice({
      custoProduto: 50,
      aliquotaImposto: 50,
      taxaCanal: 50,
    });
    assert.equal(min100.valid, false);
    assert.equal(min100.error, ERROR_INVALID_DENOMINATOR);
    assert.equal(min100.precoMinimo, null);

    const minOver = calculateMinimumPrice({
      custoProduto: 50,
      aliquotaImposto: 60,
      taxaCanal: 50,
    });
    assert.equal(minOver.valid, false);
    assert.equal(minOver.precoMinimo, null);
  });

  it('bloqueia denominador inválido quando T% + M% >= 100% no Preço Ideal', () => {
    const exact100 = evaluatePricingSession(
      {
        custoProduto: 50,
        aliquotaImposto: 20,
        taxaCanal: 30,
        margemDesejada: 50,
      },
      'formar'
    );
    assert.equal(exact100.valid, false);
    assert.equal(exact100.error, ERROR_INVALID_DENOMINATOR);
    assert.equal(exact100.precoAtivo, null);
    // PV_min ainda é válido (50 / 0.50 = 100)
    assertClose(exact100.precoMinimo, 100.0);

    const over100 = evaluatePricingSession(
      {
        custoProduto: 50,
        aliquotaImposto: 40,
        taxaCanal: 30,
        comissaoVenda: 10,
        margemDesejada: 35,
      },
      'formar'
    );
    assert.equal(over100.valid, false);
    assert.equal(over100.error, ERROR_INVALID_DENOMINATOR);
    assert.equal(over100.precoAtivo, null);
  });

  it('calcula composição da barra empilhada corretamente em lucro e prejuízo', () => {
    const compProfit = calculatePriceComposition({
      precoAtivo: 100,
      custoTotalUnitario: 50,
      deducoesValor: 25,
      lucroLiquido: 25,
    });
    assert.equal(compProfit.isPrejuizo, false);
    assertClose(compProfit.barCustoPercent + compProfit.barTaxasPercent + compProfit.barLucroPercent, 100);

    const compLoss = calculatePriceComposition({
      precoAtivo: 70,
      custoTotalUnitario: 60,
      deducoesValor: 17.5,
      lucroLiquido: -7.5,
    });
    assert.equal(compLoss.isPrejuizo, true);
    assert.equal(compLoss.barLucroPercent, 0);
    assertClose(compLoss.barCustoPercent + compLoss.barTaxasPercent, 100);
  });

  it('break-even retorna no_fixed_cost quando custoFixoMensal é 0', () => {
    const be = calculateBreakEven({
      custoFixoMensal: 0,
      margemContribuicaoUnitaria: 25,
      precoAtivo: 100,
    });
    assert.equal(be.status, 'no_fixed_cost');
    assert.equal(be.unidadesMinimas, null);
    assert.equal(be.faturamentoMinimo, null);
  });
});
