/**
 * Motor Matemático ("Por Dentro") — Calculadora de Precificação e Margem Real
 * Módulo ES6 puro, sem efeitos colaterais e sem persistência.
 * Compatível com navegador (ES Modules) e Node.js (node:test).
 */

export const ERROR_INVALID_DENOMINATOR =
  'A soma das taxas e margem desejada atingiu ou ultrapassou 100% do preço de venda, tornando o cálculo matematicamente inviável.';

const currencyFormatterBRL = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const numberFormatterBR2 = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const integerFormatterBR = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 0,
});

/**
 * Converte strings numéricas pt-BR ou en-US (ex: "45,50", "45.50", "3.500,00")
 * em número não negativo. Entradas inválidas, vazias ou negativas retornam 0.
 * @param {number|string|null|undefined} raw
 * @returns {number}
 */
export function parseNumericInput(raw) {
  if (raw === null || raw === undefined) return 0;

  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? raw : 0;
  }

  if (typeof raw !== 'string') return 0;

  const trimmed = raw.trim();
  if (!trimmed) return 0;

  // Bloqueia valores negativos explicitamente
  if (trimmed.includes('-')) return 0;

  // Remove símbolo de moeda, percentual e espaços
  const cleaned = trimmed.replace(/[R$\s%]/gi, '');
  if (!cleaned) return 0;

  // Aceita apenas dígitos, pontos e vírgulas
  if (!/^[0-9.,]+$/.test(cleaned)) return 0;

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  let normalized = cleaned;

  if (hasComma && hasDot) {
    // O último separador define a parte decimal (ex: "3.500,00" ou "3,500.00")
    const lastComma = cleaned.lastIndexOf(',');
    const lastDot = cleaned.lastIndexOf('.');
    if (lastComma > lastDot) {
      normalized = cleaned.replace(/\./g, '').replace(/,/g, '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    const parts = cleaned.split(',');
    if (parts.length === 2) {
      normalized = `${parts[0]}.${parts[1]}`;
    } else {
      const dec = parts.pop();
      normalized = `${parts.join('')}.${dec}`;
    }
  } else if (hasDot) {
    const parts = cleaned.split('.');
    if (parts.length === 2) {
      // Único ponto é tratado como separador decimal (ex: "45.50" -> 45.5)
      normalized = cleaned;
    } else {
      // Múltiplos pontos são separadores de milhar (ex: "1.000.000")
      normalized = parts.join('');
    }
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return parsed;
}

/**
 * Garante um número finito não negativo.
 * @param {number|string|null|undefined} value
 * @returns {number}
 */
export function sanitizeNonNegative(value) {
  return parseNumericInput(value);
}

/**
 * Formata um valor monetário no padrão pt-BR (R$ 1.234,56).
 * @param {number|null|undefined} value
 * @returns {string}
 */
export function formatCurrencyBRL(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '—';
  }
  const safe = Object.is(value, -0) || Math.abs(value) < 0.0000001 ? 0 : value;
  return currencyFormatterBRL.format(safe);
}

/**
 * Formata um percentual com 2 casas decimais e vírgula (ex: 18,45%).
 * @param {number|null|undefined} value
 * @returns {string}
 */
export function formatPercentBR(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '—';
  }
  const safe = Object.is(value, -0) || Math.abs(value) < 0.0000001 ? 0 : value;
  return `${numberFormatterBR2.format(safe)}%`;
}

/**
 * Formata o markup multiplicador (ex: 2,04x) ou "—" quando indisponível.
 * @param {number|null|undefined} value
 * @returns {string}
 */
export function formatMarkup(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '—';
  }
  return `${numberFormatterBR2.format(value)}x`;
}

/**
 * Formata inteiros no padrão pt-BR (ex: 1.250).
 * @param {number|null|undefined} value
 * @returns {string}
 */
export function formatIntegerBR(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '—';
  }
  return integerFormatterBR.format(Math.round(value));
}

/**
 * Classifica a saúde da margem líquida para o semáforo visual:
 * - 'healthy' (Verde): >= 15%
 * - 'warning' (Âmbar): > 0% e < 15%
 * - 'danger' (Vermelho): <= 0%
 * - 'neutral': estado inicial sem dados ativos
 * @param {number|null} marginPercent
 * @param {boolean} isActive
 * @returns {'healthy'|'warning'|'danger'|'neutral'}
 */
