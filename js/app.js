/**
 * Controlador de Interface — Calculadora de Precificação e Margem Real
 * Sessão 100% volátil em memória: zero persistência (sem storage, cookies ou APIs).
 */

import {
  parseNumericInput,
  formatCurrencyBRL,
  formatPercentBR,
  formatMarkup,
  formatIntegerBR,
  classifyMarginHealth,
  calculateSuggestedPrice,
  calculateCurrentPriceXRay,
  evaluatePricingSession,
} from './math-engine.js';

import {
  FIELD_CHIPS,
  DEMO_SCENARIOS,
  CHANNEL_COMPARISONS,
} from './presets.js';

const INPUT_IDS = Object.freeze([
  'custoProduto',
  'custoFixoVenda',
  'aliquotaImposto',
  'taxaCanal',
  'comissaoVenda',
  'margemDesejada',
  'precoPraticado',
  'custoFixoMensal',
  'descontoSimulado',
]);

const HEALTH_LABELS = Object.freeze({
  neutral: 'Aguardando dados',
  healthy: 'Margem Saudável',
  warning: 'Margem de Atenção',
  danger: 'Prejuízo / Empate',
});

// Estado puramente volátil em memória
const sessionState = {
  mode: 'formar',
  activeScenarioId: null,
};

// Referências DOM
const elements = {
  inputs: {},
  btnLimparSessao: document.getElementById('btnLimparSessao'),
  scenariosContainer: document.getElementById('scenariosContainer'),
  tabFormar: document.getElementById('tabFormar'),
  tabRaioX: document.getElementById('tabRaioX'),
  modeCardTitle: document.getElementById('modeCardTitle'),
  modeCardDesc: document.getElementById('modeCardDesc'),
  groupMargemDesejada: document.getElementById('groupMargemDesejada'),
  groupPrecoPraticado: document.getElementById('groupPrecoPraticado'),

  alertDenominator: document.getElementById('alertDenominator'),
  alertDenominatorMessage: document.getElementById('alertDenominatorMessage'),

  heroCard: document.getElementById('heroCard'),
  heroEyebrow: document.getElementById('heroEyebrow'),
  heroMainValue: document.getElementById('heroMainValue'),
  heroContext: document.getElementById('heroContext'),
  healthBadge: document.getElementById('healthBadge'),
  healthBadgeText: document.getElementById('healthBadgeText'),

  kpiPrecoMinimo: document.getElementById('kpiPrecoMinimo'),
  kpiLucroUnitario: document.getElementById('kpiLucroUnitario'),
  kpiMargemReal: document.getElementById('kpiMargemReal'),
  kpiMarkup: document.getElementById('kpiMarkup'),

  compositionNote: document.getElementById('compositionNote'),
  barCost: document.getElementById('barCost'),
  barTaxes: document.getElementById('barTaxes'),
  barProfit: document.getElementById('barProfit'),
  legendCostValue: document.getElementById('legendCostValue'),
  legendCostPct: document.getElementById('legendCostPct'),
  legendTaxesValue: document.getElementById('legendTaxesValue'),
  legendTaxesPct: document.getElementById('legendTaxesPct'),
  legendProfitDot: document.getElementById('legendProfitDot'),
  legendProfitLabel: document.getElementById('legendProfitLabel'),
  legendProfitValue: document.getElementById('legendProfitValue'),
  legendProfitPct: document.getElementById('legendProfitPct'),
  detailImposto: document.getElementById('detailImposto'),
  detailTaxaCanal: document.getElementById('detailTaxaCanal'),
  detailComissao: document.getElementById('detailComissao'),

  beUnidades: document.getElementById('beUnidades'),
  beFaturamento: document.getElementById('beFaturamento'),
  beCallout: document.getElementById('beCallout'),

  discountHighlight: document.getElementById('discountHighlight'),
  discNovoPreco: document.getElementById('discNovoPreco'),
  discPercentLabel: document.getElementById('discPercentLabel'),
  discNovoLucro: document.getElementById('discNovoLucro'),
  discNovaMargem: document.getElementById('discNovaMargem'),
  discVolumeExtra: document.getElementById('discVolumeExtra'),
  discountCallout: document.getElementById('discountCallout'),
  discountTableBody: document.getElementById('discountTableBody'),

  channelSubtitle: document.getElementById('channelSubtitle'),
  channelColMetric: document.getElementById('channelColMetric'),
  channelTableBody: document.getElementById('channelTableBody'),
};

