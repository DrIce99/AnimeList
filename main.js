const API = 'http://127.0.0.1:5000/api/anime';

const $ = (id) => document.getElementById(id);
const animeContainer = $('anime-container');
const searchBar = $('searchName');
const searchChar = $('searchCharre');
const sortRating = $('sortRating');
const colorPicker = $('themeColor');
const menuContainer = document.querySelector('.action-menu-container');
const mainBtn = document.querySelector('.main-action-btn');

const listaAnime = [];        // anime.id = posizione nel JSON, usata da Flask come ID
let soloLettura = false;
let animeInModifica = null;   // id dell'anime aperto nella modale
let azioneCorrente = 'modifica';

/* ---------- generi: priorità e colori ---------- */

const genrePriority = {
  "Azione": 1,
  "Avventura": 1,
  "Commedia": 0,
  "Combattimento": 0,
  "Drammatico": 1,
  "Ecchi": 3,
  "Fantasy": 2,
  "Gioco": 0,
  "Gore": 3,
  "Harem": 3,
  "Horror": 3,
  "Isekai": 3,
  "Magia": 0,
  "Mecha": 2,
  "Militari": 3,
  "Mistero": 3,
  "Parodia": 0,
  "Psicologico": 2,
  "Romantico": 3,
  "Scolastico": 3,
  "Sentimentale": 3,
  "Soprannaturale": 0,
  "Sci-Fi": 2,
  "Shounen": 2,
  "Shoujo": 0,
  "Seinen": 0,
  "Slice of Life": 1,
  "Sport": 2,
  "Storico": 3,
  "Superpoteri": 0,
  "Thriller": 3
};

const genreList = [
  "Azione",
  "Avventura",
  "Commedia",
  "Combattimento",
  "Drammatico",
  "Ecchi",
  "Fantasy",
  "Gioco",
  "Gore",
  "Harem",
  "Horror",
  "Isekai",
  "Magia",
  "Mecha",
  "Militari",
  "Mistero",
  "Parodia",
  "Psicologico",
  "Romantico",
  "Scolastico",
  "Sentimentale",
  "Soprannaturale",
  "Sci-Fi",
  "Shounen",
  "Shoujo",
  "Seinen",
  "Slice of Life",
  "Sport",
  "Storico",
  "Superpoteri",
  "Thriller"
];

function getColorClass(gen) {
  switch (gen) {
    case "Azione":
      return "bg-green-box";
    case "Avventura":
      return "bg-brown-box";
    case "Commedia":
      return "bg-gray-box";
    case "Ecchi":
    case "Harem":
      return "bg-pink-box";
    case "Horror":
    case "Gore":
    case "Mistero":
      return "bg-white-box";
    case "Militari":
    case "Guerra":
    case "Storico":
      return "bg-yellow-box";
    case "Romantico":
    case "Sentimentale":
      return "bg-purple-box";
    case "Sci-Fi":
      return "bg-blue-box";
    case "Scolastico":
      return "bg-red-box";
    case "Sport":
      return "bg-light-blue-box";
    case "Isekai":
      return "bg-bluerple-box";
    case "Mecha":
      return "bg-orange-box";
    case "Fantasy":
      return "bg-greenblue-box";
    case "Shounen":
      return "bg-bluerange-box";
    default:
      return "bg-gray-box";
  };
}

// il colore della card lo decide il genere con priorità più alta
function coloreAnime(anime) {
  let highestPriority = -1;
  let selectedGenre = '';
  nomiGeneri(anime).forEach((g) => {
    const priority = genrePriority[g] ?? -1;
    if (priority > highestPriority) {
      highestPriority = priority;
      selectedGenre = g;
    }
  });
  return getColorClass(selectedGenre);
}

/* ---------- utilità ---------- */

const nomiGeneri = (anime) => (anime.generi || []).map((g) => g.genere).filter(Boolean);
const nomiPersonaggi = (anime) => (anime.personaggi || []).map((c) => c.character).filter(Boolean);

