# Motor de formulários dinâmicos: especificação

> Cópia local da especificação original ([Claude Doc](https://claude.ai/artifact/DXQo7EJXND5mPW7Gnfvauv)), exportada em 2026-12-27. A documentação do projeto, em inglês, está em [`README.md`](../README.md) e nesta pasta.

## Resumo

O ngx-fieldwright é a **reimplementação, do zero, de uma ferramenta que construí em 2021**: um motor de formulários dinâmicos com Reactive Forms, RxJS e NGXS, que em 2022 rodava em Angular 12. A nova versão é uma biblioteca Angular 22 que transforma uma definição em JSON em um formulário acessível, validado e tipado.

O repositório contém só a versão nova. A original, no estado em que estava em 2022, aparece como comparação na documentação, e o README abre dizendo isso:

> ngx-fieldwright is a ground-up reimplementation of a dynamic forms engine I first built in 2021 with Reactive Forms, RxJS and NGXS, running on Angular 12 by 2022. It contains no original code; the docs explain what changed and why.

O diferencial não é gerar formulários a partir de JSON. O Angular já tem um [guia oficial](https://angular.dev/guide/forms/signals/dynamic-forms-with-json) para isso, e a [ng-forge](https://ng-forge.com/custom/feature-overview) já oferece uma biblioteca completa sobre Signal Forms. O que este projeto acrescenta:

- **Evolução documentada:** o que mudou de 2022 para hoje, separando o que veio do framework do que veio da implementação.
- **Definição tratada como entrada não confiável:** validação na borda, sem código, HTML ou expressão regular vindos do JSON.
- **Decisões registradas:** cada escolha tem uma ADR com alternativas e custo.

## Objetivos e escopo

A versão 1 precisa ser pequena e completa: demo no ar, comparativo com 2022 e documentação em inglês.

Cada parte do projeto responde a algo que as vagas pesquisadas pedem:

| O que as vagas pedem                                                                                                                                               | Onde aparece no projeto                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| Angular atual, RxJS e testes ([vaga brasileira](https://github.com/frontendbr/vagas/issues/8540))                                                                  | Signal Forms no motor, RxJS no rascunho automático, Vitest e Playwright |
| NgRx e design system, como diferenciais ([mesma vaga](https://github.com/frontendbr/vagas/issues/8540))                                                            | SignalStore no editor, componentes de campo com tokens de tema          |
| Signals e estado moderno ([BRQ](https://freehire.me/jobs/desenvolvedor-a-frontend-angular-pleno-brq-vkucsiv5))                                                     | Modelo do formulário e regras reativas                                  |
| Performance, acessibilidade e decisões de arquitetura ([NTT DATA](https://freehire.me/jobs/senior-frontend-engineer-react-angular-ntt-data-europe-latam-uproovg7)) | Metas medidas no CI, WCAG 2.2 AA e ADRs                                 |
| Uso crítico de IA ([NTT DATA](https://freehire.me/jobs/senior-frontend-engineer-react-angular-ntt-data-europe-latam-uproovg7))                                     | Specs do OpenSpec versionadas e seção no README sobre a revisão         |

**Fora da versão 1**

- Versão antiga executável; 2022 aparece só na documentação
- Editor visual com arrastar e soltar; a versão 1 tem um editor de JSON com prévia ao vivo
- Listas repetíveis, formulários em várias etapas e upload de arquivos
- Adaptadores para Material, PrimeNG ou outras bibliotecas
- Backend próprio; a demo usa dados simulados
- Micro-frontends, que não resolvem nenhum problema deste projeto

## Framework: 2022 e hoje

Em 2022, a ferramenta original usava o Angular 12, anterior aos formulários tipados e aos componentes standalone. A de hoje é o Angular 22, em que signals são o caminho padrão.

| Tema           | Angular 12, usado em 2022     | Angular 22, hoje                        | Efeito no motor                                      |
| -------------- | ----------------------------- | --------------------------------------- | ---------------------------------------------------- |
| Formulários    | Reactive Forms, sem tipos     | Signal Forms, estável                   | O modelo é um signal; as regras ficam em um só lugar |
| Reatividade    | RxJS e zone.js                | Signals, sem zone.js, OnPush por padrão | Só o que depende do campo alterado é recalculado     |
| Componentes    | NgModule                      | Standalone por padrão                   | Cada tipo de campo é importado sozinho               |
| Template       | `*ngIf`, `*ngFor`, `ngSwitch` | `@if`, `@for`, `@switch`, `@defer`      | Campos pesados carregam sob demanda                  |
| Dados remotos  | `HttpClient` com `subscribe`  | `httpResource`, estável                 | Carregamento e erro viram estado, sem código manual  |
| Testes         | Karma e Jasmine               | Vitest por padrão                       | Testes do núcleo sem abrir navegador                 |
| Acessibilidade | CDK e código próprio          | Angular Aria, estável                   | Combobox com teclado e leitor de tela já resolvidos  |

Os formulários tipados e a prévia dos componentes standalone chegaram no [Angular 14, em junho de 2022](https://www.infoworld.com/article/3663151/angular-14-arrives-with-typed-forms-standalone-components.html). O estado de cada recurso atual vem deste [histórico das versões 18 a 22](https://www.devxperiences.com/pzwp1/2026/12/08/the-new-shape-of-angular-from-zone-js-to-signals-how-angular-reinvented-itself-between-versions-v18-and-v22/).

## Implementação: 2022 e hoje

A mudança central é sair de sincronizar estado para declarar regras. O exemplo é o mesmo nos dois casos: o campo “Razão social” só existe quando o tipo é empresa.

**Como se fazia em 2022.** Trecho ilustrativo, reconstruído com os padrões da época. Não é o código original e fica só na documentação:

```ts
export function build(fb: FormBuilder, fields: any[], destroy$: Subject<void>) {
  const group = fb.group({});
  fields.forEach((f) =>
    group.addControl(f.name, fb.control('', f.required ? [Validators.required] : [])),
  );

  fields
    .filter((f) => f.visibleWhen)
    .forEach((f) => {
      const source = group.get(f.visibleWhen.field)!;
      const target = group.get(f.name)!;
      source.valueChanges
        .pipe(startWith(source.value), takeUntil(destroy$))
        .subscribe((v) => (v === f.visibleWhen.value ? target.enable() : target.disable()));
    });
  return group;
}
```

**Como fica hoje**, com Signal Forms:

```ts
export const buildSchema =
  (fields: FieldDef[]): SchemaFn<Model> =>
  (root) => {
    for (const f of fields) {
      const path = root[f.name];
      const cond = f.visibleWhen;
      if (cond) hidden(path, { when: ({ valueOf }) => !matches(valueOf(root[cond.field]), cond) });
      if (f.required) required(path, { message: `${f.label} é obrigatório` });
    }
  };
```

| Aspecto               | 2022                                     | Hoje                                                                      |
| --------------------- | ---------------------------------------- | ------------------------------------------------------------------------- |
| Fonte da verdade      | `FormGroup`, copiado para o NGXS         | Um signal com o modelo                                                    |
| Condição entre campos | Uma inscrição por regra, encerrada à mão | Regra declarada, sem inscrição                                            |
| Tipos                 | `any`                                    | Tipos derivados do schema Zod                                             |
| Regra mal configurada | Erro difícil de rastrear até a origem    | Referência errada ou ciclo é recusado antes de renderizar, com o caminho  |
| Papel do RxJS         | Em tudo                                  | Só em fluxos no tempo: rascunho automático, cancelamento e nova tentativa |
| Campo oculto          | Desabilitado, sai de `group.value`       | **Continua no modelo**                                                    |

⚠️ A última linha é uma armadilha de migração. Em Signal Forms, `hidden()` pula a validação do campo, mas não apaga o valor. Um dado digitado e depois ocultado seria enviado, por isso o motor precisa de um `toPayload()` que o remova.

## Requisitos funcionais

A versão 1 tem doze requisitos. Cada um vira uma mudança no OpenSpec e pelo menos um teste automatizado.

| Nº    | O motor deve                                                                     | Pronto quando                                                                                                              |
| ----- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| RF-01 | Renderizar texto, número, seleção, caixa de marcação e data, soltos ou em grupos | Uma definição com os cinco tipos e um grupo funciona só com o teclado                                                      |
| RF-02 | Validar a definição antes de renderizar                                          | Uma definição inválida mostra o caminho e o motivo, e nenhum campo aparece                                                 |
| RF-03 | Aplicar regras de valor e mostrar a mensagem personalizada ou a padrão           | Todos os operadores têm caso aceito e recusado; a mensagem aparece no componente do campo, após sair dele ou tentar enviar |
| RF-04 | Aplicar regras de obrigatoriedade, visibilidade e compostas                      | Os casos da seção Regras de validação passam, e um campo oculto não bloqueia o envio                                       |
| RF-05 | Validar entre campos                                                             | “Data final antes da inicial” gera erro no campo final                                                                     |
| RF-06 | Consultar CPF, CEP e CNPJ e preencher os campos relacionados                     | Só a resposta mais recente conta; não encontrado e serviço fora do ar têm comportamentos diferentes                        |
| RF-07 | Carregar opções remotas a partir de fontes registradas                           | Mostra carregando, vazio e erro, com opção de tentar de novo                                                               |
| RF-08 | Aceitar tipos de campo novos sem alterar o motor                                 | A demo registra um campo de avaliação por estrelas pela API pública                                                        |
| RF-09 | Salvar rascunho automático                                                       | Ao recarregar a página, o rascunho volta; se a definição mudou, ele é descartado com aviso                                 |
| RF-10 | Entregar um resultado limpo                                                      | `toPayload()` não contém campos ocultos nem desconhecidos                                                                  |
| RF-11 | Reaproveitar os dados de outro grupo com um switch                               | Ligado, trava e acompanha a origem; desligado, devolve o que a pessoa tinha digitado                                       |
| RF-12 | Explicar as regras a quem configura, na prévia do editor                         | Ao selecionar um campo, cada condição aparece como atendida ou não, com o valor atual                                      |

## Regras de validação

O motor tem quatro tipos de regra: obrigatoriedade, visibilidade, valor e composta. A composta existe para que regras muito específicas sejam montadas na definição, sem escrever código novo.

| Tipo            | O que faz                                                    | No JSON                    | Mensagem ao usuário     |
| --------------- | ------------------------------------------------------------ | -------------------------- | ----------------------- |
| Obrigatoriedade | Torna o campo obrigatório, sempre ou por condição            | `required`, `requiredWhen` | Padrão ou personalizada |
| Visibilidade    | Mostra o campo quando a condição é verdadeira                | `visibleWhen`              | Nenhuma                 |
| Valor           | Exige que o valor preenchido respeite um limite ou uma lista | `rules`                    | Padrão ou personalizada |
| Composta        | Combina dois ou mais resultados com E ou OU                  | `all` (E) e `any` (OU)     | A da regra que a usa    |

Uma composta pode reunir condições sobre valores, resultados de regras de obrigatoriedade ou visibilidade e outras compostas. Juntas, elas formam um grafo.

**Exemplo:** a inscrição estadual é obrigatória quando o cliente é empresa **e** uma destas situações ocorre: o faturamento passa de 100 mil **ou** a data final do contrato é obrigatória.

```mermaid
---
title: A regra só vale para empresas, por um de dois motivos
---
flowchart LR
  empresa["Cliente é empresa<br/><small>condição sobre um valor</small>"]
  fat["Faturamento > 100 mil<br/><small>condição sobre um valor</small>"]
  data["Data final é obrigatória<br/><small>resultado de outra regra</small>"]
  ou{{"OU (any)"}}
  e{{"E (all)"}}
  efeito["Inscrição estadual<br/>fica obrigatória"]
  fat --> ou
  data --> ou
  empresa --> e
  ou --> e
  e --> efeito
```

_Grafo de uma regra composta de obrigatoriedade_

```json
{
  "kind": "text",
  "name": "taxId",
  "label": "Inscrição estadual",
  "requiredWhen": {
    "all": [
      { "field": "personType", "op": "equals", "value": "company" },
      {
        "any": [
          { "field": "revenue", "op": "greaterThan", "value": 100000 },
          { "field": "contractEnd", "is": "required" }
        ]
      }
    ]
  }
}
```

**Como implementar.** A condição fica separada do efeito. `requiredWhen` e `visibleWhen` dizem o que acontece; a expressão dentro deles só responde verdadeiro ou falso. Assim, a mesma lógica composta serve aos dois efeitos, e um terceiro efeito não exigiria mudar o avaliador:

```ts
const evaluate = (e: Expr, v: ValueOf): boolean => {
  if ('all' in e) return e.all.every((x) => evaluate(x, v));
  if ('any' in e) return e.any.some((x) => evaluate(x, v));
  if ('is' in e) return e.is === 'visible' ? isVisible(e.field, v) : isRequired(e.field, v);
  return isVisible(e.field, v) && compare(v(e.field), e);
};
```

**Comportamento nos casos de borda**

- **Visibilidade vence.** Um campo oculto nunca é obrigatório.
- **Campo oculto ou vazio não satisfaz condição.** Isso vale também para `notEquals`, para que um valor antigo e invisível não acione regras.
- **Uma composta precisa de pelo menos dois itens** e respeita o limite de profundidade.
- **Ciclos são recusados antes de renderizar.** O erro mostra o caminho, como `a:visible → b:visible → a:visible`.
- **Não há operador de negação.** `notEquals` e notIn cobrem os casos simples; `not` só entra se surgir um caso real.

**Casos de teste do exemplo**

| Cliente       | Faturamento | Contrato   | Inscrição estadual |
| ------------- | ----------- | ---------- | ------------------ |
| Pessoa física | 900 mil     | Aberto     | Opcional           |
| Empresa       | 10 mil      | Aberto     | Opcional           |
| Empresa       | 200 mil     | Aberto     | Obrigatória        |
| Empresa       | 10 mil      | Prazo fixo | Obrigatória        |
| Pessoa física | Vazio       | Prazo fixo | Opcional           |

No exemplo, a data final é obrigatória quando o contrato tem prazo fixo.

### Regras de valor e mensagens

Cada campo aceita uma lista de regras de valor, e cada regra pode ter a própria mensagem. Assim, quem preenche sabe exatamente o que corrigir.

```json
{
  "kind": "number",
  "name": "legalGuardianAge",
  "label": "Idade do responsável legal",
  "required": true,
  "requiredMessage": "Informe a idade do responsável legal",
  "rules": [
    {
      "op": "greaterOrEqual",
      "value": 18,
      "message": "O responsável legal precisa ter 18 anos ou mais"
    },
    { "op": "lessOrEqual", "value": 120 }
  ]
}
```

**Catálogo da versão 1**

| Família       | Regras                                                                                       | Vale para                                         | Exemplo de mensagem padrão                    |
| ------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------- | --------------------------------------------- |
| Comparação    | `greaterThan`, `greaterOrEqual`, `lessThan`, `lessOrEqual`, `equals`, `notEquals`, `between` | Número e data; igual e diferente valem para todos | {label} deve ser no mínimo {value}            |
| Lista         | `in`, `notIn`                                                                                | Texto, número e seleção                           | {label} não pode ser: {value}                 |
| Tamanho       | `minLength`, `maxLength`, `exactLength`                                                      | Texto                                             | {label} deve ter no mínimo {value} caracteres |
| Formato       | `format`: e-mail, telefone, URL, só letras, só números, CPF, CNPJ, CEP                       | Texto                                             | {label} não é um CPF válido                   |
| Precisão      | `integer`, `maxDecimals`, `multipleOf`                                                       | Número                                            | {label} deve ser um número inteiro            |
| Data relativa | Comparações com `today`                                                                      | Data                                              | {label} não pode ser uma data futura          |
| Aceite        | `accepted`                                                                                   | Caixa de marcação                                 | É preciso aceitar {label}                     |
| Própria       | `validator`, com nome registrado pela aplicação                                              | Qualquer tipo                                     | Definida no registro                          |

**Ficam para depois,** porque dependem de campos fora da versão 1 ou de um caso real:

- Quantidade mínima e máxima de opções, com seleção múltipla
- Pelo menos um campo do grupo preenchido, e soma entre campos
- Tamanho e tipo de arquivo, com upload
- Dias úteis e feriados

**Como as regras se comportam**

- **O tipo do campo define as regras aceitas.** Usar `multipleOf` em uma data é recusado antes de renderizar, assim como um `in` sem lista.
- **Todas as mensagens aparecem.** O campo mostra uma por regra que falhou, na ordem da definição.
- **Campo vazio só acusa obrigatoriedade.** As outras regras esperam haver um valor.
- **Mensagem padrão e personalizada.** Sem `message`, vale a padrão. Na obrigatoriedade, a padrão é “{label} é obrigatório”, e `requiredMessage` a substitui.
- **Variáveis.** As mensagens aceitam `{label}` e `{value}`. O texto é exibido como texto, nunca como HTML, e datas seguem o formato do idioma.
- **Regra com condição.** Um `when` opcional liga a regra só em certos casos e aceita compostas.
- **Comparação entre campos.** `valueFrom` usa o valor de outro campo como limite, como data final depois da inicial.

**Idade e data de nascimento**

Calcular a idade é responsabilidade do campo, não da regra. Cada tipo de campo diz quais leituras oferece, e a regra apenas compara:

| Campo                            | O que a regra compara                 | Exemplo                                                  |
| -------------------------------- | ------------------------------------- | -------------------------------------------------------- |
| Idade, do tipo número            | O valor digitado                      | `{ "op": "greaterOrEqual", "value": 18 }`                |
| Data de nascimento, do tipo data | A leitura `age`, calculada pelo campo | `{ "read": "age", "op": "greaterOrEqual", "value": 18 }` |

Quem faz 18 anos hoje já passa. A data de hoje vem da aplicação, para que os testes não dependam do dia em que rodam, e o servidor confere de novo.

**Onde a mensagem aparece.** O próprio componente do campo exibe o erro, logo abaixo do controle. O motor não usa toast, modal nem lista de erros no topo.

- **Quando:** depois que a pessoa sai do campo ou tenta enviar, e some assim que o valor fica válido.
- **Estrutura comum:** rótulo, ajuda e erro ficam em uma base compartilhada por todos os tipos. Um campo novo fornece só o controle e já ganha a mensagem.
- **Acessibilidade:** o controle recebe `aria-invalid` e aponta para a mensagem com `aria-describedby`. Ao tentar enviar, o foco vai ao primeiro campo com erro.

Condições e regras de valor usam os mesmos operadores. A diferença é o efeito: a condição liga algo, a regra de valor acusa um erro.

## Grupos reaproveitados e consultas

A ferramenta original já tinha estes dois recursos, e a versão nova os mantém: aproveitar os dados de outro grupo e consultar informações por CPF, CEP ou CNPJ.

### Usar os dados de outro grupo

Contratante e titular de um contrato têm quase os mesmos campos. Um switch no titular, “Utilizar informações do contratante”, traz os dados e trava os campos repetidos.

```json
{
  "templates": {
    "person": [
      { "kind": "text", "name": "cpf", "label": "CPF", "required": true },
      { "kind": "text", "name": "fullName", "label": "Nome completo", "required": true }
    ]
  },
  "fields": [
    { "kind": "group", "name": "contractor", "label": "Contratante", "use": "person" },
    {
      "kind": "group",
      "name": "holder",
      "label": "Titular",
      "use": "person",
      "fields": [{ "kind": "text", "name": "kinship", "label": "Parentesco com o contratante" }],
      "copyFrom": { "group": "contractor", "label": "Utilizar informações do contratante" }
    }
  ]
}
```

- **Modelo comum:** os campos repetidos são definidos uma vez em `templates`, e cada grupo acrescenta só o que tem de diferente.
- **Ligado:** os campos em comum ficam somente leitura e acompanham o contratante enquanto ele for editado. Campos exclusivos do titular continuam editáveis.
- **Erros:** um campo travado não acusa erro; a correção é feita no campo de origem.
- **Desligado:** os campos destravam e voltam ao que a pessoa tinha digitado antes.
- **Resultado:** `toPayload()` entrega os dados completos nos dois grupos.
- **Referências:** dentro do grupo, a regra usa o nome do campo; fora dele, usa o caminho, como `contractor.cpf`.

### Consultar por CPF, CEP ou CNPJ

Ao completar um destes campos, o motor confere o formato, consulta a fonte e preenche os campos relacionados.

| Campo | Conferido antes de consultar            | Preenche         |
| ----- | --------------------------------------- | ---------------- |
| CPF   | Dígitos verificadores                   | Dados da pessoa  |
| CEP   | Oito números                            | Endereço         |
| CNPJ  | Dígitos verificadores, aceitando letras | Dados da empresa |

```json
{
  "kind": "text",
  "name": "cep",
  "label": "CEP",
  "lookup": {
    "source": "cep",
    "fill": { "street": "logradouro", "city": "localidade" },
    "notFoundMessage": "CEP não encontrado. Confira os números.",
    "onUnavailable": "allowManual"
  }
}
```

- **Quando consulta:** só com o formato válido. Se o valor mudar no meio, a consulta anterior é cancelada.
- **Enquanto consulta:** o próprio campo mostra o carregamento, e o envio espera a resposta.
- **Não encontrado:** a mensagem aparece no componente do campo.
- **Serviço fora do ar:** `block` impede o envio e oferece nova tentativa; `allowManual` libera o preenchimento à mão e marca o dado como não verificado no resultado.
- **Grupo travado:** não consulta de novo, porque os dados já vêm do grupo de origem.
- **Privacidade:** o app fornece a fonte, e o servidor controla quem pode consultar CPF e com que frequência. A resposta não vai para o rascunho nem para logs, e a demo usa só dados fictícios.

O CNPJ mudou desde a ferramenta original: [novos registros podem ter letras desde 31 de julho de 2026](https://agenciabrasil.ebc.com.br/economia/noticia/2026-07/cnpj-alfanumerico-comeca-ser-emitido-nesta-sexta). Uma validação que só aceita números recusaria empresas novas.

## Contrato da definição

A definição é um JSON versionado que só contém dados. O schema Zod é a fonte dos tipos e recusa qualquer propriedade desconhecida.

```json
{
  "schemaVersion": 1,
  "id": "cadastro-cliente",
  "title": "Cadastro de cliente",
  "fields": [
    {
      "kind": "select",
      "name": "personType",
      "label": "Tipo de cliente",
      "required": true,
      "options": [
        { "value": "person", "label": "Pessoa física" },
        { "value": "company", "label": "Empresa" }
      ]
    },
    {
      "kind": "text",
      "name": "companyName",
      "label": "Razão social",
      "required": true,
      "rules": [{ "op": "maxLength", "value": 120, "message": "Use até 120 caracteres" }],
      "visibleWhen": { "field": "personType", "op": "equals", "value": "company" }
    }
  ]
}
```

Regras do contrato:

- **Condições são dados.** Os operadores, as compostas e as mensagens estão na seção Regras de validação. Não há expressão em texto.
- **Validadores próprios têm nome.** O JSON diz `"validator": "cpf"`, e o código é registrado pela aplicação.
- **Fontes remotas também.** O JSON cita uma fonte registrada, nunca uma URL.
- **Referências são conferidas.** Nome repetido, campo inexistente, ciclo entre condições e valor de tipo incompatível são recusados.
- **Mudança incompatível aumenta `schemaVersion`.** Uma função converte a versão anterior para a nova.

## Arquitetura

O motor tem duas camadas: um núcleo sem componentes, fácil de testar, e uma camada Angular que só desenha o que o núcleo aprovou.

```mermaid
---
title: Nada é renderizado antes de a definição ser validada
---
flowchart LR
  def["Definição em JSON<br/><small>vem da API ou do editor<br/>declara campos e regras<br/>tem schemaVersion</small>"]
  subgraph core["Núcleo, sem componentes"]
    direction LR
    val["Validação<br/><small>formato, com Zod<br/>referências e ciclos<br/>recusa e diz o motivo</small>"]
    comp["Compilação<br/><small>buildModel: valores iniciais<br/>buildSchema: regras</small>"]
  end
  subgraph ui["Angular, com interface"]
    direction RL
    sf["Signal Forms<br/><small>valor e estado do campo<br/>validação reativa<br/>visibilidade</small>"]
    ren["Renderizador<br/><small>um componente por tipo<br/>rótulo, ajuda e erro<br/>campo pesado sob demanda</small>"]
  end
  app["App que usa o motor<br/><small>recebe toPayload()<br/>registra validadores<br/>registra fontes de dados</small>"]
  def --> val --> comp --> sf --> ren --> app
```

_Fluxo do motor, da definição ao resultado_

O repositório tem a biblioteca, a demo e a documentação:

```text
projects/
  engine/              biblioteca ngx-fieldwright, publicada no npm
    definition/        schema Zod, conferência de referências, versões
    compiler/          buildModel, buildSchema, toPayload
    renderer/          componentes de campo e registro de tipos
  demo/                editor de JSON com prévia ao vivo
e2e/                   testes de ponta a ponta e acessibilidade
docs/
  2022-vs-2026.md      comparativo com a ferramenta original
  adr/                 decisões
openspec/              specs e mudanças
```

- **Estado do formulário:** fica no signal do modelo, local a cada formulário.
- **Estado do editor:** fica em um SignalStore, porque desfazer, refazer e histórico são compartilhados entre painéis.
- **RxJS:** cuida do rascunho automático, em que tempo, cancelamento e nova tentativa importam.

## Qualidade

O CI bloqueia o merge quando uma destas metas falha.

| Área                | Meta                                                                 | Como é verificada                                     |
| ------------------- | -------------------------------------------------------------------- | ----------------------------------------------------- |
| Acessibilidade      | WCAG 2.2 AA; erro ligado ao campo; foco vai ao primeiro erro         | axe no Playwright e roteiro manual com leitor de tela |
| Resposta ao digitar | INP de até 200 ms com 200 campos                                     | Medição no Playwright, com build de produção          |
| Tamanho             | Limite definido após a primeira medição e nunca ultrapassado sem ADR | Orçamento de bundle no build                          |
| Tipos               | Modo estrito, sem `any` na API pública                               | TypeScript e ESLint                                   |
| Testes do núcleo    | Toda regra do contrato tem um caso aceito e um recusado              | Vitest                                                |

**Segurança.** A definição pode vir de um painel administrativo ou de terceiros, então é tratada como entrada não confiável:

- Textos são exibidos por interpolação. `innerHTML` e `bypassSecurityTrust` são proibidos por lint.
- Expressão regular no JSON é recusada, para evitar travamento por padrão malicioso.
- Há limite de campos, opções, tamanho do JSON e profundidade.
- Campos marcados como `sensitive` não entram no rascunho nem em logs.
- A demo usa CSP e Trusted Types, como o [Angular recomenda](https://angular.dev/best-practices/security).
- O README avisa que o servidor precisa validar tudo de novo; campo oculto não é controle de acesso.

## Comparativo com a ferramenta original

O comparativo é um documento, não um segundo sistema. O arquivo `docs/2022-vs-2026.md` sustenta cada afirmação com uma fonte, um trecho de código ou um relato.

| O que se afirma                         | Como é sustentado                                  | Exemplo                                               |
| --------------------------------------- | -------------------------------------------------- | ----------------------------------------------------- |
| O framework mudou                       | Documentação e notas de versão do Angular          | Zone.js deixou de ser o padrão                        |
| A implementação mudou                   | Trecho ilustrativo de 2022 ao lado do código atual | Condição entre campos                                 |
| A ferramenta original tinha um problema | Relato em primeira pessoa, sem dados da empresa    | Regras configuradas pelo cliente, difíceis de depurar |
| O motor novo é rápido                   | Medição no CI, só da versão atual                  | INP com 200 campos                                    |

### Problemas que entram no comparativo

**Relato real: regras configuradas pelo cliente.** Na ferramenta original, a configuração dependia do cliente. Antes de existir um painel de configuração, ele cometia erros nas regras, e descobrir a origem de cada um era difícil.

| Problema                                                  | Tipo de evidência         | Resposta da versão nova                                                                       |
| --------------------------------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------- |
| Uma regra afetava outra, e o erro era difícil de rastrear | Relato real               | Regras como dados; referências e ciclos conferidos antes de renderizar, com o caminho do erro |
| O valor no NGXS podia divergir do valor no formulário     | Limitação do padrão usado | Um único signal guarda o modelo                                                               |
| Formulários grandes podiam ficar lentos ao digitar        | Limitação do padrão usado | Só o que depende do campo alterado é recalculado; meta de INP no CI                           |

A conferência automática não pega tudo. Uma regra pode ser válida e ainda assim não ser a que o cliente queria.

Cada mudança segue o mesmo roteiro:

- **Em 2022:** como foi feito e por que fazia sentido na época
- **O problema:** o que isso custava em manutenção, erros ou uso
- **Hoje:** como ficou, com link para o código
- **Origem do ganho:** framework, implementação ou os dois
- **O custo:** o que piorou ou exige cuidado

Regras para o comparativo ser honesto:

1. Todo trecho de 2022 é identificado como reconstrução ilustrativa.
2. Nenhum percentual de ganho sobre a versão antiga, porque ela não foi medida.
3. As escolhas de 2022 são julgadas pelo que existia em 2022.
4. Nada identifica o antigo empregador, seus clientes ou suas regras de negócio.

## Entregas

A etapa 3 já pode ir para o portfólio. As seguintes aumentam o valor sem bloquear a publicação.

1. **Base:** workspace Angular 22, CI, lint, OpenSpec, `CLAUDE.md` e as três primeiras ADRs.
2. **Núcleo:** contrato, validação e compilação (RF-02 a RF-05 e RF-10), com testes e sem interface.
3. **Primeira demo pública:** os cinco tipos de campo, grupos, editor de JSON com prévia e acessibilidade (RF-01).
4. **Comparação:** documento “2022 vs 2026”, com fontes, trechos ilustrativos e relatos da ferramenta original.
5. **Recursos avançados:** consultas, fontes remotas, campos próprios, rascunho, dados de outro grupo e explicação das regras (RF-06 a RF-09, RF-11 e RF-12).
6. **Publicação:** pacote no npm, documentação em inglês e um artigo sobre a reimplementação.

## Decisões e riscos

Cinco decisões propostas aqui precisam da sua aprovação antes de virar ADR.

| ADR  | Proposta                                  | Alternativa descartada      | Custo aceito                                                    |
| ---- | ----------------------------------------- | --------------------------- | --------------------------------------------------------------- |
| 0001 | Signal Forms                              | Reactive Forms tipados      | API estável só desde junho de 2026                              |
| 0002 | Motor próprio                             | ngx-formly ou ng-forge      | Menos recursos; o objetivo é reimplementar e mostrar a evolução |
| 0003 | Condições como dados, separadas do efeito | Expressões em texto no JSON | Menos flexível                                                  |
| 0004 | Zod como fonte dos tipos                  | Interfaces escritas à mão   | Uma dependência a mais no bundle                                |
| 0005 | Workspace do Angular CLI                  | Nx                          | Migrar se o design system entrar no mesmo repositório           |

**Riscos**

- **O comparativo pode soar como opinião.** Cada afirmação precisa de fonte, trecho ou relato.
- **O modelo dinâmico perde tipos por campo.** O guia oficial também precisa de conversões; aqui elas ficam só no compilador, cobertas por testes.
- **O escopo pode crescer.** Nada entra antes da etapa 3 sem sair outra coisa.
- **Código de antigo empregador.** Nada é copiado; nomes, dados e regras são novos.
