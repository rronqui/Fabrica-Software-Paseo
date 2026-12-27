import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// Só lemos os guias da revisão. Uma instrução para um ensaio não é um resultado.
function read(path) {
  try {
    return readFileSync(new URL('../' + path, import.meta.url), 'utf8')
      .replace(/<!--[\s\S]*?-->/g, '').normalize('NFD').replace(/\p{M}/gu, '')
      .replace(/[\x60*]/g, '').toLowerCase().replace(/\r/g, '');
  } catch (error) {
    if (error.code === 'ENOENT') assert.fail('Falta o documento ' + path);
    throw error;
  }
}

function check(label, source, ...requirements) {
  const text = source.replace(/\s+/g, ' ');
  for (const pattern of requirements) {
    assert.ok(pattern.test(text), label + ' precisa cobrir ' + pattern);
  }
}

// Aceitar tabela, lista ou seções. Uma referência como C01–C34 não descreve os casos.
const cases = [
  /aba|cabecalho|comando|ativas/, /todos os projetos|global|busca/,
  /revog|homonim|ambig/, /fase|depend|integracao|onda/,
  /reserva|vaga|incert/, /decis|recusa|aceite|promocao/,
  /reab|revalid|refut|tentativa/, /recibo|promocao|advers/,
  /sessao|abrir agente|vinculo/, /esforco|simultan|sobrepo|20 min/,
  /replay|quadro|gerac|reprodu/, /estimativa|previs|ciclos|mediana/,
  /aviso|edicao|duplic|reconcil/, /suspens|retom|conex|15 s/,
  /legado|formato|incompativ/, /privad|marcador|sigil|cursor|sensiv/,
  /progress|paridade|equival|invarian/, /instal|atualiz|recarga|desativ/,
  /largura|girar|orientac|320/, /nvda|talkback|teclado|toque/,
  /contraste|tema|fonte|movimento/, /pessoa|participante|10 s|frentes/,
  /latencia|p95|assinatura|aberturas/, /limpeza|leitores|500|observador/,
  /atencao|ordem|priori|fila/, /impedimento|resolu|resolvid|lacuna/,
  /referencia|visto|novidades|leitura|dispositivo/, /depend|impacto|predecessor/,
  /balanco|janela|14h|15 min/, /mudou|mudanca|compar|pendenc|15 s/,
  /global|adesao|consent|ativac/, /recusa|automacao|sem terminal/,
  /reconcili|revers|rollback|origem/, /consulta|leitura|cliente|vazia/
];

function protocol(guide) {
  assert.equal(cases.length, 34);
  const starts = [...guide.matchAll(/^[^\n]{0,24}?\b(c\d{2})\b/gm)];
  const shared = /(?:cada|por) caso.{0,120}(?:plataforma|classe|dispositivo|cliente|windows|computador)|(?:ambas|duas) (?:as )?(?:classes|plataformas).{0,90}(?:caso|c01)|caso\s*\|\s*(?:computador|windows).{0,50}android/s.test(guide);
  for (const [index, topic] of cases.entries()) {
    const id = 'c' + String(index + 1).padStart(2, '0');
    const records = starts.flatMap((match, i) => match[1] === id
      ? [guide.slice(match.index, starts[i + 1]?.index)] : []);
    assert.ok(records.length, 'Falta roteiro individual de ' + id.toUpperCase());
    const detail = records.join(' ');
    check(id, detail, topic);
    if (!shared) {
      check(id + ' por plataforma', detail, /windows|computador|desktop/, /android|emulador/);
    }
    for (const row of records) {
      assert.doesNotMatch(row.split('\n')[0], /\|\s*(?:pass|aprovad[oa]|aceito|ok)\s*(?:\||$)/,
        'Sem aceite presumido em ' + id);
    }
  }

  check('Prazos de C23 e C24', guide, /\b30\s+aberturas/, /\b100\s+(?:mudancas|alteracoes)/,
    /\b30\s+fatias/, /\b20\s+projetos/, /\b30\s+interacoes/, /\b2\s*s/, /\b4\s*s/, /\b7\s*s/, /\b5\s*s/);
  check('Registro por caso e plataforma', guide,
    /windows/, /android emulator|emulador oficial/, /ios.{0,60}(fora|exclu|nao)|(?:exclu|sem|fora).{0,50}ios/,
    /revisao/, /base/, /passos|procedimento|roteiro/, /esperado/, /observad|obtido/,
    /sanitiz|anonimiz|sem dados (?:pessoais|sensiveis|privados)/, /limite|limitac/,
    /falha/, /correc|corrig/, /repet|retest/, /responsavel|decisor/, /pendente|nao executad/,
    /fictici|sintetic/, /independente/, /corte/, /host.{0,50}autorizad|autorizad.{0,50}host/,
    /primeira (?:leitura|consulta|abertura)/, /\bv1\b/, /vazi/, /recus/);
  check('Ambiente, acessibilidade e medições', guide,
    /hardware|processador|cpu/, /imagem/, /\bapi\b/, /rede|rtt/, /versao|versoes/,
    /nvda/, /talkback/, /200\s*%/, /48/, /4[,.]5/, /p95/, /100\s*ms/, /300/, /500/, /200\s*ms/,
    /consenti/, /cinco|5\b/, /quatro|4\b/, /10\s*s/, /20\s*s/, /15\s*s/,
    /mediana/, /pedidos|solicitacoes/, /inconclusiv|indeterminad/,
    /(?:extensao|plugin|exemplo).{0,120}(?:adaptad|nao comprova|nao substitui|nao valida)/);
  const numbers = new Set(guide.match(/\b\d+\b/g));
  for (const width of [320, 360, 390, 430, 699, 700, 768, 1024, 1099, 1100, 1440]) {
    assert.ok(numbers.has(String(width)), 'Falta largura ' + width);
  }
}