function normalizeText(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/ō/g, 'ou')
    .replace(/ū/g, 'uu')
    .replace(/ā/g, 'aa')
    .replace(/ī/g, 'ii')
    .replace(/ē/g, 'ee');
}

// i testi del JSON finiscono dentro innerHTML: qui diventano innocui
const esc = (text) => String(text ?? '').replace(/[&<>"']/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// "7/10 (voglio la stagione 2)" -> voto "7", commento "voglio la stagione 2"
function leggiRating(testo) {
  const [, voto = '', commento = ''] = /^\s*([\d.,]*)\s*(?:\/\s*10)?\s*(?:\((.*)\))?\s*$/s.exec(testo ?? '') || [];
  return { voto, commento };
}
const votoNumerico = (anime) => parseFloat(leggiRating(anime.rating_personale).voto.replace(',', '.'));

let toastTimer;
function toast(testo) {
  $('toast').textContent = testo;
  $('toast').classList.add('visibile');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('visibile'), 4000);
}

/* ---------- dati ---------- */

async function caricaAnime() {
  let data;
  try {
    const res = await fetch(API);
    if (!res.ok) throw new Error(res.status);
    data = await res.json();
    soloLettura = false;
  } catch {
    // Flask spento: la lista si vede lo stesso
    data = await (await fetch(new URL('./anime.json', import.meta.url))).json();
    soloLettura = true;
    toast('Server spento: puoi solo guardare. Avvia python app.py');
  }
  listaAnime.length = 0;
  data.forEach((anime, index) => listaAnime.push({ ...anime, id: index }));

  $('listaStudi').innerHTML = [...new Set(listaAnime.map((a) => a.studio).filter(Boolean))].sort()
    .map((s) => `<option value="${esc(s)}"></option>`).join('');
  creaListaGeneri();
  applyFilters();
}

async function chiamaServer(metodo, id, corpo) {
  if (soloLettura) throw new Error('il server è spento, avvia python app.py');
  const res = await fetch(id === null ? API : `${API}/${id}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (data.status !== 'success') throw new Error(data.message || `errore ${res.status}`);
}

/* ---------- card ---------- */

function elaborate(data) {
  if (!data.length) {
    animeContainer.innerHTML = '<p class="vuoto">Nessuna siummata trovata. Prova a togliere qualche filtro.</p>';
    return;
  }

  animeContainer.innerHTML = data.map((anime) => {
    const { voto, commento } = leggiRating(anime.rating_personale);
    const personaggi = nomiPersonaggi(anime);
    const img = (classe) =>
      `<img ${classe} src="${esc(anime.copertina)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`;
    const info = [['Anno', anime.anno_uscita], ['Episodi', anime.episodi], ['Studio', anime.studio]]
      .filter(([, valore]) => valore)
      .map(([nome, valore]) => `<div><dt>${nome}</dt><dd>${esc(valore)}</dd></div>`).join('');

    return `
      <div class="card ${coloreAnime(anime)}">
        ${anime.copertina ? `<div class="side-panel cover-panel"><div class="cover-frame">${img('')}</div></div>` : ''}
        <div class="container-card" data-id="${anime.id}" role="button" tabindex="0">
          ${anime.copertina ? img('class="card-art"') : ''}
          <h2 class="card-title${anime.nome.length > 45 ? ' lungo' : ''}">${esc(anime.nome)}</h2>
          <p class="subtitle">${esc(anime.nome_originale)}</p>
          <p class="card-genres">${esc(nomiGeneri(anime).join(', '))}</p>
          ${commento ? `<p class="card-comment">«${esc(commento)}»</p>` : ''}
          <div class="card-bottom">
            <dl class="card-info">${info}</dl>
            <div class="card-rating">${esc(voto || '?')}<small>/10</small></div>
          </div>
        </div>
        ${personaggi.length ? `
        <div class="side-panel char-panel">
          <div class="char-frame">
            <h3>Personaggi</h3>
            <ul>${personaggi.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
          </div>
        </div>` : ''}
      </div>`;
  }).join('');
}

// una copertina irraggiungibile sparisce, senza icona rotta
animeContainer.addEventListener('error', (e) => {
  if (e.target.tagName === 'IMG') (e.target.closest('.cover-panel') || e.target).remove();
}, true);

animeContainer.addEventListener('click', (e) => {
  const card = e.target.closest('.container-card');
  if (card) apriModifica(Number(card.dataset.id));
});
animeContainer.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.container-card')) {
    e.preventDefault();
    apriModifica(Number(e.target.dataset.id));
  }
});

