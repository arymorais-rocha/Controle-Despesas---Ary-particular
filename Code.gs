/**
 * Minhas Despesas — backend na planilha Google (Apps Script)
 *
 * Como instalar (uma vez só):
 *  1. Crie uma planilha nova no Google Sheets (ex.: "Minhas Despesas").
 *  2. Menu Extensões > Apps Script. Apague o que vier escrito e cole este arquivo inteiro.
 *  3. Salve, escolha a função "configurar" lá em cima e clique em Executar.
 *     O Google vai pedir autorização (planilha + Drive, por causa dos anexos): autorize.
 *  4. Implantar > Nova implantação > tipo "App da Web":
 *       Executar como: Eu  ·  Quem pode acessar: Qualquer pessoa
 *     Copie a URL que termina em /exec e cole no index.html (APPS_SCRIPT_URL).
 *
 * Se um dia mudar este código, use Implantar > Gerenciar implantações > editar (lápis)
 * > Versão: "Nova versão". Assim a URL continua a mesma.
 */

// Tem que ser IGUAL ao ACCESS_TOKEN do index.html.
const ACCESS_TOKEN = 'sZpEmdFzNJh4XyUpLNLHIGjMItRVKmh1';
// Pasta do Google Drive onde os anexos (boletos, notas) ficam guardados.
const PASTA_ANEXOS = 'Minhas Despesas - Anexos';
const VERSAO = 1;

// Uma aba por tipo de dado. As colunas são localizadas pelo nome na linha 1,
// então dá pra mudar a ordem ou acrescentar colunas suas na planilha sem quebrar nada.
const ABAS = {
  contas: {
    nome: 'Despesas',
    colunas: ['id', 'fornecedor', 'valor', 'plano', 'tipo', 'vencimento', 'pagamento', 'obsPagamento', 'comentario', 'fixa', 'anexo'],
    texto: ['id', 'vencimento', 'pagamento'],
  },
  planos: {
    nome: 'Planos',
    colunas: ['id', 'label', 'color'],
    texto: ['id'],
  },
  fixasIgnoradas: {
    nome: 'FixasIgnoradas',
    colunas: ['id', 'chave', 'mes'],
    texto: ['id', 'mes'],
  },
};

const PLANOS_PADRAO = [
  { id: 'casa', label: 'Casa', color: '#3F6B8A' },
  { id: 'carro', label: 'Carro', color: '#8A5A34' },
  { id: 'pessoal-saude', label: 'Pessoal / Saúde', color: '#2F8F5B' },
  { id: 'lazer-assinaturas', label: 'Lazer / Assinaturas', color: '#6B4A63' },
];

// Rode uma vez pelo editor: cria as abas e pede as autorizações.
function configurar() {
  Object.keys(ABAS).forEach(aba);
  pastaAnexos();
  Logger.log('Pronto! Agora faça a implantação como App da Web.');
}

function doGet(e) {
  const token = e && e.parameter ? e.parameter.token : '';
  if (token !== ACCESS_TOKEN) return json({ ok: false, error: 'Acesso não autorizado' });
  return json(tudo());
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return json({ ok: false, error: 'Requisição inválida' });
  }
  if (!body || body.token !== ACCESS_TOKEN) return json({ ok: false, error: 'Acesso não autorizado' });

  // trava: dois aparelhos salvando ao mesmo tempo não se atropelam
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
  } catch (err) {
    return json({ ok: false, error: 'Planilha ocupada, tente de novo' });
  }
  try {
    if (body.action === 'sync') {
      salvar('contas', body.contas, body.deletedIds);
      salvar('planos', body.planos, body.deletedPlanoIds);
      salvar('fixasIgnoradas', body.fixasIgnoradas, body.deletedFixasIgnoradasIds);
      SpreadsheetApp.flush();
    }
    return json(tudo());
  } catch (err) {
    return json({ ok: false, error: String((err && err.message) || err) });
  } finally {
    lock.releaseLock();
  }
}