export function classifyMarginHealth(marginPercent, isActive = true) {
  if (!isActive || marginPercent === null || !Number.isFinite(marginPercent)) {
    return 'neutral';
  }
  // Pequena tolerância de ponto flutuante para 15,00% exato
  if (marginPercent >= 15 - 1e-9) {
    return 'healthy';
  }
  if (marginPercent > 1e-9) {
    return 'warning';
  }
  return 'danger';
}

/**
 * Normaliza e sanitiza todos os campos de entrada da calculadora.
 * @param {Record<string, number|string|null|undefined>} rawInputs
 */
export function normalizeInputs(rawInputs = {}) {
  const custoProduto = sanitizeNonNegative(rawInputs.custoProduto);
  const custoFixoVenda = sanitizeNonNegative(rawInputs.custoFixoVenda);
  const aliquotaImposto = sanitizeNonNegative(rawInputs.aliquotaImposto);
  const taxaCanal = sanitizeNonNegative(rawInputs.taxaCanal);
  const comissaoVenda = sanitizeNonNegative(rawInputs.comissaoVenda);
  const margemDesejada = sanitizeNonNegative(rawInputs.margemDesejada);
  const precoPraticado = sanitizeNonNegative(rawInputs.precoPraticado);
  const custoFixoMensal = sanitizeNonNegative(rawInputs.custoFixoMensal);
  const descontoSimulado = Math.min(100, sanitizeNonNegative(rawInputs.descontoSimulado));

  const custoTotalUnitario = custoProduto + custoFixoVenda;
  const taxaTotalPercent = aliquotaImposto + taxaCanal + comissaoVenda;
  const taxaTotalDecimal = taxaTotalPercent / 100;
  const margemDecimal = margemDesejada / 100;

  return {
    custoProduto,
    custoFixoVenda,
    aliquotaImposto,
    taxaCanal,
    comissaoVenda,
    margemDesejada,
    precoPraticado,
    custoFixoMensal,
    descontoSimulado,
    custoTotalUnitario,
    taxaTotalPercent,
    taxaTotalDecimal,
    margemDecimal,
  };
}

/**
 * Calcula o Preço Mínimo (Zero a Zero, M% = 0):
 * PV_min = (Cu + Cvu) / (1 - T%)
 */
export function calculateMinimumPrice(rawInputs = {}) {
  const inputs = normalizeInputs(rawInputs);
  const denominator = 1 - inputs.taxaTotalDecimal;

  if (denominator <= 0) {
    return {
      valid: false,
      error: ERROR_INVALID_DENOMINATOR,
      precoMinimo: null,
    };
  }

  const precoMinimo = inputs.custoTotalUnitario / denominator;
  return {
    valid: true,
    error: null,
    precoMinimo,
  };
}

/**
 * Modo 1 — Formar Preço ("Por Dentro"):
 * PV_ideal = (Cu + Cvu) / (1 - (T% + M%))
 */
export function calculateSuggestedPrice(rawInputs = {}) {
  const inputs = normalizeInputs(rawInputs);
  const minResult = calculateMinimumPrice(inputs);
  const idealDenominator = 1 - (inputs.taxaTotalDecimal + inputs.margemDecimal);

  if (!minResult.valid || idealDenominator <= 0) {
    return {
      valid: false,
      error: ERROR_INVALID_DENOMINATOR,
      precoMinimo: minResult.precoMinimo,
      precoIdeal: null,
      deducoesValor: null,
      impostoValor: null,
      taxaCanalValor: null,
      comissaoValor: null,
      lucroLiquidoUnitario: null,
      margemLiquidaPercent: null,
      markup: null,
    };
  }

  const precoIdeal = inputs.custoTotalUnitario / idealDenominator;
  const deducoesValor = precoIdeal * inputs.taxaTotalDecimal;
  const impostoValor = precoIdeal * (inputs.aliquotaImposto / 100);
  const taxaCanalValor = precoIdeal * (inputs.taxaCanal / 100);
  const comissaoValor = precoIdeal * (inputs.comissaoVenda / 100);
  const lucroLiquidoUnitario = precoIdeal - inputs.custoTotalUnitario - deducoesValor;
  const margemLiquidaPercent =
    precoIdeal > 0 ? (lucroLiquidoUnitario / precoIdeal) * 100 : 0;
  const markup = inputs.custoProduto > 0 ? precoIdeal / inputs.custoProduto : null;

  return {
    valid: true,
    error: null,
    precoMinimo: minResult.precoMinimo,
    precoIdeal,
    deducoesValor,
    impostoValor,
    taxaCanalValor,
    comissaoValor,
    lucroLiquidoUnitario,
    margemLiquidaPercent,
    markup,
  };
}