/* ---------- filtri ---------- */

function applyFilters() {
  const nameInput = normalizeText(searchBar.value.trim());
  const charInput = normalizeText(searchChar.value.trim());
  const selectedGenres = [...document.querySelectorAll('.genre-checkbox:checked')].map((cb) => cb.value);

  const filtrati = listaAnime.filter((anime) => {
    const matchNome = normalizeText(anime.nome).includes(nameInput)
      || normalizeText(anime.nome_originale).includes(nameInput);
    const matchChar = !charInput || nomiPersonaggi(anime).some((c) => normalizeText(c).includes(charInput));
    const animeGenres = nomiGeneri(anime);
    return matchNome && matchChar && selectedGenres.every((g) => animeGenres.includes(g));
  });

  if (sortRating.value) {
    const verso = sortRating.value === 'desc' ? -1 : 1;
    filtrati.sort((a, b) => {
      const [va, vb] = [votoNumerico(a), votoNumerico(b)];
      if (Number.isNaN(va) || Number.isNaN(vb)) return Number.isNaN(va) - Number.isNaN(vb); // senza voto in fondo
      return (va - vb) * verso;
    });
  }

  $('clearGenres').hidden = !selectedGenres.length;
  $('anime-count').textContent = `${filtrati.length}/${listaAnime.length}`;
  elaborate(filtrati);
}

searchBar.addEventListener('input', applyFilters);
searchChar.addEventListener('input', applyFilters);
sortRating.addEventListener('change', applyFilters);

const tuttiIGeneri = () => [...new Set([...genreList, ...listaAnime.flatMap(nomiGeneri)])].sort();

const chipGenere = (gen, classe, attivo) => `
  <label>
    <input type="checkbox" value="${esc(gen)}" class="${classe} hidden-checkbox"${attivo ? ' checked' : ''}>
    <span class="custom-checkbox ${getColorClass(gen)}">${esc(gen)}</span>
  </label>`;

function creaListaGeneri() {
  const attivi = new Set([...document.querySelectorAll('.genre-checkbox:checked')].map((cb) => cb.value));
  const perLettera = new Map();
  tuttiIGeneri().forEach((gen) => {
    const lettera = gen[0].toUpperCase();
    perLettera.set(lettera, (perLettera.get(lettera) || '') + chipGenere(gen, 'genre-checkbox', attivi.has(gen)));
  });
  $('genreList').innerHTML = [...perLettera]
    .map(([lettera, chip]) => `<div class="genre-group"><span>${lettera}</span><div>${chip}</div></div>`).join('');
}
$('genreList').addEventListener('change', applyFilters);
$('clearGenres').addEventListener('click', () => {
  document.querySelectorAll('.genre-checkbox:checked').forEach((cb) => { cb.checked = false; });
  applyFilters();
});

/* ---------- modali ---------- */

let focusPrecedente = null;

function apriModale(id) {
  if (!document.querySelector('.modal-overlay[style*="flex"]')) focusPrecedente = document.activeElement;
  $(id).style.display = 'flex';
  document.body.style.overflow = 'hidden';
  const corpo = $(id).querySelector('.modal-body');
  corpo.scrollTop = 0;
  corpo.querySelector('input').focus();
}

function chiudiModale(id) {
  $(id).style.display = 'none';
  document.body.style.overflow = '';
  // il focus da tastiera torna dov'era, ma una card non deve restare accesa dopo un clic
  if (focusPrecedente?.isConnected && !focusPrecedente.closest('.card')) focusPrecedente.focus();
}

