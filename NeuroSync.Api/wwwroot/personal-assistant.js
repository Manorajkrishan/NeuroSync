/* Local-only assistant tools. No network calls or persistent storage. */
(function(root) {
  'use strict';
  function parseCommand(input) {
    const text = String(input || '').trim();
    if (/^\/tasks$/i.test(text)) return { kind: 'tasks' };
    if (/^\/(?:calm|ground)$/i.test(text)) return { kind: 'calm' };
    if (/^\/(?:stop|cancel-timer)$/i.test(text)) return { kind: 'stop' };
    let m = /^\/task\s+(.+)$/i.exec(text);
    if (m) return m[1].trim().length <= 200 ? { kind: 'task', title: m[1].trim() } : { kind: 'error', message: 'Task must be 200 characters or fewer.' };
    m = /^(?:\/timer\s+|set (?:a )?(?:focus )?timer (?:for )?)(\d{1,4})\s*(?:minutes?|mins?|m)?[.!]?$/i.exec(text);
    if (m) {
      const minutes = Number(m[1]);
      return minutes >= 1 && minutes <= 180 ? { kind: 'timer', minutes } : { kind: 'error', message: 'Choose 1 to 180 minutes.' };
    }
    if (/^\/(?:task|timer)\b/i.test(text)) return { kind: 'error', message: 'Use /task Buy groceries or /timer 25.' };
    return null;
  }

  const grounding = [
    'Notice five things you can see around you.',
    'Notice four things you can feel, such as your feet on the floor.',
    'Notice three sounds you can hear.',
    'Notice two things you can smell, or think of two familiar scents.',
    'Notice one thing you can taste, or take a sip of water if available.',
    'Check in with yourself. You can stop here, talk about what happened, or choose a small next step.'
  ];
  function mount(panel, options) {
    const $ = id => panel.querySelector('#' + id);
    let tasks = [], deadline = null, ticker = null, step = -1, lastReply = '';
    const timer = $('assistantTimerDisplay'), status = $('assistantStatus'), list = $('assistantTaskList');
    const announce = message => { status.textContent = message; };
    function drawTasks() {
      list.replaceChildren();
      tasks.forEach((task, i) => {
        const li = document.createElement('li');
        const label = document.createElement('label');
        const check = document.createElement('input');
        check.type = 'checkbox'; check.checked = task.done;
        check.addEventListener('change', () => { task.done = check.checked; label.classList.toggle('done', task.done); });
        label.append(check, document.createTextNode(' ' + task.title));
        label.classList.toggle('done', task.done);
        const remove = document.createElement('button');
        remove.type = 'button'; remove.className = 'secondary'; remove.textContent = 'Remove';
        remove.setAttribute('aria-label', 'Remove ' + task.title);
        remove.onclick = () => { tasks.splice(i, 1); drawTasks(); };
        li.append(label, remove); list.append(li);
      });
      if (!tasks.length) { const li = document.createElement('li'); li.textContent = 'No tasks yet.'; list.append(li); }
    }
    function addTask(title) {
      title = String(title || '').trim();
      if (!title || title.length > 200) return 'Enter a task of 1–200 characters.';
      if (tasks.length >= 50) return 'Task list is full (50 tasks). Remove one first.';
      tasks.push({ title, done: false }); drawTasks();
      return 'Added to your task list for this open page.';
    }
    function stopTimer() {
      if (ticker !== null) clearInterval(ticker);
      ticker = null; deadline = null; timer.textContent = '00:00';
    }
    function updateTimer() {
      if (deadline === null) return;
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      timer.textContent = String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0');
      if (!left) {
        stopTimer(); announce('Timer finished. Take a break if you want.');
      }
    }
    function startTimer(minutes) {
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180) return 'Choose 1 to 180 minutes.';
      if (deadline !== null) return 'A timer is already running. Stop it before starting another.';
      deadline = Date.now() + minutes * 60000;
      updateTimer(); ticker = setInterval(updateTimer, 250);
      return 'Started a ' + minutes + '-minute timer in this page. Keep the page open.';
    }
    function renderGrounding() {
      $('assistantGroundingText').textContent = step < 0 ? 'Optional sensory grounding. Stop whenever you want.' : grounding[step];
      $('assistantGroundNext').hidden = step < 0 || step === grounding.length - 1;
      $('assistantGroundStop').hidden = step < 0;
    }
    function startGrounding() { step = 0; renderGrounding(); return 'Grounding is ready. Follow the steps at your own pace.'; }
    function run(input) {
      const command = parseCommand(input);
      if (!command) return null;
      panel.open = true;
      let message;
      switch (command.kind) {
        case 'task': message = addTask(command.title); break;
        case 'tasks': message = tasks.length ? 'Your task list is open (' + tasks.filter(t => !t.done).length + ' remaining).' : 'Your task list is empty.'; break;
        case 'timer': message = startTimer(command.minutes); break;
        case 'stop': stopTimer(); message = 'Timer stopped.'; break;
        case 'calm': message = startGrounding(); break;
        default: message = command.message;
      }
      announce(message); return message;
    }
    $('assistantTaskAdd').onclick = () => { const title = $('assistantTaskInput').value; const result = addTask(title); announce(result); if (result.startsWith('Added')) $('assistantTaskInput').value = ''; };
    $('assistantTaskInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('assistantTaskAdd').click(); } });
    $('assistantTimerStart').onclick = () => announce(startTimer(Number($('assistantMinutes').value)));
    $('assistantTimerStop').onclick = () => { stopTimer(); announce('Timer stopped.'); };
    $('assistantGroundStart').onclick = () => announce(startGrounding());
    $('assistantGroundNext').onclick = () => { if (step >= 0 && step < grounding.length - 1) { step++; renderGrounding(); } };
    $('assistantGroundStop').onclick = () => { step = -1; renderGrounding(); announce('Grounding stopped.'); };
    const voice = $('assistantSpeak'), stopVoice = $('assistantStopSpeech');
    const supported = 'speechSynthesis' in root && 'SpeechSynthesisUtterance' in root;
    voice.disabled = true; stopVoice.disabled = !supported;
    voice.onclick = () => {
      if (!supported || !lastReply) return;
      // Use only a voice that the browser reports as local. No remote voice fallback.
      const local = root.speechSynthesis.getVoices().find(v => v.localService && /^en[-_]/i.test(v.lang));
      if (!local) { announce('No local English voice is available on this device.'); return; }
      root.speechSynthesis.cancel();
      const utterance = new root.SpeechSynthesisUtterance(lastReply);
      utterance.voice = local; utterance.lang = local.lang;
      root.speechSynthesis.speak(utterance);
    };
    stopVoice.onclick = () => { if (supported) root.speechSynthesis.cancel(); };
    function reset() {
      tasks = []; drawTasks(); stopTimer(); step = -1; renderGrounding();
      lastReply = ''; voice.disabled = true; $('assistantTaskInput').value = '';
      if (supported) root.speechSynthesis.cancel(); announce('');
    }
    drawTasks(); renderGrounding();
    return { run, reset, setReply(text) { lastReply = String(text || ''); voice.disabled = !supported || !lastReply; } };
  }
  const api = { parseCommand, mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NeuroSyncAssistant = api;
})(typeof window !== 'undefined' ? window : globalThis);