/**
 * Modo 2 — Raio-X de Preço Atual (PV_atual > 0):
 * D% = PV_atual * T%
 * LL_real = PV_atual - Cu - Cvu - D%
 * M_real% = (LL_real / PV_atual) * 100
 */
export function calculateCurrentPriceXRay(rawInputs = {}) {
  const inputs = normalizeInputs(rawInputs);
  const minResult = calculateMinimumPrice(inputs);

  if (!minResult.valid) {
    return {
      valid: false,
      error: ERROR_INVALID_DENOMINATOR,
      precoMinimo: null,
      precoPraticado: inputs.precoPraticado,
      deducoesValor: null,
      impostoValor: null,
      taxaCanalValor: null,
      comissaoValor: null,
      lucroLiquidoReal: null,
      margemLiquidaRealPercent: null,
      markup: null,
    };
  }

  if (inputs.precoPraticado <= 0) {
    return {
      valid: true,
      error: null,
      precoMinimo: minResult.precoMinimo,
      precoPraticado: 0,
      deducoesValor: 0,
      impostoValor: 0,
      taxaCanalValor: 0,
      comissaoValor: 0,
      lucroLiquidoReal: 0,
      margemLiquidaRealPercent: 0,
      markup: null,
    };
  }

  const deducoesValor = inputs.precoPraticado * inputs.taxaTotalDecimal;
  const impostoValor = inputs.precoPraticado * (inputs.aliquotaImposto / 100);
  const taxaCanalValor = inputs.precoPraticado * (inputs.taxaCanal / 100);
  const comissaoValor = inputs.precoPraticado * (inputs.comissaoVenda / 100);
  const lucroLiquidoReal =
    inputs.precoPraticado - inputs.custoTotalUnitario - deducoesValor;
  const margemLiquidaRealPercent =
    (lucroLiquidoReal / inputs.precoPraticado) * 100;
  const markup =
    inputs.custoProduto > 0 ? inputs.precoPraticado / inputs.custoProduto : null;

  return {
    valid: true,
    error: null,
    precoMinimo: minResult.precoMinimo,
    precoPraticado: inputs.precoPraticado,
    deducoesValor,
    impostoValor,
    taxaCanalValor,
    comissaoValor,
    lucroLiquidoReal,
    margemLiquidaRealPercent,
    markup,
  };
}

/**
 * Margem de Contribuição e Ponto de Equilíbrio Mensal (Break-even):
 * PE_un = ceil(CF_m / MC_u)
 * PE_R$ = (CF_m / MC_u) * PV_ativo
 */
export function calculateBreakEven({
  custoFixoMensal = 0,
  margemContribuicaoUnitaria = 0,
  precoAtivo = 0,
} = {}) {
  const cfMensal = sanitizeNonNegative(custoFixoMensal);
  const mcUnitaria =
    typeof margemContribuicaoUnitaria === 'number' &&
    Number.isFinite(margemContribuicaoUnitaria)
      ? margemContribuicaoUnitaria
      : 0;
  const pvAtivo = sanitizeNonNegative(precoAtivo);

  if (cfMensal <= 0) {
    return {
      status: 'no_fixed_cost',
      margemContribuicaoUnitaria: mcUnitaria,
      unidadesMinimas: null,
      faturamentoMinimo: null,
    };
  }

  if (mcUnitaria <= 0 || pvAtivo <= 0) {
    return {
      status: 'impossible',
      margemContribuicaoUnitaria: mcUnitaria,
      unidadesMinimas: null,
      faturamentoMinimo: null,
    };
  }

  const exactUnits = cfMensal / mcUnitaria;
  const unidadesMinimas = Math.ceil(exactUnits - 1e-12);
  const faturamentoMinimo = exactUnits * pvAtivo;

  return {
    status: 'ok',
    margemContribuicaoUnitaria: mcUnitaria,
    unidadesMinimas,
    faturamentoMinimo,
  };
}

