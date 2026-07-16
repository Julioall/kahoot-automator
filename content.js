'use strict';

(() => {
  if (window.__kahootCsvAutomatorLoaded) return;
  window.__kahootCsvAutomatorLoaded = true;

  const SELECTORS = {
    questionTitle: '[data-functional-selector="question-title__input"]',
    answerCards: '[data-functional-selector="question-answer"]',
    answerInput: '[data-functional-selector="question-answer__input"]',
    correctToggle: '[data-functional-selector="question-answer__toggle-button"]',
    sidebarBlock: '[data-functional-selector="sidebar-block"]',
    addQuestion: '[data-functional-selector="add-question-button"]'
  };

  let running = false;
  let cancelled = false;
  let overlay = null;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function isVisible(element) {
    if (!element) return false;
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return style.visibility !== 'hidden'
      && style.display !== 'none'
      && rect.width > 0
      && rect.height > 0;
  }

  async function waitFor(selectorOrGetter, options = {}) {
    const timeout = options.timeout ?? 10000;
    const interval = options.interval ?? 120;
    const description = options.description ?? String(selectorOrGetter);
    const started = Date.now();

    while (Date.now() - started < timeout) {
      if (cancelled) throw new Error('Importação cancelada.');
      const value = typeof selectorOrGetter === 'function'
        ? selectorOrGetter()
        : document.querySelector(selectorOrGetter);
      if (value) return value;
      await sleep(interval);
    }

    throw new Error(`Tempo esgotado ao aguardar: ${description}.`);
  }

  function normalizeText(value) {
    return String(value ?? '').replace(/\s+/g, ' ').trim();
  }

  function editorText(element) {
    return normalizeText(element?.innerText || element?.textContent || '');
  }

  function selectEditorContents(element) {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(element);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function insertTextOnce(element, value) {
    if (!element) throw new Error('Campo editável não encontrado.');

    const desired = String(value);
    element.scrollIntoView({ block: 'center', inline: 'nearest' });
    element.focus({ preventScroll: true });
    selectEditorContents(element);

    // execCommand dispara o evento de entrada que o editor Lexical espera.
    // Não disparamos beforeinput/input manualmente, porque isso fazia o
    // Kahoot processar o mesmo texto mais de uma vez.
    let inserted = false;
    try {
      inserted = document.execCommand('insertText', false, desired);
    } catch (_) {
      inserted = false;
    }

    if (!inserted) {
      throw new Error('O navegador não conseguiu inserir texto no editor do Kahoot.');
    }

    element.blur();
  }

  function currentQuestionCount() {
    return document.querySelectorAll(SELECTORS.sidebarBlock).length;
  }

  function currentQuestionIsBlank() {
    const title = document.querySelector(SELECTORS.questionTitle);
    const inputs = [...document.querySelectorAll(SELECTORS.answerInput)].slice(0, 4);
    return editorText(title) === '' && inputs.length === 4 && inputs.every((input) => editorText(input) === '');
  }

  function pageDiagnostics() {
    const missing = [];
    if (!document.querySelector(SELECTORS.questionTitle)) missing.push('título da pergunta');
    if (document.querySelectorAll(SELECTORS.answerCards).length < 4) missing.push('quatro respostas');
    if (document.querySelectorAll(SELECTORS.correctToggle).length < 4) missing.push('seleção da correta');
    if (!document.querySelector(SELECTORS.sidebarBlock)) missing.push('lista de perguntas');
    if (!document.querySelector(SELECTORS.addQuestion)) missing.push('botão Adicionar');

    return {
      ready: missing.length === 0,
      missing,
      questionCount: currentQuestionCount(),
      currentBlank: currentQuestionIsBlank()
    };
  }

  function createOverlay(total) {
    document.getElementById('__kahootCsvAutomatorOverlay')?.remove();

    const root = document.createElement('div');
    root.id = '__kahootCsvAutomatorOverlay';
    root.style.cssText = [
      'position:fixed',
      'right:18px',
      'top:72px',
      'width:320px',
      'z-index:2147483647',
      'font-family:Inter,Arial,sans-serif',
      'background:#fff',
      'color:#25232a',
      'border:1px solid #c8c3cf',
      'border-radius:12px',
      'box-shadow:0 10px 30px rgba(0,0,0,.22)',
      'padding:14px'
    ].join(';');

    root.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px">
        <strong style="font-size:14px;color:#46178f">Importando perguntas</strong>
        <span data-role="count" style="font-size:12px;font-weight:700">0/${total}</span>
      </div>
      <div style="height:8px;background:#ece9f1;border-radius:99px;overflow:hidden;margin-bottom:10px">
        <div data-role="bar" style="height:100%;width:0;background:#46178f;transition:width .2s ease"></div>
      </div>
      <div data-role="status" style="font-size:12px;line-height:1.4;min-height:34px;color:#55515e">Preparando…</div>
      <button data-role="cancel" type="button" style="margin-top:10px;width:100%;border:1px solid #a9a2b4;border-radius:8px;padding:8px;background:#fff;color:#46178f;font-weight:800;cursor:pointer">Cancelar</button>
    `;

    root.querySelector('[data-role="cancel"]').addEventListener('click', () => {
      cancelled = true;
      root.querySelector('[data-role="status"]').textContent = 'Cancelando após a etapa atual…';
    });

    document.documentElement.appendChild(root);
    overlay = root;
    return root;
  }

  function updateOverlay(current, total, status, state = 'running') {
    if (!overlay) return;
    const count = overlay.querySelector('[data-role="count"]');
    const bar = overlay.querySelector('[data-role="bar"]');
    const statusElement = overlay.querySelector('[data-role="status"]');
    const cancel = overlay.querySelector('[data-role="cancel"]');

    count.textContent = `${current}/${total}`;
    bar.style.width = `${Math.max(0, Math.min(100, (current / total) * 100))}%`;
    statusElement.textContent = status;

    if (state === 'success') {
      overlay.style.borderColor = '#75cba5';
      bar.style.background = '#067647';
      statusElement.style.color = '#067647';
      cancel.textContent = 'Fechar';
      cancel.onclick = () => overlay?.remove();
    } else if (state === 'error') {
      overlay.style.borderColor = '#ef9b93';
      bar.style.background = '#b42318';
      statusElement.style.color = '#b42318';
      cancel.textContent = 'Fechar';
      cancel.onclick = () => overlay?.remove();
    }
  }

  async function replaceEditorText(getElement, expected, label) {
    const normalizedExpected = normalizeText(expected);

    for (let attempt = 1; attempt <= 2; attempt += 1) {
      const element = await waitFor(getElement, {
        timeout: 8000,
        description: `campo de ${label}`
      });

      if (editorText(element) === normalizedExpected) return;

      insertTextOnce(element, expected);
      await sleep(350);

      const confirmed = await waitFor(() => {
        const current = getElement();
        return current && editorText(current) === normalizedExpected ? current : null;
      }, {
        timeout: 5000,
        interval: 120,
        description: `confirmação de ${label}`
      }).catch(() => null);

      if (confirmed) return;

      if (attempt === 1) {
        await sleep(300);
      }
    }

    const current = getElement();
    throw new Error(
      `Não foi possível confirmar ${label}. Conteúdo atual: "${editorText(current).slice(0, 120)}".`
    );
  }

  async function setCorrectAnswer(correctIndex) {
    const toggles = [...document.querySelectorAll(SELECTORS.correctToggle)].slice(0, 4);
    if (toggles.length < 4) throw new Error('Não foram encontradas quatro opções de resposta.');

    for (let index = 0; index < toggles.length; index += 1) {
      const toggle = toggles[index];
      const checked = toggle.getAttribute('aria-checked') === 'true';
      const shouldBeChecked = index === correctIndex;
      if (checked !== shouldBeChecked) {
        toggle.scrollIntoView({ block: 'center', inline: 'nearest' });
        toggle.click();
        await sleep(220);
      }
    }

    await waitFor(() => {
      const current = [...document.querySelectorAll(SELECTORS.correctToggle)].slice(0, 4);
      return current.length === 4 && current.every((toggle, index) =>
        (toggle.getAttribute('aria-checked') === 'true') === (index === correctIndex)
      );
    }, { timeout: 5000, description: 'marcação da resposta correta' });
  }

  async function fillCurrentQuestion(item) {
    await replaceEditorText(
      () => document.querySelector(SELECTORS.questionTitle),
      item.question,
      'pergunta'
    );

    for (let index = 0; index < 4; index += 1) {
      await replaceEditorText(
        () => {
          const cards = [...document.querySelectorAll(SELECTORS.answerCards)].slice(0, 4);
          return cards[index]?.querySelector(SELECTORS.answerInput) || null;
        },
        item.options[index],
        `opção ${index + 1}`
      );
    }

    await setCorrectAnswer(item.correctIndex);
    await sleep(500);
  }

  function getControlledPopup(addButton) {
    const controlledId = addButton?.getAttribute('aria-controls');
    const controlled = controlledId ? document.getElementById(controlledId) : null;
    if (isVisible(controlled)) return controlled;

    const visibleDialogs = [
      ...document.querySelectorAll('[role="dialog"], [data-radix-popper-content-wrapper]')
    ].filter(isVisible);

    return visibleDialogs.at(-1) || null;
  }

  function findQuizOption(root) {
    if (!root) return null;

    const candidates = [
      ...root.querySelectorAll('button, [role="button"], [data-functional-selector]')
    ].filter(isVisible);

    const byStableSelector = candidates.find((element) => {
      const selector = String(element.getAttribute('data-functional-selector') || '').toLowerCase();
      return selector.includes('quiz')
        && (selector.includes('question') || selector.includes('add') || selector.includes('create') || selector.includes('type'));
    });
    if (byStableSelector) return byStableSelector.closest('button, [role="button"]') || byStableSelector;

    const byText = candidates.find((element) => {
      const value = normalizeText(element.innerText || element.textContent || '').toLowerCase();
      return value === 'quiz' || value.startsWith('quiz ');
    });

    return byText ? (byText.closest('button, [role="button"]') || byText) : null;
  }

  async function createNewQuizQuestion() {
    const beforeCount = currentQuestionCount();
    const previousTitle = document.querySelector(SELECTORS.questionTitle);
    const addButton = await waitFor(() => {
      const button = document.querySelector(SELECTORS.addQuestion);
      return isVisible(button) ? button : null;
    }, { description: 'botão Adicionar' });

    addButton.scrollIntoView({ block: 'center', inline: 'nearest' });
    addButton.click();

    // Em algumas versões da interface o botão pode criar diretamente o quiz.
    await sleep(250);
    if (currentQuestionCount() > beforeCount) {
      await waitFor(() => document.querySelector(SELECTORS.questionTitle), {
        description: 'editor da nova pergunta'
      });
      return;
    }

    const popup = await waitFor(() => getControlledPopup(addButton), {
      timeout: 8000,
      description: 'menu para escolher o tipo da pergunta'
    });

    const quizOption = await waitFor(() => findQuizOption(popup), {
      timeout: 8000,
      description: 'opção Quiz'
    });

    quizOption.scrollIntoView({ block: 'center', inline: 'nearest' });
    quizOption.click();

    await waitFor(() => currentQuestionCount() > beforeCount, {
      timeout: 12000,
      description: 'criação do novo card de pergunta'
    });

    await waitFor(() => {
      const currentTitle = document.querySelector(SELECTORS.questionTitle);
      if (!currentTitle) return null;
      const activeChanged = currentTitle !== previousTitle;
      const blank = currentQuestionIsBlank();
      return activeChanged || blank ? currentTitle : null;
    }, {
      timeout: 10000,
      description: 'ativação do novo card de pergunta'
    });

    await sleep(500);
  }

  function validatePayload(questions) {
    if (!Array.isArray(questions) || questions.length === 0) {
      throw new Error('Nenhuma pergunta válida foi recebida.');
    }
    questions.forEach((item, index) => {
      if (!item?.question || !Array.isArray(item.options) || item.options.length !== 4) {
        throw new Error(`Pergunta ${index + 1} possui formato inválido.`);
      }
      if (!Number.isInteger(item.correctIndex) || item.correctIndex < 0 || item.correctIndex > 3) {
        throw new Error(`Pergunta ${index + 1} não possui resposta correta válida.`);
      }
    });
  }

  async function runImport(questions, overwriteCurrent) {
    validatePayload(questions);
    const diagnostics = pageDiagnostics();
    if (!diagnostics.ready) {
      throw new Error(`O editor não está pronto: ${diagnostics.missing.join(', ')}.`);
    }
    if (diagnostics.questionCount !== 1) {
      throw new Error('Inicie em um Kahoot novo com exatamente uma pergunta.');
    }
    if (!diagnostics.currentBlank && !overwriteCurrent) {
      throw new Error('A primeira pergunta já contém dados. Marque a opção para substituí-la ou abra um Kahoot novo.');
    }

    running = true;
    cancelled = false;
    createOverlay(questions.length);

    try {
      for (let index = 0; index < questions.length; index += 1) {
        if (cancelled) throw new Error('Importação cancelada.');

        if (index > 0) {
          updateOverlay(index, questions.length, `Criando um novo card para a pergunta ${index + 1}…`);
          await createNewQuizQuestion();
        }

        updateOverlay(index, questions.length, `Preenchendo a pergunta ${index + 1} de ${questions.length}…`);
        await fillCurrentQuestion(questions[index]);
        updateOverlay(index + 1, questions.length, `Pergunta ${index + 1} concluída.`);
      }

      updateOverlay(
        questions.length,
        questions.length,
        'Importação concluída. Revise as perguntas e clique em Salvar no Kahoot.',
        'success'
      );
    } catch (error) {
      updateOverlay(
        Math.min(currentQuestionCount(), questions.length),
        questions.length,
        error.message,
        'error'
      );
      throw error;
    } finally {
      running = false;
    }
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === 'CHECK_PAGE') {
      sendResponse({ ok: true, ...pageDiagnostics(), running });
      return false;
    }

    if (message?.type === 'START_IMPORT') {
      if (running) {
        sendResponse({ ok: false, error: 'Já existe uma importação em andamento.' });
        return false;
      }

      try {
        validatePayload(message.questions);
        const diagnostics = pageDiagnostics();
        if (!diagnostics.ready) throw new Error(`Editor incompleto: ${diagnostics.missing.join(', ')}.`);
        if (diagnostics.questionCount !== 1) throw new Error('Abra um Kahoot novo com exatamente uma pergunta.');
        if (!diagnostics.currentBlank && !message.overwriteCurrent) {
          throw new Error('A primeira pergunta atual não está vazia.');
        }

        sendResponse({ ok: true });
        runImport(message.questions, Boolean(message.overwriteCurrent)).catch((error) => {
          console.error('[Kahoot CSV Automator]', error);
        });
      } catch (error) {
        sendResponse({ ok: false, error: error.message });
      }
      return false;
    }

    return false;
  });
})();