function init() {
  for (const id of INPUT_IDS) {
    const input = document.getElementById(id);
    if (input) {
      elements.inputs[id] = input;
    }
  }

  renderScenarioButtons();
  renderFieldChips();
  bindEvents();

  // Garante sessão 100% limpa ao carregar a página
  resetSession();
}

function renderScenarioButtons() {
  const container = elements.scenariosContainer;
  if (!container) return;
  container.replaceChildren();

  for (const scenario of DEMO_SCENARIOS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'scenario-btn';
    btn.dataset.scenarioId = scenario.id;
    btn.setAttribute('aria-pressed', 'false');

    const top = document.createElement('span');
    top.className = 'scenario-btn__top';

    const title = document.createElement('span');
    title.className = 'scenario-btn__title';
    title.textContent = scenario.title;

    const badge = document.createElement('span');
    badge.className = 'scenario-btn__badge';
    badge.textContent = scenario.badge;

    top.append(title, badge);

    const subtitle = document.createElement('span');
    subtitle.className = 'scenario-btn__subtitle';
    subtitle.textContent = scenario.subtitle;

    btn.append(top, subtitle);
    btn.addEventListener('click', () => applyScenario(scenario));
    container.appendChild(btn);
  }
}

function renderFieldChips() {
  const containers = document.querySelectorAll('[data-chips-for]');

  containers.forEach((container) => {
    const fieldId = container.getAttribute('data-chips-for');
    const chips = FIELD_CHIPS[fieldId];
    if (!chips) return;

    container.replaceChildren();

    for (const chipData of chips) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.textContent = chipData.label;
      btn.dataset.fieldId = fieldId;
      btn.dataset.chipValue = chipData.value;

      btn.addEventListener('click', () => {
        const input = elements.inputs[fieldId];
        if (!input) return;
        input.value = chipData.value;
        sessionState.activeScenarioId = null;
        syncScenarioButtonsUI();
        syncChipActiveStates();
        recalculateAndRender();
      });

      container.appendChild(btn);
    }
  });
}

function bindEvents() {
  elements.btnLimparSessao?.addEventListener('click', resetSession);

  elements.tabFormar?.addEventListener('click', () => setMode('formar'));
  elements.tabRaioX?.addEventListener('click', () => setMode('raiox'));

  for (const id of INPUT_IDS) {
    const input = elements.inputs[id];
    if (!input) continue;

    // Bloqueia sinais negativos e notação científica na digitação
    input.addEventListener('keydown', (event) => {
      if (event.key === '-' || event.key === '+' || event.key === 'e' || event.key === 'E') {
        event.preventDefault();
      }
    });

    input.addEventListener('input', () => {
      // Sanitiza caracteres proibidos caso colados (ex: sinal negativo)
      const cleaned = input.value.replace(/[^0-9.,]/g, '');
      if (cleaned !== input.value) {
        input.value = cleaned;
      }

      sessionState.activeScenarioId = null;
      syncScenarioButtonsUI();
      syncChipActiveStates();
      recalculateAndRender();
    });
  }
}