function quality(label, text) {
  check(label, text, /sem (?:a opcao )?--run|--run.{0,45}(?:ausente|omitid)|por padrao|padrao.{0,60}sem selecao/,
    /\.factory\/runs\/release-bootstrap\/quality\.json\b/,
    /\.factory\/runs\/release-bootstrap\/quality-context\.json\b/,
    /\.omp\/state\b/, /(?:ambos|dois|nenhum|par atual).{0,70}(?:ausent|falt|nao exist|inexist)|(?:ausen|falt|nao exist).{0,60}(?:ambos|dois|par atual)/,
    /leitura|ler |le o par/, /parcial|incomplet|isolad|so um|apenas um/, /bloque|recus|impede/,
    /--run\b/, /--report\b/, /--context\b/, /--quality-report\b/, /--quality-context\b/);
  assert.ok(!/report\/context usam \.omp\/state|quality(?:report|context)["']?\s*:\s*["']?\.omp\/state/.test(text),
    label + ' ainda recomenda o padrão legado');
}

test('Documenta uso, operação, recuperação e protocolo reproduzível de aceite em computador e Android', () => {
  const trial = read('docs/monitor-ensaio.md');
  const overview = read('plugins/fabrica-monitor/OVERVIEW.md');
  protocol(trial);

  for (const path of ['README.md', 'README.en.md']) {
    const intro = read(path);
    const sections = intro.split(/\n\s*\n/).filter(p => /\bmonitor\b/.test(p)).join(' ');
    check(path, sections, /\]\((?:\.\/)?docs\/monitor\.md(?:#[^)]*)?\)/, /paseo/, /android/,
      /computador|desktop|windows|computer/, /opcional|optional|opt.in|adesao/,
      /leitura|observ|read.only|acompanha|follow|track|view/,
      /custo|cost|credito|credit|token|modelo|model|agente|agent|provedor|provider/,
      /pendente|pending|em validacao|under test|experimental|ensaio|avaliacao|awaiting|unverified/);
  }

  const install = read('docs/installation.md');
  const recovery = read('docs/recovery.md');
  const paseo = read('docs/paseo.md');
  const cli = read('docs/cli.md');
  const architecture = read('docs/arquitetura.md');
  const ship = read('ship/SKILL.md');
  const policy = read('tdd-orchestrator/references/quality-policy.md');
  const plan = read('docs/propostas/operacao-014/plan.md');

  check('Catálogo', read('docs/catalogo.md'), /monitor/, /monitor\.md/, /opcional|adesao/, /custo|agente|modelo|credito/);
  check('Arquitetura', architecture, /monitor/, /host/, /capacidade|autorizacao|acesso/,
    /leitura/, /\.factory-install/, /\.factory\/runs/);
  check('Paseo', paseo, /todos os projetos/, /selo/, /processo/, /agentes/, /tempo/, /selecao|voltar|retorno/);
  check('Métricas', read('docs/metrics.md'), /monitor/, /cobertura|parcial/, /esforco/,
    /espera/, /mediana/, /cinco|5\b/, /replay|reproducao/);
  check('Estado da entrega', read('ROADMAP.md'), /monitor.{0,500}(?:pendent|ensaio|validacao|aceite|andamento)/);
  check('Plugin', overview, /monitor/, /paseo/, /host/, /leitura/, /android/, /instal/, /monitor\.md/);
  check('Acesso ao protocolo', [overview, paseo, cli, install].join(' '), /\]\((?:\.\.?\/|docs\/)*monitor-ensaio\.md(?:#[^)]*)?\)/);

  for (const [label, text] of Object.entries({ install, recovery, paseo, trial })) {
    check(label, text, /monitor/, /host/, /global|pluginsenabled/, /individual|adesao|aceitar o monitor/,
      /android/, /permitir neste dispositivo/, /recus|negar|nao aceitar|nao autorizar/);
  }

  assert.ok(/^\s*node install\.mjs --dest \S+[ \t]*$/m.test(install), 'Exemplo de instalação simples');
  check('Instalação, verificação e retorno', install,
    /node install\.mjs --dest \S+ --check\b/, /node install\.mjs --dest \S+ --rollback\b/,
    /atualiza/, /automacao|nao interativ|sem terminal/, /ligar plugins/, /instalar/);
  check('CLI do instalador', cli, /install\.mjs/, /--check/, /--rollback/, /stdout/, /stderr/, /drift/,
    /cliente/, /primeira (?:leitura|consulta|abertura)|unverified/);
  check('Recuperação', recovery, /--rollback/, /manifest/, /backup/, /interromp|retom/,
    /preserv/, /registro/, /origem/, /recibo/, /individual/, /inventario|lista geral/,
    /reconcili|antes de repetir|antes de tentar/, /chave|suporte global/);

  const operations = [install, recovery, architecture, cli].join('\n');
  check('Migração sem escrita legada', operations,
    /(?:sem|nao|dispensa).{0,85}\.omp\b|\.omp.{0,90}(?:nao e necess|dispens|nao e exig)/,
    /(?:nao|sem).{0,90}(?:escrev|grav|alter|modific|migr|toc|apag).{0,80}\.omp|\.omp.{0,90}(?:intact|somente leitura|sem escrita|nao (?:alter|grav|escrev))/,
    /\.factory\/runs\//, /\.factory-install\//, /transactions\b/, /manifest\.json/, /backups/, /monitor\//,
    /hooks?.{0,130}raiz|raiz.{0,130}hooks?/, /externos?.{0,140}pai|pai.{0,140}externos?/);
  check('Exemplo de plano', [cli, ship].join('\n'),
    /(?:^|\/)ship\.mjs plan .{0,100}--target\b/, /planned/, /not_executed|sem executar|nao executa/);
  quality('Ship', ship);
  quality('CLI', cli);
  check('Seleção e proteção do índice', ship,
    /setup/, /qualitypolicyversion/, /qualityreport/, /qualitycontext/, /\.factory-install/, /rastread|ls-files/,
    /contexto.{0,100}(?:isolad|sozinho|personaliz|desconhecid)|\.omp\/approved\.json/);
  check('Reconferência da origem', [install, recovery, cli].join(' '),
    /(?:consulta|listagem|origem|registro) individual|plugin ls fabrica-monitor/,
    /diverg|conflit|alhei|outra pasta/, /restored/, /removed/, /preserved/);
  check('Política de qualidade', policy, /\.factory-install/, /\.factory\/runs/, /\.omp\b/, /legad|compatibilidade/);
  check('Mapa documental do complemento', plan.split('plan.documentation').at(-1),
    /ship\/skill\.md/, /quality-policy\.md/, /docs\/cli\.md/, /docs\/installation\.md/, /docs\/recovery\.md/);
});