$('closeAdd').addEventListener('click', () => chiudiModale('addModal'));
$('closeEdit').addEventListener('click', () => chiudiModale('editModal'));
$('closeSelectModal').addEventListener('click', () => chiudiModale('selectAnimeModal'));
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  ['addModal', 'editModal', 'selectAnimeModal'].filter((id) => $(id).style.display === 'flex').forEach(chiudiModale);
});

// add e edit hanno gli stessi campi, cambia solo il prefisso degli id
function riempiForm(p, anime = {}) {
  $(`${p}-nome`).value = anime.nome || '';
  $(`${p}-originale`).value = anime.nome_originale || '';
  $(`${p}-img`).value = anime.copertina || '';
  $(`${p}-anno`).value = anime.anno_uscita || '';
  $(`${p}-ep`).value = anime.episodi || '';
  $(`${p}-studio`).value = anime.studio || '';
  $(`${p}-rating`).value = anime.rating_personale || '';
  $(`${p}-personaggi`).value = nomiPersonaggi(anime).join('\n');
  const scelti = nomiGeneri(anime);
  $(`${p}-generi`).innerHTML = tuttiIGeneri().map((g) => chipGenere(g, 'modal-genre', scelti.includes(g))).join('');
}

function leggiForm(p) {
  const testo = (campo) => $(`${p}-${campo}`).value.trim();
  const rating = testo('rating');
  return {
    nome: testo('nome'),
    nome_originale: testo('originale'),
    copertina: testo('img'),
    anno_uscita: parseInt(testo('anno'), 10) || 0,
    episodi: parseInt(testo('ep'), 10) || 0,
    studio: testo('studio'),
    // "7" o "7 (bello)" diventano "7/10" e "7/10 (bello)"
    rating_personale: rating.replace(/^([\d.,]+)(?!\s*\/|[\d.,])/, '$1/10'),
    generi: [...$(`${p}-generi`).querySelectorAll(':checked')].map((cb) => ({ genere: cb.value })),
    personaggi: testo('personaggi').split('\n').map((c) => c.trim()).filter(Boolean).map((character) => ({ character })),
  };
}

['add', 'edit'].forEach((p) => {
  for (const campo of ['anno', 'ep']) {
    $(`${p}-${campo}`).addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, ''); });
  }
  $(p === 'add' ? 'btnSearchImg' : 'btnSearchImgEdit').addEventListener('click', () => {
    const nome = $(`${p}-nome`).value.trim();
    if (!nome) return toast("Inserisci prima il nome dell'anime!");
    window.open(`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(`${nome} animeclick`)}`, '_blank', 'noopener');
  });
});

/* ---------- aggiungi, modifica, elimina ---------- */

$('addAnime').addEventListener('click', () => {
  riempiForm('add');
  apriModale('addModal');
});

$('confirmAdd').addEventListener('click', async () => {
  const nuovoAnime = leggiForm('add');
  if (!nuovoAnime.nome) return toast("Inserisci almeno il nome dell'anime!");
  try {
    await chiamaServer('POST', null, { ...nuovoAnime, anno_visione: { giorno: 0, mese: 0, anno: 0 } });
    chiudiModale('addModal');
    await caricaAnime();
    toast('Sium! Anime aggiunto correttamente.');
  } catch (err) {
    toast(`Anime non aggiunto: ${err.message}`);
  }
});

function apriModifica(id) {
  const anime = listaAnime[id];
  if (!anime) return;
  animeInModifica = id;
  riempiForm('edit', anime);
  apriModale('editModal');
}

$('confirmUpdate').addEventListener('click', async () => {
  const modificato = leggiForm('edit');
  if (!modificato.nome) return toast("Inserisci almeno il nome dell'anime!");
  // si parte dai dati esistenti: i campi non presenti nella modale (anno_visione) non vanno persi
  const { id, ...originale } = listaAnime[animeInModifica];
  try {
    await chiamaServer('PUT', id, { ...originale, ...modificato });
    chiudiModale('editModal');
    await caricaAnime();
    toast('Modifica salvata!');
  } catch (err) {
    toast(`Modifica non salvata: ${err.message}`);
  }
});

