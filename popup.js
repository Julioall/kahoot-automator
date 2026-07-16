/* global XLSX */
'use strict';

const fileInput = document.getElementById('fileInput');
const startButton = document.getElementById('startButton');
const pageStatus = document.getElementById('pageStatus');
const fileSummary = document.getElementById('fileSummary');
const questionCount = document.getElementById('questionCount');
const validationMessage = document.getElementById('validationMessage');
const previewBody = document.getElementById('previewBody');
const overwriteCurrent = document.getElementById('overwriteCurrent');
const message = document.getElementById('message');

let parsedQuestions = [];
let pageReady = false;

const HEADER_ALIASES = {
  pergunta: ['pergunta', 'questao', 'questão', 'enunciado', 'question'],
  opcao1: ['opcao1', 'opção1', 'alternativa1', 'resposta1', 'option1', 'a'],
  opcao2: ['opcao2', 'opção2', 'alternativa2', 'resposta2', 'option2', 'b'],
  opcao3: ['opcao3', 'opção3', 'alternativa3', 'resposta3', 'option3', 'c'],
  opcao4: ['opcao4', 'opção4', 'alternativa4', 'resposta4', 'option4', 'd'],
  correta: ['correta', 'correto', 'respostacorreta', 'alternativacorreta', 'correct', 'gabarito']
};

function normalize(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function text(value) {
  return String(value ?? '').trim();
}

function resolveHeaderIndexes(headerRow) {
  const normalized = headerRow.map(normalize);
  const indexes = {};

  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    const accepted = aliases.map(normalize);
    indexes[field] = normalized.findIndex((value) => accepted.includes(value));
  }

  return indexes;
}

function resolveCorrectIndex(rawValue, options) {
  const raw = text(rawValue);
  const normalized = normalize(raw);
  const directMap = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: 1, c: 2, d: 3 };

  if (Object.prototype.hasOwnProperty.call(directMap, normalized)) {
    return directMap[normalized];
  }

  const optionIndex = options.findIndex((option) => normalize(option) === normalized);
  return optionIndex >= 0 ? optionIndex : -1;
}

function parseRows(rows) {
  if (!Array.isArray(rows) || rows.length < 2) {
    throw new Error('O arquivo deve conter uma linha de cabeçalho e pelo menos uma pergunta.');
  }

  const indexes = resolveHeaderIndexes(rows[0]);
  const missing = Object.entries(indexes)
    .filter(([, index]) => index < 0)
    .map(([field]) => field);

  if (missing.length) {
    throw new Error(`Colunas não encontradas: ${missing.join(', ')}.`);
  }

  const questions = [];
  const errors = [];

  rows.slice(1).forEach((row, rowOffset) => {
    const sheetRow = rowOffset + 2;
    if (!row || row.every((cell) => text(cell) === '')) return;

    const question = text(row[indexes.pergunta]);
    const options = [
      text(row[indexes.opcao1]),
      text(row[indexes.opcao2]),
      text(row[indexes.opcao3]),
      text(row[indexes.opcao4])
    ];
    const correctIndex = resolveCorrectIndex(row[indexes.correta], options);

    if (!question) errors.push(`Linha ${sheetRow}: pergunta vazia.`);
    options.forEach((option, optionIndex) => {
      if (!option) errors.push(`Linha ${sheetRow}: opção ${optionIndex + 1} vazia.`);
    });
    if (correctIndex < 0) {
      errors.push(`Linha ${sheetRow}: valor da coluna correta deve ser 1–4, A–D ou o texto exato da alternativa.`);
    }

    if (question && options.every(Boolean) && correctIndex >= 0) {
      questions.push({ question, options, correctIndex, sourceRow: sheetRow });
    }
  });

  return { questions, errors };
}

async function parseFile(file) {
  const extension = file.name.split('.').pop()?.toLowerCase();
  const workbook = extension === 'csv'
    ? XLSX.read(await file.text(), { type: 'string', raw: false })
    : XLSX.read(await file.arrayBuffer(), { type: 'array', raw: false });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) throw new Error('Nenhuma planilha foi encontrada no arquivo.');

  const rows = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheetName], {
    header: 1,
    defval: '',
    raw: false,
    blankrows: false
  });
  return parseRows(rows);
}