/**
 * Simulador de Desconto (d%):
 * PV_desc = PV_ativo * (1 - d/100)
 * LL_desc = PV_desc - Cu - Cvu - (PV_desc * T%)
 * DeltaV% = ((LL_ativo / LL_desc) - 1) * 100 (se LL_ativo > 0 e LL_desc > 0)
 */
export function calculateDiscountSimulation({
  precoAtivo = 0,
  lucroAtivo = 0,
  custoProduto = 0,
  custoFixoVenda = 0,
  taxaTotalDecimal = 0,
  descontoSimulado = 0,
} = {}) {
  const pvAtivo = sanitizeNonNegative(precoAtivo);
  const llAtivo =
    typeof lucroAtivo === 'number' && Number.isFinite(lucroAtivo) ? lucroAtivo : 0;
  const cu = sanitizeNonNegative(custoProduto);
  const cvu = sanitizeNonNegative(custoFixoVenda);
  const tDecimal = sanitizeNonNegative(taxaTotalDecimal);
  const descontoPercent = Math.min(100, sanitizeNonNegative(descontoSimulado));

  if (pvAtivo <= 0) {
    return {
      ativo: false,
      descontoPercent,
      precoComDesconto: 0,
      deducoesComDesconto: 0,
      lucroComDesconto: 0,
      margemComDescontoPercent: 0,
      impactoLucroUnitario: 0,
      aumentoVolumeNecessarioPercent: null,
      compensavel: false,
    };
  }

  const precoComDesconto = pvAtivo * (1 - descontoPercent / 100);
  const deducoesComDesconto = precoComDesconto * tDecimal;
  const lucroComDesconto =
    precoComDesconto - cu - cvu - deducoesComDesconto;
  const margemComDescontoPercent =
    precoComDesconto > 0 ? (lucroComDesconto / precoComDesconto) * 100 : 0;
  const impactoLucroUnitario = lucroComDesconto - llAtivo;

  let aumentoVolumeNecessarioPercent = null;
  let compensavel = false;

  if (llAtivo > 0 && lucroComDesconto > 0) {
    aumentoVolumeNecessarioPercent = ((llAtivo / lucroComDesconto) - 1) * 100;
    compensavel = true;
  }

  return {
    ativo: true,
    descontoPercent,
    precoComDesconto,
    deducoesComDesconto,
    lucroComDesconto,
    margemComDescontoPercent,
    impactoLucroUnitario,
    aumentoVolumeNecessarioPercent,
    compensavel,
  };
}

/**
 * Calcula a composição percentual do preço para a barra empilhada (Custo, Taxas, Lucro).
 */
export function calculatePriceComposition({
  precoAtivo = 0,
  custoTotalUnitario = 0,
  deducoesValor = 0,
  lucroLiquido = 0,
} = {}) {
  if (!Number.isFinite(precoAtivo) || precoAtivo <= 0) {
    return {
      isEmpty: true,
      isPrejuizo: false,
      custoPercent: 0,
      taxasPercent: 0,
      lucroPercent: 0,
      barCustoPercent: 0,
      barTaxasPercent: 0,
      barLucroPercent: 0,
    };
  }

  const custoPercent = (custoTotalUnitario / precoAtivo) * 100;
  const taxasPercent = (deducoesValor / precoAtivo) * 100;
  const lucroPercent = (lucroLiquido / precoAtivo) * 100;
  const isPrejuizo = lucroLiquido < -1e-9;

  if (isPrejuizo) {
    // Quando há prejuízo, normaliza Custo + Taxas proporcionalmente para preencher 100% da barra
    const totalOutflow = custoTotalUnitario + deducoesValor;
    const barCustoPercent =
      totalOutflow > 0 ? (custoTotalUnitario / totalOutflow) * 100 : 50;
    const barTaxasPercent =
      totalOutflow > 0 ? (deducoesValor / totalOutflow) * 100 : 50;
    return {
      isEmpty: false,
      isPrejuizo: true,
      custoPercent,
      taxasPercent,
      lucroPercent,
      barCustoPercent,
      barTaxasPercent,
      barLucroPercent: 0,
    };
  }

  const barCustoPercent = Math.max(0, Math.min(100, custoPercent));
  const barTaxasPercent = Math.max(0, Math.min(100 - barCustoPercent, taxasPercent));
  const barLucroPercent = Math.max(0, 100 - barCustoPercent - barTaxasPercent);

  return {
    isEmpty: false,
    isPrejuizo: false,
    custoPercent,
    taxasPercent,
    lucroPercent,
    barCustoPercent,
    barTaxasPercent,
    barLucroPercent,
  };
}