function setMode(mode) {
  const nextMode = mode === 'raiox' ? 'raiox' : 'formar';
  sessionState.mode = nextMode;

  const isFormar = nextMode === 'formar';
  elements.tabFormar?.setAttribute('aria-selected', String(isFormar));
  elements.tabRaioX?.setAttribute('aria-selected', String(!isFormar));

  if (elements.groupMargemDesejada) {
    elements.groupMargemDesejada.hidden = !isFormar;
  }
  if (elements.groupPrecoPraticado) {
    elements.groupPrecoPraticado.hidden = isFormar;
  }

  if (elements.modeCardTitle && elements.modeCardDesc) {
    if (isFormar) {
      elements.modeCardTitle.textContent = '3. Margem Líquida Alvo';
      elements.modeCardDesc.textContent =
        'Defina o lucro líquido percentual desejado sobre o preço final.';
    } else {
      elements.modeCardTitle.textContent = '3. Preço Praticado Atual';
      elements.modeCardDesc.textContent =
        'Informe por quanto você vende hoje para descobrir sua margem líquida real.';
    }
  }

  recalculateAndRender();
}

function applyScenario(scenario) {
  sessionState.activeScenarioId = scenario.id;
  setMode(scenario.mode || 'formar');

  for (const id of INPUT_IDS) {
    const input = elements.inputs[id];
    if (input) {
      input.value = scenario.values[id] ?? '';
    }
  }

  syncScenarioButtonsUI();
  syncChipActiveStates();
  recalculateAndRender();
}

function resetSession() {
  sessionState.activeScenarioId = null;

  for (const id of INPUT_IDS) {
    const input = elements.inputs[id];
    if (input) {
      input.value = '';
    }
  }

  setMode('formar');
  syncScenarioButtonsUI();
  syncChipActiveStates();
  recalculateAndRender();
}

function syncScenarioButtonsUI() {
  const buttons = elements.scenariosContainer?.querySelectorAll('.scenario-btn') ?? [];
  buttons.forEach((btn) => {
    const isActive = btn.dataset.scenarioId === sessionState.activeScenarioId;
    btn.setAttribute('aria-pressed', String(isActive));
  });
}

function syncChipActiveStates() {
  const chips = document.querySelectorAll('.chip[data-field-id]');
  chips.forEach((chip) => {
    const fieldId = chip.dataset.fieldId;
    const input = elements.inputs[fieldId];
    if (!input) return;

    const rawValue = input.value.trim();
    if (!rawValue) {
      chip.classList.remove('is-active');
      return;
    }

    const inputNum = parseNumericInput(rawValue);
    const chipNum = parseNumericInput(chip.dataset.chipValue);
    const matches = Math.abs(inputNum - chipNum) < 1e-6;
    chip.classList.toggle('is-active', matches);
  });
}

function readRawInputs() {
  const raw = {};
  for (const id of INPUT_IDS) {
    raw[id] = elements.inputs[id]?.value ?? '';
  }
  return raw;
}

function recalculateAndRender() {
  const rawInputs = readRawInputs();
  const result = evaluatePricingSession(rawInputs, sessionState.mode);

  renderErrorState(result);
  renderHeroAndKpis(result);
  renderComposition(result);
  renderBreakEven(result);
  renderDiscountSimulator(result);
  renderChannelComparison(result);
}

function renderErrorState(result) {
  if (!elements.alertDenominator || !elements.alertDenominatorMessage) return;

  if (!result.valid && result.error) {
    elements.alertDenominator.hidden = false;
    elements.alertDenominatorMessage.textContent = result.error;
  } else {
    elements.alertDenominator.hidden = true;
    elements.alertDenominatorMessage.textContent = '';
  }
}

function applyKpiValueTone(element, health) {
  if (!element) return;
  element.classList.remove(
    'kpi-value--positive',
    'kpi-value--warning',
    'kpi-value--danger'
  );
  if (health === 'healthy') element.classList.add('kpi-value--positive');
  else if (health === 'warning') element.classList.add('kpi-value--warning');
  else if (health === 'danger') element.classList.add('kpi-value--danger');
}