function renderPreview(result) {
  parsedQuestions = result.questions;
  fileSummary.classList.remove('hidden');
  questionCount.textContent = String(result.questions.length);
  previewBody.textContent = '';

  result.questions.slice(0, 8).forEach((item, index) => {
    const tr = document.createElement('tr');
    const correctLabel = `${String.fromCharCode(65 + item.correctIndex)} — ${item.options[item.correctIndex]}`;
    tr.innerHTML = `<td>${index + 1}</td><td></td><td></td>`;
    tr.children[1].textContent = item.question;
    tr.children[2].textContent = correctLabel;
    previewBody.appendChild(tr);
  });

  if (result.errors.length) {
    validationMessage.className = 'validation error';
    validationMessage.textContent = `${result.errors.length} problema(s): ${result.errors.slice(0, 3).join(' ')}`;
  } else {
    validationMessage.className = 'validation ok';
    validationMessage.textContent = 'Arquivo validado.';
  }

  startButton.disabled = !(pageReady && parsedQuestions.length > 0 && result.errors.length === 0);
}

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new Error('Não foi possível identificar a guia ativa.');
  return tab;
}

async function sendToPage(payload) {
  const tab = await activeTab();
  try {
    return await chrome.tabs.sendMessage(tab.id, payload);
  } catch (error) {
    const messageText = String(error?.message || error);
    const noReceiver = messageText.includes('Receiving end does not exist')
      || messageText.includes('Could not establish connection');
    if (!noReceiver) throw error;

    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js']
    });
    await new Promise((resolve) => setTimeout(resolve, 120));
    return chrome.tabs.sendMessage(tab.id, payload);
  }
}

async function checkPage() {
  pageStatus.className = 'status status-neutral';
  pageStatus.textContent = 'Verificando o editor do Kahoot…';
  pageReady = false;
  startButton.disabled = true;
  message.textContent = '';

  try {
    const tab = await activeTab();
    if (!tab.url?.startsWith('https://create.kahoot.it/')) {
      throw new Error('Abra o editor de criação do Kahoot nesta guia.');
    }
    const response = await sendToPage({ type: 'CHECK_PAGE' });
    if (!response?.ok) throw new Error(response?.error || 'A página não está pronta.');

    pageReady = response.ready;
    if (!pageReady) {
      const missing = response.missing?.join(', ') || 'campos do editor';
      throw new Error(`Editor incompleto. Elementos ausentes: ${missing}.`);
    }

    pageStatus.className = 'status status-ok';
    pageStatus.textContent = `Editor detectado. ${response.questionCount} pergunta(s) atual(is).`;
    startButton.disabled = parsedQuestions.length === 0;
  } catch (error) {
    pageStatus.className = 'status status-error';
    pageStatus.textContent = error.message;
  }
}

fileInput.addEventListener('change', async () => {
  message.textContent = '';
  parsedQuestions = [];
  startButton.disabled = true;
  fileSummary.classList.add('hidden');

  const [file] = fileInput.files;
  if (!file) return;

  try {
    const result = await parseFile(file);
    renderPreview(result);
  } catch (error) {
    message.textContent = error.message;
  }
});

overwriteCurrent.addEventListener('change', () => {
  chrome.storage.local.set({ overwriteCurrent: overwriteCurrent.checked });
});


startButton.addEventListener('click', async () => {
  message.textContent = '';
  startButton.disabled = true;

  try {
    if (!parsedQuestions.length) throw new Error('Selecione e valide um arquivo primeiro.');
    const response = await sendToPage({
      type: 'START_IMPORT',
      questions: parsedQuestions,
      overwriteCurrent: overwriteCurrent.checked
    });

    if (!response?.ok) throw new Error(response?.error || 'Não foi possível iniciar a importação.');
    window.close();
  } catch (error) {
    message.textContent = error.message;
    startButton.disabled = !(pageReady && parsedQuestions.length > 0);
  }
});

chrome.storage.local.get({ overwriteCurrent: true }, (settings) => {
  overwriteCurrent.checked = Boolean(settings.overwriteCurrent);
});

checkPage();
