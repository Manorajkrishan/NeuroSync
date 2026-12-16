/* Explicit account-backed tasks. All writes follow a direct user action. */
(function(root) {
  'use strict';
  function mount(panel, api, getOwner) {
    const $ = id => panel.querySelector('#' + id);
    const list = $('savedTaskList'), status = $('savedTaskStatus'), input = $('savedTaskInput'), add = $('savedTaskAdd');
    let generation = 0, busy = false;
    function reset() { generation++; busy = false; list.replaceChildren(); input.value = ''; status.textContent = ''; add.disabled = false; panel.hidden = true; }
    function render(tasks) {
      list.replaceChildren();
      for (const task of tasks) {
        const li = document.createElement('li'), label = document.createElement('label'), check = document.createElement('input');
        check.type = 'checkbox'; check.checked = task.completed; label.classList.toggle('done', task.completed);
        label.append(check, document.createTextNode(' ' + task.title));
        const del = document.createElement('button'); del.type = 'button'; del.textContent = 'Remove'; del.className = 'secondary';
        del.setAttribute('aria-label','Remove ' + task.title);
        check.onchange = () => { const desired = check.checked; check.checked = task.completed; return change('PUT', task.id, {completed:desired}); };
        del.onclick = () => change('DELETE', task.id);
        li.append(label,del); list.append(li);
      }
      if (!tasks.length) { const li = document.createElement('li'); li.textContent = 'No saved tasks yet.'; list.append(li); }
    }
    function active(owner, g) { return !!owner && owner === getOwner() && g === generation; }
    async function load(owner = getOwner(), g = generation) {
      if (!active(owner,g)) return;
      const response = await api('/api/assistant/tasks');
      if (!response.ok) throw new Error('Saved tasks could not be loaded.');
      const data = await response.json();
      if (active(owner,g)) render(data);
    }
    async function change(method, id, body) {
      const owner = getOwner(), g = generation;
      if (!active(owner,g) || busy) return false;
      busy = true; add.disabled = true; status.textContent = 'Saving…';
      try {
        const response = await api('/api/assistant/tasks' + (id ? '/' + encodeURIComponent(id) : ''), {
          method, headers: {'Content-Type':'application/json'}, ...(body ? {body:JSON.stringify(body)} : {})
        });
        if (!response.ok) { const error = await response.json().catch(()=>({})); throw new Error(error.error || 'Task could not be saved.'); }
        if (!active(owner,g)) return false;
        await load(owner,g);
        if (active(owner,g)) status.textContent = 'Saved.';
        return active(owner,g);
      } catch(e) { if (active(owner,g)) status.textContent = e.message || 'Task request failed.'; return false; }
      finally { if(active(owner,g)) {busy=false;add.disabled=false;} }
    }
    let pendingCreate = null;
    async function create(title) {
      title = String(title || '').trim();
      if (!title || title.length > 200) { status.textContent = 'Enter a task of 1–200 characters.'; return false; }
      if (busy || !getOwner()) return false;
      if (!pendingCreate || pendingCreate.title !== title || pendingCreate.owner !== getOwner()) pendingCreate = {title, id:crypto.randomUUID(), owner:getOwner()};
      const ok = await change('POST',null,{title,id:pendingCreate.id});
      if (ok) pendingCreate = null;
      return ok;
    }
    add.onclick = async () => { if(await create(input.value)) input.value=''; };
    input.addEventListener('keydown',e=>{ if(e.key==='Enter'){e.preventDefault();add.click();} });
    $('savedTaskRefresh').onclick = () => load().catch(e=>{if(getOwner())status.textContent=e.message;});
    return { reset(){pendingCreate=null;reset();}, open(){panel.hidden=false;return load().catch(e=>{if(getOwner())status.textContent=e.message;});}, create };
  }
  root.NeuroSyncSavedTasks={mount};
})(window);