function tudo() {
  return {
    ok: true,
    versao: VERSAO,
    contas: ler('contas'),
    planos: ler('planos'),
    fixasIgnoradas: ler('fixasIgnoradas'),
  };
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Devolve a aba, criando com cabeçalho (e os planos padrão) se ainda não existir.
function aba(tipo) {
  const cfg = ABAS[tipo];
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(cfg.nome);
  if (!sh) {
    sh = ss.insertSheet(cfg.nome);
    sh.getRange(1, 1, 1, cfg.colunas.length).setValues([cfg.colunas]).setFontWeight('bold');
    sh.setFrozenRows(1);
    cfg.texto.forEach(function (c) {
      sh.getRange(2, cfg.colunas.indexOf(c) + 1, sh.getMaxRows() - 1, 1).setNumberFormat('@');
    });
    if (tipo === 'planos') {
      sh.getRange(2, 1, PLANOS_PADRAO.length, 3).setValues(PLANOS_PADRAO.map(function (p) { return [p.id, p.label, p.color]; }));
    }
  }
  return sh;
}

function cabecalho(sh, cfg) {
  const larg = Math.max(sh.getLastColumn(), 1);
  const head = sh.getRange(1, 1, 1, larg).getValues()[0].map(function (h) { return String(h).trim(); });
  while (head.length && head[head.length - 1] === '') head.pop();
  cfg.colunas.forEach(function (c) {
    if (head.indexOf(c) < 0) {
      head.push(c);
      sh.getRange(1, head.length).setValue(c).setFontWeight('bold');
    }
  });
  return head;
}

function ler(tipo) {
  const cfg = ABAS[tipo];
  const sh = aba(tipo);
  const head = cabecalho(sh, cfg);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const vals = sh.getRange(2, 1, last - 1, head.length).getValues();
  const tz = Session.getScriptTimeZone();
  const idCol = head.indexOf('id');
  return vals
    .filter(function (r) { return String(r[idCol] || '').trim() !== ''; })
    .map(function (r) {
      const o = {};
      cfg.colunas.forEach(function (c) {
        let v = r[head.indexOf(c)];
        if (v instanceof Date) v = Utilities.formatDate(v, tz, c === 'mes' ? 'yyyy-MM' : 'yyyy-MM-dd');
        if (c === 'valor') {
          v = typeof v === 'number' ? v : (parseFloat(String(v).replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.')) || 0);
        } else if (c === 'fixa') {
          v = v === true || /^(true|sim|1|x)$/i.test(String(v).trim());
        } else {
          v = v == null ? '' : String(v).trim();
        }
        o[c] = v;
      });
      return o;
    });
}

// Grava os itens novos/alterados e apaga os ids pedidos, reescrevendo o bloco de dados de uma vez.
function salvar(tipo, itens, idsExcluir) {
  itens = Array.isArray(itens) ? itens : [];
  idsExcluir = Array.isArray(idsExcluir) ? idsExcluir : [];
  if (!itens.length && !idsExcluir.length) return;

  const cfg = ABAS[tipo];
  const sh = aba(tipo);
  const head = cabecalho(sh, cfg);
  const idCol = head.indexOf('id');
  const last = sh.getLastRow();
  const linhas = last >= 2 ? sh.getRange(2, 1, last - 1, head.length).getValues() : [];

  const excluir = {};
  idsExcluir.forEach(function (id) { excluir[String(id)] = true; });
  const novas = linhas.filter(function (r) { return !excluir[String(r[idCol])]; });
  const pos = {};
  novas.forEach(function (r, i) { pos[String(r[idCol])] = i; });

  itens.forEach(function (item) {
    if (!item || !item.id) return;
    if (tipo === 'contas' && item.anexoBase64) item.anexo = salvarAnexo(item);
    const id = String(item.id);
    const existe = Object.prototype.hasOwnProperty.call(pos, id);
    const linha = existe ? novas[pos[id]].slice() : head.map(function () { return ''; });
    cfg.colunas.forEach(function (c) {
      if (!(c in item)) return;
      let v = item[c];
      if (v == null) v = '';
      if (c === 'fixa') v = !!v;
      if (c === 'valor') v = Number(v) || 0;
      linha[head.indexOf(c)] = v;
    });
    if (existe) novas[pos[id]] = linha;
    else { pos[id] = novas.length; novas.push(linha); }
  });

  if (last >= 2) sh.getRange(2, 1, last - 1, head.length).clearContent();
  if (novas.length) {
    cfg.texto.forEach(function (c) {
      sh.getRange(2, head.indexOf(c) + 1, novas.length, 1).setNumberFormat('@');
    });
    if (tipo === 'contas') sh.getRange(2, head.indexOf('valor') + 1, novas.length, 1).setNumberFormat('#,##0.00');
    sh.getRange(2, 1, novas.length, head.length).setValues(novas);
  }
}

function pastaAnexos() {
  const it = DriveApp.getFoldersByName(PASTA_ANEXOS);
  return it.hasNext() ? it.next() : DriveApp.createFolder(PASTA_ANEXOS);
}

function salvarAnexo(item) {
  const nome = [item.vencimento || '', item.fornecedor || '', item.anexoNome || 'anexo'].filter(String).join(' - ');
  const blob = Utilities.newBlob(Utilities.base64Decode(item.anexoBase64), item.anexoMimeType || 'application/octet-stream', nome);
  return pastaAnexos().createFile(blob).getUrl();
}