function renderHeroAndKpis(result) {
  const isFormar = result.mode === 'formar';

  elements.heroCard?.setAttribute('data-health', result.health);
  elements.healthBadge?.setAttribute('data-health', result.health);

  if (!result.valid) {
    elements.heroEyebrow.textContent = isFormar
      ? 'Preço de Venda Sugerido'
      : 'Raio-X do Preço Praticado';
    elements.heroMainValue.textContent = '—';
    elements.heroContext.textContent =
      'Reduza a soma das taxas ou da margem alvo para menos de 100%.';
    elements.healthBadgeText.textContent = 'Cálculo Inviável';

    elements.kpiPrecoMinimo.textContent =
      result.precoMinimo !== null ? formatCurrencyBRL(result.precoMinimo) : '—';
    elements.kpiLucroUnitario.textContent = '—';
    elements.kpiMargemReal.textContent = '—';
    elements.kpiMarkup.textContent = '—';
    applyKpiValueTone(elements.kpiLucroUnitario, 'neutral');
    applyKpiValueTone(elements.kpiMargemReal, 'neutral');
    return;
  }

  elements.healthBadgeText.textContent = HEALTH_LABELS[result.health] ?? HEALTH_LABELS.neutral;

  if (result.isNeutral) {
    elements.heroEyebrow.textContent = isFormar
      ? 'Preço de Venda Sugerido'
      : 'Lucro Líquido Real por Venda';
    elements.heroMainValue.textContent = formatCurrencyBRL(0);
    elements.heroContext.textContent = isFormar
      ? 'Informe os custos ou escolha um cenário para iniciar a análise.'
      : 'Informe o preço praticado e seus custos para auditar a margem real.';
  } else if (isFormar) {
    elements.heroEyebrow.textContent = 'Preço de Venda Sugerido';
    elements.heroMainValue.textContent = formatCurrencyBRL(result.precoAtivo);
    elements.heroContext.textContent = `Cálculo "por dentro" com ${formatPercentBR(
      result.inputs.taxaTotalPercent
    )} em deduções e ${formatPercentBR(result.margemLiquidaPercent)} de margem líquida.`;
  } else {
    elements.heroEyebrow.textContent = 'Lucro Líquido Real por Venda';
    elements.heroMainValue.textContent = formatCurrencyBRL(result.lucroLiquidoUnitario);
    elements.heroContext.textContent = `Sobre o preço praticado de ${formatCurrencyBRL(
      result.precoAtivo
    )} (${formatPercentBR(result.margemLiquidaPercent)} de margem líquida real).`;
  }

  elements.kpiPrecoMinimo.textContent = formatCurrencyBRL(result.precoMinimo);
  elements.kpiLucroUnitario.textContent = formatCurrencyBRL(result.lucroLiquidoUnitario);
  elements.kpiMargemReal.textContent = formatPercentBR(result.margemLiquidaPercent);
  elements.kpiMarkup.textContent = formatMarkup(result.markup);

  const tone = result.isNeutral ? 'neutral' : result.health;
  applyKpiValueTone(elements.kpiLucroUnitario, tone);
  applyKpiValueTone(elements.kpiMargemReal, tone);
}

