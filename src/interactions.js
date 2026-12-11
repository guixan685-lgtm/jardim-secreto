const SAVE_KEY = 'para-mariana-adventure-v2';

const MISSIONS = [
  ['Conheça o jardim', 'Passe pelo portão e leia a placa de boas-vindas.'],
  ['Descubra a pista da fonte', 'A fonte guarda a primeira lembrança.'],
  ['Encontre a rosa dourada', 'Procure entre as roseiras por uma flor diferente.'],
  ['Explore o labirinto', 'Entre pelos caminhos de rosas e procure outros detalhes.'],
  ['Descubra a carta escondida', 'A margem do lago guarda uma mensagem.'],
  ['Encontre o caminho até o gazebo', 'O gazebo espera no fim do passeio.'],
  ['Descubra a surpresa final', 'Uma caixa de presente apareceu perto do altar.'],
  ['A aventura continua', 'O jardim permanece aberto para explorar.']
];

export function createInteractions(player, elements) {
  const { prompt, promptKey, message, messageText, storyStep, finale, finaleButton, letter, letterLabel, letterTitle, letterText, letterButton, reunion, onFinale, onUnlockGift, onUnlockGazebo, onProgress } = elements;
  let current = null, messageTimer = 0, storyOpen = false, endingSeen = false;
  let stage = 0, collected = new Set(), visited = new Set(), pendingLetter = null, endingPending = false;

  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (saved && saved.version === 2) {
      stage = Math.max(0, Math.min(7, Number(saved.stage) || 0));
      collected = new Set(Array.isArray(saved.collected) ? saved.collected : []);
      visited = new Set(Array.isArray(saved.visited) ? saved.visited : []);
      pendingLetter = saved.pendingLetter || null;
      endingPending = !!saved.endingPending;
      if(stage===0&&pendingLetter?.label?.includes('CONVITE'))pendingLetter=null;
      if(saved.position&&Number.isFinite(saved.position.x)&&Number.isFinite(saved.position.z))player.root.position.set(Math.max(-21.25,Math.min(21.25,saved.position.x)),0,Math.max(-16.25,Math.min(16.25,saved.position.z)));
      endingSeen = stage >= 7;
    }
  } catch { /* A blocked or malformed local save starts a fresh adventure. */ }

  const save = (notify = true) => {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 2, stage, collected: [...collected], visited: [...visited], position:{x:player.root.position.x,z:player.root.position.z}, pendingLetter, endingPending })); } catch { /* Play remains available when storage is disabled. */ }
    if(notify)onProgress?.(getJournal());
  };
  const getJournal = () => ({ stage, missions: MISSIONS.map(([name, description], index) => ({ name, description, done: index < stage, current: index === stage })), collected: [...collected], visited: [...visited], next: MISSIONS[stage]?.[0] || MISSIONS[7][0] });
  const updateObjective = () => { storyStep.textContent = stage < 7 ? `${MISSIONS[stage][0]} · ${MISSIONS[stage][1]}` : 'Jardim aberto para explorar'; };
  const setStage = next => { stage = Math.max(stage, next); updateObjective(); save(); };
  const renderLetterText = text => {
    letterText.replaceChildren();
    String(text).split(/\n\s*\n/).forEach((paragraph, index) => {
      if (index) letterText.append(document.createElement('br'), document.createElement('br'));
      for (const part of paragraph.split(/(\*\*.+?\*\*)/g)) {
        if (part.startsWith('**') && part.endsWith('**')) {
          const strong = document.createElement('strong'); strong.textContent = part.slice(2, -2); letterText.append(strong);
        } else letterText.append(document.createTextNode(part));
      }
    });
  };
  const show = text => {
    messageText.textContent = text;
    message.classList.add('visible');
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => message.classList.remove('visible'), 5200);
  };
  const openLetter = (label, title, text, persist = true) => {
    pendingLetter={label,title,text};
    letterLabel.textContent = label; letterTitle.textContent = title; renderLetterText(text);
    letter.classList.add('visible'); storyOpen = true; prompt.classList.remove('visible');
    if(persist)save(false);
  };
  const closeLetter = () => { letter.classList.remove('visible'); storyOpen = false; pendingLetter=null; save(false); };
  const closeFinale = () => { storyOpen = false; endingPending=false; finale.classList.remove('visible'); save(false); };
  const startStory = () => {
    updateObjective();
    if (stage === 0 && !visited.has('intro')) {
      visited.add('intro'); save();
      show('Mariana chegou ao jardim. Você pode explorar livremente; a placa no portão inicia a aventura.');
    }
    if (stage >= 5) onUnlockGazebo?.();
    if (stage >= 6) { onFinale?.(); onUnlockGift?.(); }
    if(endingPending){storyOpen=true;finale.classList.add('visible');return;}
    if(pendingLetter)openLetter(pendingLetter.label,pendingLetter.title,pendingLetter.text,false);
  };
  const finishStory = () => {
    endingSeen = true; setStage(7); endingPending=true;save(false);storyOpen = true; current = null;
    prompt.classList.remove('visible'); message.classList.remove('visible');
    finale.classList.add('visible');
  };

  const perform = () => {
    if (!current || storyOpen) return;
    const id = current.id;
    if (id === 'entry') {
      if (stage === 0) {
        visited.add(id); setStage(1);
        openLetter('DESCOBERTA 1 · ENTRADA', 'Um jardim feito para você', 'Mariana, finalmente você chegou.\n\nPor trás deste portão existe um pequeno mundo que nasceu de um pensamento muito especial: você.\n\nCada flor foi colocada aqui com carinho, cada caminho guarda uma surpresa e cada cantinho tem um pedacinho daquilo que eu gostaria de compartilhar com você.\n\nDizem que os jardins mais bonitos florescem quando recebem um pouco de amor. Talvez seja por isso que este lugar seja tão especial.\n\nAgora, deixe o mundo lá fora por alguns instantes, caminhe entre as rosas e permita-se descobrir cada detalhe.\n\n**Esta aventura foi criada para você. E a primeira surpresa espera por você junto à fonte.**');
      } else show('O portão continua aberto. Você pode passear pelo jardim à vontade.');
      return;
    }
    if (id === 'fountain') {
      if (stage < 1) { show('Leia a placa junto à entrada para começar a aventura.'); return; }
      if (stage === 1) {
        visited.add(id); setStage(2);
        openLetter('DESCOBERTA 2 · FONTE', 'Onde os desejos encontram as estrelas', 'Mariana, dizem que a água guarda os desejos de quem passa por ela. Hoje, entre tantos reflexos, um brilho dourado chamou sua atenção.\n\nTalvez seja apenas uma pequena magia deste jardim, ou talvez seja mais uma surpresa que preparei pensando em você.\n\nO brilho parece apontar para o labirinto de rosas. Entre tantas flores, existe uma que espera especialmente pela sua descoberta.\n\n**Próximo destino: o labirinto de rosas.**');
      } else if (!visited.has(id)) { visited.add(id); save(); show('A água corre tranquila. A pista já está anotada no diário.'); }
      else show('A fonte continua correndo ao centro do jardim.');
      return;
    }
    if (id === 'rose') {
      if (stage < 2) { show('A fonte indicou que há uma flor especial entre as roseiras.'); return; }
      if (!collected.has(id)) {
        collected.add(id); current.done = true; setStage(Math.max(stage, 3));
        openLetter('DESCOBERTA 3 · ROSA DOURADA', 'Uma flor que guarda um sentimento', 'Mariana, entre tantas rosas deste jardim, havia uma que era diferente de todas as outras. Uma rosa dourada, escondida à espera de ser encontrada por você.\n\nDizem que algumas coisas especiais não precisam ser as maiores ou mais brilhantes para terem valor. Basta o carinho com que são escolhidas. E foi exatamente assim com esta flor: pensei em você quando a escolhi.\n\nMas esta rosa não é o fim da surpresa. O labirinto ainda guarda pequenos segredos, e cada detalhe encontrado revela um pouquinho mais desta história.\n\n**Próximo destino: continue explorando o labirinto.**');
      } else show('A rosa dourada já está registrada no diário.');
      return;
    }
    if (id === 'maze') {
      if (stage < 3) { show('A rosa dourada é a primeira descoberta escondida entre as roseiras.'); return; }
      if (!visited.has(id)) {
        visited.add(id); setStage(4);
        openLetter('DESCOBERTA 4 · LABIRINTO', 'Entre caminhos e sentimentos', 'Mariana, dizem que todo jardim guarda caminhos que nem sempre são fáceis de encontrar. Neste labirinto, cada curva esconde um pequeno detalhe, e cada rosa parece fazer parte de algo que preparei com carinho para você.\n\nNão tenha pressa para encontrar a saída. Aproveite o caminho, descubra os cantinhos escondidos e lembre-se: algumas das melhores surpresas aparecem justamente quando nos permitimos explorar.\n\nQuando terminar sua descoberta, siga em direção ao lago. Há algo especial esperando por você perto da água.\n\n**Próximo destino: a margem do lago.**');
      } else show('Você já percorreu os caminhos do labirinto. O lago fica do outro lado do jardim.');
      return;
    }
    if (id === 'lake-letter') {
      if (stage < 4) { show('Explore o labirinto antes de procurar a carta na margem.'); return; }
      if (!collected.has(id)) {
        collected.add(id); current.done = true; setStage(5); onUnlockGazebo?.();
        openLetter('DESCOBERTA 5 · CARTA DO LAGO', 'Uma lembrança à margem', 'Mariana, se cada caminho deste jardim pudesse guardar uma lembrança, este lago certamente guardaria uma das mais bonitas: a de você chegando até aqui e descobrindo, aos poucos, cada detalhe que preparei.\n\nTalvez você ainda não perceba, mas cada etapa foi pensada para tornar este passeio diferente. Queria que, por alguns instantes, você pudesse sentir o carinho que existe por trás de cada escolha.\n\nObrigado por continuar explorando este pequeno mundo comigo. Ainda falta um lugar para conhecer, e deixei nele uma surpresa que significa muito para mim.\n\nSiga pela trilha de pedras. O gazebo está esperando por você.\n\n**Próximo destino: o gazebo.**');
      } else show('A carta encontrada já está guardada no diário.');
      return;
    }
    if (id === 'gazebo') {
      if (stage < 5) { show('Ainda há descobertas pelo jardim. O diário mostra o próximo objetivo.'); return; }
      if (stage === 5) {
        setStage(6); onFinale?.(); onUnlockGift?.();
        storyOpen = true; current = null; prompt.classList.remove('visible');
        reunion?.classList.add('visible');
        setTimeout(() => { reunion?.classList.remove('visible'); storyOpen = false; show('Uma caixa de presente apareceu perto do altar.'); }, 2400);
      } else if (!endingSeen) show('A caixa de presente está perto do altar.');
      else show('O gazebo continua aberto. Fique à vontade para continuar explorando.');
      return;
    }
    if (id === 'gift') { if (stage < 6) { show('A caixa ainda espera o momento certo.'); return; } finishStory(); return; }
    if (id.startsWith('bench')) {
      const sitting = player.toggleSit(current);
      show(sitting ? 'Uma pausa tranquila, com o jardim ao redor.' : 'Vamos continuar o passeio.');
      return;
    }
    if (['star-a','keepsake'].includes(id)) {
      if (collected.has(id)) return;
      collected.add(id); current.done = true; save(); show(`${current.name} foi adicionada ao diário.`); return;
    }
    show(current.message);
  };

  prompt.addEventListener('click', perform);
  elements.mobileButton.addEventListener('click', perform);
  letterButton.addEventListener('click', closeLetter);
  finaleButton.addEventListener('click', closeFinale);

  return {
    update(items, position, enabled) {
      if (!enabled || storyOpen) { current = null; prompt.classList.remove('visible'); return null; }
      let nearest = null, nearestDistance = Infinity;
      for (const item of items) {
        if (item.done || collected.has(item.id)) continue;
        const distance = Math.hypot(position.x - item.x, position.z - item.z);
        if (distance < item.r && distance < nearestDistance) { nearest = item; nearestDistance = distance; }
      }
      current = nearest;
      if (nearest) { prompt.classList.add('visible'); promptKey.textContent = nearest.name; }
      else prompt.classList.remove('visible');
      return nearest;
    },
    perform, show, startStory, savePosition(){save(false);}, get storyOpen() { return storyOpen; }, getJournal,
    reset() { stage=0;collected.clear();visited.clear();pendingLetter=null;endingPending=false;endingSeen=false;storyOpen=false;current=null;message.classList.remove('visible');letter.classList.remove('visible');finale.classList.remove('visible');reunion?.classList.remove('visible');try{localStorage.removeItem(SAVE_KEY);}catch{}updateObjective();save(); }
  };
}
