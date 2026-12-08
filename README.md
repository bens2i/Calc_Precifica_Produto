# Calculadora de Precificação e Margem Real

Aplicação web estática, responsiva e 100% client-side para **formação de preço "por dentro"**, **raio-x de margem líquida real**, **ponto de equilíbrio mensal (break-even)** e **simulação de descontos promocionais**.

Projetada com estética executiva **Slate & Emerald Fintech**, zero frameworks externos, zero build steps e **privacidade total em sessão volátil** (nenhum dado é salvo em `localStorage`, `sessionStorage`, cookies ou enviado a servidores).

---

## Principais Funcionalidades

- **Modo 1 — Formar Preço Ideal ("Por Dentro"):** calcula o **Preço Mínimo (Zero a Zero)** e o **Preço de Venda Sugerido** considerando custos diretos, tarifas fixas por venda, impostos, taxas de cartão/marketplace, comissões e margem líquida alvo.
- **Modo 2 — Raio-X do Preço Atual:** audita um preço já praticado, revelando deduções percentuais em R$, lucro líquido unitário real, margem líquida real (%) e markup multiplicador.
- **Semáforo de Saúde da Margem:** classificação visual imediata em **Verde** ($\ge 15\%$), **Âmbar** ($0,01\%$ a $14,99\%$) e **Vermelho** ($\le 0\%$).
- **Barra Visual Empilhada (SVG fluido):** mostra a distribuição percentual de cada R$ 1,00 faturado entre **Custo Direto**, **Taxas & Impostos** e **Lucro Líquido**.
- **Ponto de Equilíbrio Mensal (Break-even):** estima unidades mínimas ($\lceil CF_m / MC_u \rceil$) e faturamento mínimo mensal para empatar os custos fixos.
- **Simulador de Desconto Promocional:** quantifica a queda no lucro unitário e o aumento percentual de volume de vendas necessário para manter o mesmo lucro total.
- **Comparativo Rápido por Canal:** compara automaticamente Pix, Cartão de Crédito, Shopee e Mercado Livre em tabela responsiva.
- **Sessão 100% Volátil:** todos os campos iniciam vazios com `placeholder` orientativo, chips clicáveis de sugestão rápida, 3 cenários de demonstração voláteis e botão **Limpar Sessão** sempre visível no cabeçalho.

---

## Fórmulas Financeiras ("Por Dentro")

Sendo $C_u$ o custo do produto/serviço, $C_{vu}$ a taxa fixa/embalagem/frete por venda, $T_{\%}$ a soma decimal de impostos + taxa de canal + comissão, e $M_{\%}$ a margem líquida desejada em decimal:

- **Preço Mínimo (Zero a Zero):**
  $$PV_{\min} = \frac{C_u + C_{vu}}{1 - T_{\%}}$$
- **Preço Ideal Sugerido:**
  $$PV_{\text{ideal}} = \frac{C_u + C_{vu}}{1 - (T_{\%} + M_{\%})}$$
- **Lucro Líquido Unitário:**
  $$LL_u = PV - C_u - C_{vu} - (PV \times T_{\%})$$
- **Ponto de Equilíbrio Mensal:**
  $$PE_{\text{un}} = \left\lceil \frac{CF_m}{MC_u} \right\rceil \quad \text{e} \quad PE_{\text{R\$}} = \left(\frac{CF_m}{MC_u}\right) \times PV_{\text{ativo}}$$
- **Volume Extra para Compensar Desconto ($d\%$):**
  $$\Delta V_{\%} = \left(\frac{LL_{\text{ativo}}}{LL_{\text{desc}}} - 1\right) \times 100$$

> **Proteção Matemática:** caso $T_{\%} \ge 100\%$ ou $T_{\%} + M_{\%} \ge 100\%$, a calculadora bloqueia o cálculo e exibe um alerta claro, sem nunca gerar `Infinity` ou `NaN`.

---

## Arquitetura do Projeto

```text
├── GEMINI.md                  # Especificação completa de negócio e UX
├── package.json               # Configuração ES Modules para testes nativos (sem dependências)
├── README.md                  # Documentação do projeto
├── index.html                 # Estrutura semântica mobile-first
├── css/
│   └── styles.css             # Design system Slate & Emerald Fintech
├── js/
│   ├── math-engine.js         # Motor matemático puro (compatível com Browser ES Modules e Node.js)
│   ├── presets.js             # Chips clicáveis e 3 cenários de demonstração voláteis
│   └── app.js                 # Controlador de DOM, parser pt-BR, tempo real e reset de sessão
└── tests/
    └── math-engine.test.js    # Suíte de testes unitários automatizados (node:test)
```

---

## Como Executar

### 1. Rodar a Suíte de Testes Unitários (Node.js)
Requer Node.js 18+ (zero dependências externas):

```powershell
node --test tests/math-engine.test.js
```

### 2. Abrir a Aplicação no Navegador
- **GitHub Pages:** basta publicar o repositório diretamente na branch `main` (sem build step).
- **Ambiente Local:** como o projeto utiliza ES Modules nativos (`<script type="module">`), abra via servidor estático local (ex.: extensão *Live Server* ou `python -m http.server 8080`) para evitar bloqueio de CORS de módulos no protocolo `file://`.

---

## Privacidade e Guardrails

- **Zero persistência:** nenhum uso de `localStorage`, `sessionStorage`, `document.cookie`, `IndexedDB`, `fetch` ou `XMLHttpRequest`.
- **Acessibilidade e Mobile-First:** viewport configurada, zero rolagem horizontal, tabelas em `.table-wrapper` com rolagem interna fluida e alvos de toque com `min-height: 44px`.