function renderComposition(result) {
  const { composition, inputs } = result;

  if (!result.valid || composition.isEmpty) {
    elements.barCost?.setAttribute('x', '0');
    elements.barCost?.setAttribute('width', '0');
    elements.barTaxes?.setAttribute('x', '0');
    elements.barTaxes?.setAttribute('width', '0');
    elements.barProfit?.setAttribute('x', '0');
    elements.barProfit?.setAttribute('width', '0');

    elements.compositionNote.textContent = 'Custo · Taxas · Lucro';
    elements.legendCostValue.textContent = formatCurrencyBRL(0);
    elements.legendCostPct.textContent = formatPercentBR(0);
    elements.legendTaxesValue.textContent = formatCurrencyBRL(0);
    elements.legendTaxesPct.textContent = formatPercentBR(0);
    elements.legendProfitLabel.textContent = 'Lucro Líquido';
    elements.legendProfitDot.className = 'legend-dot legend-dot--profit';
    elements.legendProfitValue.textContent = formatCurrencyBRL(0);
    elements.legendProfitPct.textContent = formatPercentBR(0);

    elements.detailImposto.textContent = `${formatCurrencyBRL(0)} (${formatPercentBR(
      inputs.aliquotaImposto
    )})`;
    elements.detailTaxaCanal.textContent = `${formatCurrencyBRL(0)} (${formatPercentBR(
      inputs.taxaCanal
    )})`;
    elements.detailComissao.textContent = `${formatCurrencyBRL(0)} (${formatPercentBR(
      inputs.comissaoVenda
    )})`;
    return;
  }

  const wCost = Number(composition.barCustoPercent.toFixed(2));
  const wTaxes = Number(composition.barTaxasPercent.toFixed(2));
  const wProfit = Number(composition.barLucroPercent.toFixed(2));

  elements.barCost?.setAttribute('x', '0');
  elements.barCost?.setAttribute('width', String(wCost));

  elements.barTaxes?.setAttribute('x', String(wCost));
  elements.barTaxes?.setAttribute('width', String(wTaxes));

  elements.barProfit?.setAttribute('x', String(Number((wCost + wTaxes).toFixed(2))));
  elements.barProfit?.setAttribute('width', String(wProfit));

  elements.compositionNote.textContent = composition.isPrejuizo
    ? 'Atenção: custos + taxas superam o preço praticado'
    : 'Distribuição de cada R$ 1,00 faturado';

  elements.legendCostValue.textContent = formatCurrencyBRL(inputs.custoTotalUnitario);
  elements.legendCostPct.textContent = formatPercentBR(composition.custoPercent);

  elements.legendTaxesValue.textContent = formatCurrencyBRL(result.deducoesValor);
  elements.legendTaxesPct.textContent = formatPercentBR(composition.taxasPercent);

  elements.legendProfitLabel.textContent = composition.isPrejuizo
    ? 'Prejuízo Líquido'
    : 'Lucro Líquido';
  elements.legendProfitDot.className = composition.isPrejuizo
    ? 'legend-dot legend-dot--loss'
    : 'legend-dot legend-dot--profit';
  elements.legendProfitValue.textContent = formatCurrencyBRL(result.lucroLiquidoUnitario);
  elements.legendProfitPct.textContent = formatPercentBR(composition.lucroPercent);

  elements.detailImposto.textContent = `${formatCurrencyBRL(
    result.impostoValor
  )} (${formatPercentBR(inputs.aliquotaImposto)})`;
  elements.detailTaxaCanal.textContent = `${formatCurrencyBRL(
    result.taxaCanalValor
  )} (${formatPercentBR(inputs.taxaCanal)})`;
  elements.detailComissao.textContent = `${formatCurrencyBRL(
    result.comissaoValor
  )} (${formatPercentBR(inputs.comissaoVenda)})`;
}

function renderBreakEven(result) {
  const { breakEven } = result;
  elements.beCallout.className = 'info-callout';

  if (!result.valid) {
    elements.beUnidades.textContent = '—';
    elements.beFaturamento.textContent = '—';
    elements.beCallout.textContent =
      'Corrija as taxas e margem para liberar o cálculo de ponto de equilíbrio.';
    return;
  }

  if (breakEven.status === 'no_fixed_cost') {
    elements.beUnidades.textContent = '—';
    elements.beFaturamento.textContent = '—';
    elements.beCallout.textContent =
      'Preencha os Custos Fixos Mensais para calcular quantas unidades cobrem sua estrutura.';
    return;
  }

  if (breakEven.status === 'impossible') {
    elements.beUnidades.textContent = 'Inviável';
    elements.beFaturamento.textContent = '—';
    elements.beCallout.classList.add('info-callout--danger');
    elements.beCallout.textContent =
      'Sem margem de contribuição unitária positiva (> R$ 0,00), não é possível atingir o ponto de equilíbrio.';
    return;
  }

  elements.beUnidades.textContent = `${formatIntegerBR(breakEven.unidadesMinimas)} un.`;
  elements.beFaturamento.textContent = formatCurrencyBRL(breakEven.faturamentoMinimo);
  elements.beCallout.classList.add('info-callout--healthy');
  elements.beCallout.textContent = `Com margem de contribuição de ${formatCurrencyBRL(
    breakEven.margemContribuicaoUnitaria
  )} por venda, você empata o mês a partir de ${formatIntegerBR(
    breakEven.unidadesMinimas
  )} unidades vendidas.`;
}