$('deleteAnime').addEventListener('click', () => eliminaAnime(animeInModifica));

async function eliminaAnime(id) {
  const anime = listaAnime[id];
  if (!anime || !confirm(`Vuoi eliminare ${anime.nome}?`)) return;
  try {
    await chiamaServer('DELETE', id);
    chiudiModale('editModal');
    await caricaAnime();   // dopo una cancellazione le posizioni nel JSON cambiano
    toast('Anime eliminato!');
  } catch (err) {
    toast(`Anime non eliminato: ${err.message}`);
  }
}

/* ---------- menu e selezione ---------- */

function mostraMenu(aperto) {
  menuContainer.classList.toggle('open', aperto);
  mainBtn.classList.toggle('active', aperto);
}
mainBtn.addEventListener('click', () => mostraMenu(!menuContainer.classList.contains('open')));
// il menu si richiude da solo quando scegli una voce o clicchi altrove
document.addEventListener('click', (e) => { if (!e.target.closest('.main-action-btn')) mostraMenu(false); });

function apriSelectModal(azione) {
  azioneCorrente = azione;
  $('selectTitle').textContent = azione === 'modifica' ? 'Modifica anime' : 'Elimina anime';
  $('selectAnimeInput').value = '';
  $('selectAnimeResults').innerHTML = '';
  apriModale('selectAnimeModal');
}
$('editAnime2').addEventListener('click', () => apriSelectModal('modifica'));
$('deleteAnime2').addEventListener('click', () => apriSelectModal('elimina'));

$('selectAnimeInput').addEventListener('input', (e) => {
  const term = normalizeText(e.target.value.trim());
  const matches = term.length < 2 ? [] : listaAnime
    .filter((a) => normalizeText(a.nome).includes(term) || normalizeText(a.nome_originale).includes(term))
    .slice(0, 6);
  $('selectAnimeResults').innerHTML = matches
    .map((a) => `<button type="button" class="search-item" data-id="${a.id}">${esc(a.nome)}</button>`).join('');
});
$('selectAnimeResults').addEventListener('click', (e) => {
  const voce = e.target.closest('.search-item');
  if (!voce) return;
  chiudiModale('selectAnimeModal');
  if (azioneCorrente === 'modifica') apriModifica(Number(voce.dataset.id));
  else eliminaAnime(Number(voce.dataset.id));
});

/* ---------- impostazioni ---------- */

function applicaSfondo(value) {
  const main = $('main-container');
  main.classList.remove('container', 'container2', 'no-animated-bg');
  main.classList.add({ 1: 'container', 2: 'container2' }[value] || 'no-animated-bg');
}
document.querySelectorAll('input[name="mainContainer"]').forEach((radio) => {
  radio.addEventListener('change', () => {
    applicaSfondo(radio.value);
    localStorage.setItem('selectedContainer', radio.value);
  });
});

colorPicker.addEventListener('input', () => {
  document.documentElement.style.setProperty('--theme-color', colorPicker.value);
  localStorage.setItem('themeColor', colorPicker.value);
});

function loadSettings() {
  const sfondo = localStorage.getItem('selectedContainer') || 'none';
  const radio = document.querySelector(`input[name="mainContainer"][value="${sfondo}"]`);
  if (radio) radio.checked = true;
  applicaSfondo(sfondo);

  const savedColor = localStorage.getItem('themeColor');
  if (savedColor) {
    document.documentElement.style.setProperty('--theme-color', savedColor);
    colorPicker.value = savedColor;
  }
}

loadSettings();
caricaAnime()
  .catch((err) => {
    console.error('Errore fetch:', err);
    toast('Non riesco a leggere la lista. Avvia python app.py e ricarica.');
  })
  .finally(() => $('loader').classList.add('hidden'));