/**
 * Avalia o estado completo da calculadora para um conjunto de entradas e modo ativo.
 * @param {Record<string, number|string|null|undefined>} rawInputs
 * @param {'formar'|'raiox'} mode
 */
export function evaluatePricingSession(rawInputs = {}, mode = 'formar') {
  const activeMode = mode === 'raiox' ? 'raiox' : 'formar';
  const inputs = normalizeInputs(rawInputs);

  const isNeutral =
    activeMode === 'formar'
      ? inputs.custoTotalUnitario <= 0
      : inputs.precoPraticado <= 0 && inputs.custoTotalUnitario <= 0;

  // Mesmo no estado neutro, valida se o usuário inseriu taxas/margens >= 100%
  if (activeMode === 'formar') {
    const suggested = calculateSuggestedPrice(inputs);

    if (!suggested.valid) {
      return {
        mode: activeMode,
        valid: false,
        isNeutral: false,
        error: suggested.error,
        inputs,
        precoMinimo: suggested.precoMinimo,
        precoAtivo: null,
        deducoesValor: null,
        impostoValor: null,
        taxaCanalValor: null,
        comissaoValor: null,
        lucroLiquidoUnitario: null,
        margemLiquidaPercent: null,
        markup: null,
        health: 'danger',
        breakEven: calculateBreakEven({
          custoFixoMensal: inputs.custoFixoMensal,
          margemContribuicaoUnitaria: 0,
          precoAtivo: 0,
        }),
        discount: calculateDiscountSimulation({ precoAtivo: 0 }),
        discountTable: [],
        composition: calculatePriceComposition({ precoAtivo: 0 }),
      };
    }

    const precoAtivo = suggested.precoIdeal;
    const lucroAtivo = suggested.lucroLiquidoUnitario;
    const margemAtiva = suggested.margemLiquidaPercent;
    const isActiveCalculation = !isNeutral && precoAtivo > 0;

    const breakEven = calculateBreakEven({
      custoFixoMensal: inputs.custoFixoMensal,
      margemContribuicaoUnitaria: lucroAtivo,
      precoAtivo,
    });

    const discount = calculateDiscountSimulation({
      precoAtivo,
      lucroAtivo,
      custoProduto: inputs.custoProduto,
      custoFixoVenda: inputs.custoFixoVenda,
      taxaTotalDecimal: inputs.taxaTotalDecimal,
      descontoSimulado: inputs.descontoSimulado,
    });

    const discountLevels = buildDiscountLevels(inputs.descontoSimulado);
    const discountTable = isActiveCalculation
      ? discountLevels.map((d) =>
          calculateDiscountSimulation({
            precoAtivo,
            lucroAtivo,
            custoProduto: inputs.custoProduto,
            custoFixoVenda: inputs.custoFixoVenda,
            taxaTotalDecimal: inputs.taxaTotalDecimal,
            descontoSimulado: d,
          })
        )
      : [];

    const composition = calculatePriceComposition({
      precoAtivo,
      custoTotalUnitario: inputs.custoTotalUnitario,
      deducoesValor: suggested.deducoesValor,
      lucroLiquido: lucroAtivo,
    });

    return {
      mode: activeMode,
      valid: true,
      isNeutral,
      error: null,
      inputs,
      precoMinimo: suggested.precoMinimo,
      precoAtivo,
      deducoesValor: suggested.deducoesValor,
      impostoValor: suggested.impostoValor,
      taxaCanalValor: suggested.taxaCanalValor,
      comissaoValor: suggested.comissaoValor,
      lucroLiquidoUnitario: lucroAtivo,
      margemLiquidaPercent: margemAtiva,
      markup: suggested.markup,
      health: classifyMarginHealth(margemAtiva, isActiveCalculation),
      breakEven,
      discount,
      discountTable,
      composition,
    };
  }

  // Modo Raio-X
  const xray = calculateCurrentPriceXRay(inputs);

  if (!xray.valid) {
    return {
      mode: activeMode,
      valid: false,
      isNeutral: false,
      error: xray.error,
      inputs,
      precoMinimo: null,
      precoAtivo: inputs.precoPraticado,
      deducoesValor: null,
      impostoValor: null,
      taxaCanalValor: null,
      comissaoValor: null,
      lucroLiquidoUnitario: null,
      margemLiquidaPercent: null,
      markup: null,
      health: 'danger',
      breakEven: calculateBreakEven({
        custoFixoMensal: inputs.custoFixoMensal,
        margemContribuicaoUnitaria: 0,
        precoAtivo: 0,
      }),
      discount: calculateDiscountSimulation({ precoAtivo: 0 }),
      discountTable: [],
      composition: calculatePriceComposition({ precoAtivo: 0 }),
    };
  }

  const precoAtivo = xray.precoPraticado;
  const lucroAtivo = xray.lucroLiquidoReal;
  const margemAtiva = xray.margemLiquidaRealPercent;
  const isActiveCalculation = precoAtivo > 0;

  const breakEven = calculateBreakEven({
    custoFixoMensal: inputs.custoFixoMensal,
    margemContribuicaoUnitaria: lucroAtivo,
    precoAtivo,
  });

  const discount = calculateDiscountSimulation({
    precoAtivo,
    lucroAtivo,
    custoProduto: inputs.custoProduto,
    custoFixoVenda: inputs.custoFixoVenda,
    taxaTotalDecimal: inputs.taxaTotalDecimal,
    descontoSimulado: inputs.descontoSimulado,
  });

  const discountLevels = buildDiscountLevels(inputs.descontoSimulado);
  const discountTable = isActiveCalculation
    ? discountLevels.map((d) =>
        calculateDiscountSimulation({
          precoAtivo,
          lucroAtivo,
          custoProduto: inputs.custoProduto,
          custoFixoVenda: inputs.custoFixoVenda,
          taxaTotalDecimal: inputs.taxaTotalDecimal,
          descontoSimulado: d,
        })
      )
    : [];

  const composition = calculatePriceComposition({
    precoAtivo,
    custoTotalUnitario: inputs.custoTotalUnitario,
    deducoesValor: xray.deducoesValor,
    lucroLiquido: lucroAtivo,
  });

  return {
    mode: activeMode,
    valid: true,
    isNeutral: !isActiveCalculation,
    error: null,
    inputs,
    precoMinimo: xray.precoMinimo,
    precoAtivo,
    deducoesValor: xray.deducoesValor,
    impostoValor: xray.impostoValor,
    taxaCanalValor: xray.taxaCanalValor,
    comissaoValor: xray.comissaoValor,
    lucroLiquidoUnitario: lucroAtivo,
    margemLiquidaPercent: margemAtiva,
    markup: xray.markup,
    health: classifyMarginHealth(margemAtiva, isActiveCalculation),
    breakEven,
    discount,
    discountTable,
    composition,
  };
}

/**
 * Monta os níveis padrão da tabela comparativa de descontos (5%, 10%, 15%, 20%),
 * incluindo o desconto personalizado informado pelo usuário quando diferente.
 * @param {number} customDiscount
 * @returns {number[]}
 */
function buildDiscountLevels(customDiscount) {
  const base = [5, 10, 15, 20];
  if (
    customDiscount > 0 &&
    !base.some((level) => Math.abs(level - customDiscount) < 1e-6)
  ) {
    return [...base, customDiscount].sort((a, b) => a - b);
  }
  return base;
}