function renderDiscountSimulator(result) {
  const tbody = elements.discountTableBody;
  if (!tbody) return;
  tbody.replaceChildren();
  elements.discountCallout.className = 'info-callout';

  if (!result.valid || result.isNeutral || result.precoAtivo <= 0) {
    elements.discountHighlight.hidden = true;
    elements.discountCallout.textContent =
      'Defina um preço ativo e simule descontos promocionais para visualizar o impacto.';
    tbody.appendChild(
      createEmptyTableRow(5, 'Aguardando valores para simular faixas de desconto.')
    );
    return;
  }

  const sim = result.discount;
  const hasCustomDiscount = result.inputs.descontoSimulado > 0;

  if (hasCustomDiscount) {
    elements.discountHighlight.hidden = false;
    elements.discNovoPreco.textContent = formatCurrencyBRL(sim.precoComDesconto);
    elements.discPercentLabel.textContent = `${formatPercentBR(sim.descontoPercent)} off`;
    elements.discNovoLucro.textContent = formatCurrencyBRL(sim.lucroComDesconto);
    elements.discNovaMargem.textContent = `${formatPercentBR(
      sim.margemComDescontoPercent
    )} margem`;

    const discHealth = classifyMarginHealth(sim.margemComDescontoPercent, true);
    applyKpiValueTone(elements.discNovoLucro, discHealth);

    if (sim.compensavel && sim.aumentoVolumeNecessarioPercent !== null) {
      elements.discVolumeExtra.textContent = `+${formatPercentBR(
        sim.aumentoVolumeNecessarioPercent
      )}`;
      elements.discountCallout.classList.add('info-callout--warning');
      elements.discountCallout.textContent = `Dar ${formatPercentBR(
        sim.descontoPercent
      )} de desconto reduz seu lucro em ${formatCurrencyBRL(
        Math.abs(sim.impactoLucroUnitario)
      )} por unidade — exige vender ${formatPercentBR(
        sim.aumentoVolumeNecessarioPercent
      )} mais unidades para manter o mesmo lucro total.`;
    } else {
      elements.discVolumeExtra.textContent = 'Inviável';
      elements.discountCallout.classList.add('info-callout--danger');
      elements.discountCallout.textContent = `Com ${formatPercentBR(
        sim.descontoPercent
      )} de desconto, a operação passa a dar prejuízo ou margem zero (${formatCurrencyBRL(
        sim.lucroComDesconto
      )} por unidade) — impossível compensar apenas aumentando volume.`;
    }
  } else {
    elements.discountHighlight.hidden = true;
    elements.discountCallout.textContent =
      'Confira abaixo a simulação automática de descontos de 5% a 20% ou digite um desconto específico.';
  }

  for (const row of result.discountTable) {
    const tr = document.createElement('tr');
    if (
      hasCustomDiscount &&
      Math.abs(row.descontoPercent - result.inputs.descontoSimulado) < 1e-6
    ) {
      tr.classList.add('is-highlighted');
    }

    const rowHealth = classifyMarginHealth(row.margemComDescontoPercent, true);

    const tdDisc = document.createElement('td');
    tdDisc.textContent = formatPercentBR(row.descontoPercent);

    const tdPrice = document.createElement('td');
    tdPrice.className = 'col-num';
    tdPrice.textContent = formatCurrencyBRL(row.precoComDesconto);

    const tdProfit = document.createElement('td');
    tdProfit.className = 'col-num';
    tdProfit.textContent = formatCurrencyBRL(row.lucroComDesconto);

    const tdMargin = document.createElement('td');
    tdMargin.className = 'col-num';
    const pill = document.createElement('span');
    pill.className = `pill-inline pill-inline--${rowHealth === 'neutral' ? 'warning' : rowHealth}`;
    pill.textContent = formatPercentBR(row.margemComDescontoPercent);
    tdMargin.appendChild(pill);

    const tdVol = document.createElement('td');
    tdVol.className = 'col-num';
    if (row.compensavel && row.aumentoVolumeNecessarioPercent !== null) {
      tdVol.textContent = `+${formatPercentBR(row.aumentoVolumeNecessarioPercent)}`;
    } else if (result.lucroLiquidoUnitario <= 0) {
      tdVol.textContent = '—';
    } else {
      tdVol.textContent = 'Prejuízo';
    }

    tr.append(tdDisc, tdPrice, tdProfit, tdMargin, tdVol);
    tbody.appendChild(tr);
  }
}

function renderChannelComparison(result) {
  const tbody = elements.channelTableBody;
  if (!tbody) return;
  tbody.replaceChildren();

  const isFormar = result.mode === 'formar';
  elements.channelColMetric.textContent = isFormar
    ? 'Preço Sugerido'
    : 'Preço Praticado';

  if (result.isNeutral) {
    tbody.appendChild(
      createEmptyTableRow(
        5,
        'Informe os custos do produto para comparar os canais de venda.'
      )
    );
    return;
  }

  for (const channel of CHANNEL_COMPARISONS) {
    const scenarioInputs = {
      ...result.inputs,
      taxaCanal: channel.taxaCanal,
      custoFixoVenda: channel.tarifaFixaExtra,
    };

    const tr = document.createElement('tr');

    const tdName = document.createElement('td');
    tdName.textContent = channel.name;

    const tdFee = document.createElement('td');
    tdFee.className = 'col-num';
    tdFee.textContent =
      channel.tarifaFixaExtra > 0
        ? `${formatPercentBR(channel.taxaCanal)} + ${formatCurrencyBRL(
            channel.tarifaFixaExtra
          )}`
        : formatPercentBR(channel.taxaCanal);

    const tdMetric = document.createElement('td');
    tdMetric.className = 'col-num';

    const tdProfit = document.createElement('td');
    tdProfit.className = 'col-num';

    const tdMargin = document.createElement('td');
    tdMargin.className = 'col-num';

    if (isFormar) {
      const calc = calculateSuggestedPrice(scenarioInputs);
      if (!calc.valid) {
        tdMetric.textContent = 'Inviável';
        tdProfit.textContent = '—';
        tdMargin.textContent = '—';
      } else {
        const health = classifyMarginHealth(calc.margemLiquidaPercent, true);
        tdMetric.textContent = formatCurrencyBRL(calc.precoIdeal);
        tdProfit.textContent = formatCurrencyBRL(calc.lucroLiquidoUnitario);
        const pill = document.createElement('span');
        pill.className = `pill-inline pill-inline--${health}`;
        pill.textContent = formatPercentBR(calc.margemLiquidaPercent);
        tdMargin.appendChild(pill);
      }
    } else {
      const calc = calculateCurrentPriceXRay(scenarioInputs);
      if (!calc.valid) {
        tdMetric.textContent = 'Inviável';
        tdProfit.textContent = '—';
        tdMargin.textContent = '—';
      } else {
        const health = classifyMarginHealth(calc.margemLiquidaRealPercent, true);
        tdMetric.textContent = formatCurrencyBRL(calc.precoPraticado);
        tdProfit.textContent = formatCurrencyBRL(calc.lucroLiquidoReal);
        const pill = document.createElement('span');
        pill.className = `pill-inline pill-inline--${health}`;
        pill.textContent = formatPercentBR(calc.margemLiquidaRealPercent);
        tdMargin.appendChild(pill);
      }
    }

    tr.append(tdName, tdFee, tdMetric, tdProfit, tdMargin);
    tbody.appendChild(tr);
  }
}

function createEmptyTableRow(colspan, message) {
  const tr = document.createElement('tr');
  const td = document.createElement('td');
  td.colSpan = colspan;
  td.style.textAlign = 'center';
  td.style.color = 'var(--text-muted)';
  td.textContent = message;
  tr.appendChild(td);
  return tr;
}

init();
