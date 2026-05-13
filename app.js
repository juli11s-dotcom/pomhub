const games = [
  {
    id: "battleship",
    name: "Schiffe versenken",
    players: "2 Spieler",
    min: 2,
    max: 2,
    description: "10x10, eigene Schiffe platzieren, danach rundenweise feuern.",
    options: [],
  },
  {
    id: "tictactoe",
    name: "Tic Tac Toe",
    players: "2 Spieler",
    min: 2,
    max: 2,
    description: "Der Ersteller wählt 1, 5 oder 10 Runden.",
    options: [{ key: "rounds", label: "Runden", values: [1, 5, 10], defaultValue: 1 }],
  },
  {
    id: "poker",
    name: "Poker",
    players: "2-6 Spieler",
    min: 2,
    max: 6,
    description: "Texas-Hold'em-Tisch mit Chips, Community Cards und Showdown.",
    options: [],
  },
  {
    id: "ludo",
    name: "Mensch ärgere dich nicht",
    players: "2-4 Spieler",
    min: 2,
    max: 4,
    description: "Würfeln, Figuren bewegen und rauswerfen.",
    options: [],
  },
  {
    id: "chess",
    name: "Schach",
    players: "2 oder 4 Spieler",
    min: 2,
    max: 4,
    description: "Modus für klassisches 2-Spieler-Schach oder 4-Spieler-Schach.",
    options: [{ key: "mode", label: "Modus", values: ["2 Spieler", "4 Spieler"], defaultValue: "2 Spieler" }],
  },
  {
    id: "stadtlandfluss",
    name: "Stadt Land Fluss",
    players: "2-10 Spieler",
    min: 2,
    max: 10,
    description: "Buchstabe ziehen, Begriffe eintragen und gemeinsam auswerten.",
    options: [],
  },
  {
    id: "connect4",
    name: "4-Gewinnt",
    players: "2 Spieler",
    min: 2,
    max: 2,
    description: "Klassisches Vier-in-einer-Reihe mit Spaltenwahl.",
    options: [],
  },
  {
    id: "blackjack",
    name: "Black Jack",
    players: "1-10 Spieler",
    min: 1,
    max: 10,
    description: "Automatischer Dealer, Karten der Mitspieler nach allen Zügen sichtbar.",
    options: [],
  },
  {
    id: "risk",
    name: "Risiko",
    players: "2-6 Spieler",
    min: 2,
    max: 6,
    description: "Gebiete besetzen, Armeen verstärken und würfeln.",
    options: [],
  },
  {
    id: "asshole",
    name: "Arschloch",
    players: "4 Spieler",
    min: 4,
    max: 4,
    description: "7 bis Ass, Stiche überbieten, Rollen und Drücken in der Folgerunde.",
    options: [],
  },
];

const suits = ["♠", "♥", "♦", "♣"];
const ranks = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "B", "D", "K", "A"];
const assholeRanks = ["7", "8", "9", "10", "B", "D", "K", "A"];
const colors = ["#d84635", "#1d6f65", "#d79a32", "#5c64a8", "#ba4a35", "#3d8797", "#825fa0", "#5f7a36", "#a54f76", "#444"];
const app = document.querySelector("#app");
const apiBase = window.location.protocol === "file:" ? "" : window.location.origin;

let state = {
  view: "home",
  roomCode: null,
  playerId: localStorage.getItem("party-player-id") || crypto.randomUUID(),
  playerName: localStorage.getItem("party-player-name") || `Spieler ${Math.floor(Math.random() * 90) + 10}`,
};

localStorage.setItem("party-player-id", state.playerId);
localStorage.setItem("party-player-name", state.playerName);
window.addEventListener("storage", () => render());

function loadRooms() {
  return JSON.parse(localStorage.getItem("party-rooms") || "{}");
}

function saveRooms(rooms) {
  localStorage.setItem("party-rooms", JSON.stringify(rooms));
  Object.values(rooms).forEach((room) => pushRoom(room));
}

async function fetchRoom(roomCode) {
  if (!apiBase || !roomCode) return null;
  try {
    const response = await fetch(`${apiBase}/api/rooms/${roomCode}`, { cache: "no-store" });
    if (!response.ok) return null;
    const room = await response.json();
    if (!room) return null;
    const rooms = loadRooms();
    rooms[room.code] = room;
    localStorage.setItem("party-rooms", JSON.stringify(rooms));
    return room;
  } catch {
    return null;
  }
}

async function pushRoom(room) {
  if (!apiBase || !room?.code) return;
  try {
    await fetch(`${apiBase}/api/rooms/${room.code}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(room),
    });
  } catch {
    // Offline/local fallback: the game still works in this browser via localStorage.
  }
}

function getRoom() {
  return state.roomCode ? loadRooms()[state.roomCode] : null;
}

function updateRoom(mutator) {
  const rooms = loadRooms();
  const room = rooms[state.roomCode];
  if (!room) return;
  mutator(room);
  room.updatedAt = Date.now();
  rooms[state.roomCode] = room;
  saveRooms(rooms);
  render();
}

function code() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 5; i += 1) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

function defaultOptions(game) {
  return Object.fromEntries(game.options.map((option) => [option.key, option.defaultValue]));
}

function createRoom(gameId) {
  const game = games.find((item) => item.id === gameId);
  const rooms = loadRooms();
  let roomCode = code();
  while (rooms[roomCode]) roomCode = code();
  rooms[roomCode] = {
    code: roomCode,
    gameId,
    hostId: state.playerId,
    phase: "lobby",
    players: [{ id: state.playerId, name: state.playerName, color: colors[0], ready: false }],
    options: defaultOptions(game),
    round: 1,
    scores: {},
    rematch: [],
    data: {},
    log: [],
    updatedAt: Date.now(),
  };
  saveRooms(rooms);
  state.view = "room";
  state.roomCode = roomCode;
  render();
}

async function joinRoom(rawCode) {
  const roomCode = rawCode.trim().toUpperCase();
  let rooms = loadRooms();
  let room = rooms[roomCode] || await fetchRoom(roomCode);
  rooms = loadRooms();
  if (!room) return showToast("Diesen Raumcode gibt es nicht.");
  const game = games.find((item) => item.id === room.gameId);
  if (!room.players.some((player) => player.id === state.playerId)) {
    if (room.players.length >= game.max) return showToast("Dieser Raum ist bereits voll.");
    room.players.push({ id: state.playerId, name: state.playerName, color: colors[room.players.length], ready: false });
    rooms[roomCode] = room;
    saveRooms(rooms);
  }
  state.view = "room";
  state.roomCode = roomCode;
  render();
}

async function pollRoom() {
  if (state.view !== "room" || !state.roomCode) return;
  const current = getRoom();
  const remote = await fetchRoom(state.roomCode);
  if (remote && remote.updatedAt !== current?.updatedAt) render();
}

function leaveRoom() {
  state.view = "home";
  state.roomCode = null;
  render();
}

function setPlayerName(name) {
  const trimmed = name.trim() || "Spieler";
  state.playerName = trimmed;
  localStorage.setItem("party-player-name", trimmed);
  const room = getRoom();
  if (room) {
    updateRoom((next) => {
      const player = next.players.find((item) => item.id === state.playerId);
      if (player) player.name = trimmed;
    });
  } else {
    render();
  }
}

function gameByRoom(room) {
  return games.find((game) => game.id === room.gameId);
}

function startGame() {
  updateRoom((room) => {
    room.phase = "playing";
    room.round = 1;
    room.scores = {};
    room.rematch = [];
    room.data = initialData(room);
    room.log = [`${gameByRoom(room).name} gestartet.`];
  });
}

function rematch() {
  updateRoom((room) => {
    if (!room.rematch.includes(state.playerId)) room.rematch.push(state.playerId);
    if (room.rematch.length === room.players.length) {
      room.phase = "playing";
      room.round = 1;
      room.rematch = [];
      room.data = initialData(room);
      room.log = ["Rematch gestartet."];
    }
  });
}

function endGame(message) {
  updateRoom((room) => {
    room.phase = "ended";
    room.log.unshift(message);
  });
}

function initialData(room) {
  const id = room.gameId;
  if (id === "tictactoe") return { board: Array(9).fill(""), turn: 0, marks: {}, wins: {}, maxRounds: Number(room.options.rounds) };
  if (id === "connect4") return { board: Array.from({ length: 6 }, () => Array(7).fill("")), turn: 0 };
  if (id === "battleship") return initialBattleship(room);
  if (id === "blackjack") return initialBlackjack(room);
  if (id === "poker") return initialPoker(room);
  if (id === "stadtlandfluss") return { letter: randomLetter(), answers: {}, stoppedBy: null, categories: ["Stadt", "Land", "Fluss", "Name", "Tier", "Beruf"] };
  if (id === "chess") return initialChess(room);
  if (id === "ludo") return { turn: 0, dice: null, pieces: Object.fromEntries(room.players.map((p) => [p.id, [0, 0, 0, 0]])) };
  if (id === "risk") return initialRisk(room);
  if (id === "asshole") return initialAsshole(room);
  return {};
}

function shuffle(cards) {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function deck(start = ranks) {
  return shuffle(start.flatMap((rank) => suits.map((suit) => ({ rank, suit }))));
}

function value(card) {
  if (["B", "D", "K"].includes(card.rank)) return 10;
  if (card.rank === "A") return 11;
  return Number(card.rank);
}

function handValue(hand) {
  let total = hand.reduce((sum, card) => sum + value(card), 0);
  let aces = hand.filter((card) => card.rank === "A").length;
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return total;
}

function initialBlackjack(room) {
  const cards = deck();
  const hands = {};
  room.players.forEach((player) => {
    hands[player.id] = [cards.pop(), cards.pop()];
  });
  return { deck: cards, hands, dealer: [cards.pop(), cards.pop()], done: [], reveal: false, result: {} };
}

function initialPoker(room) {
  const cards = deck();
  const hands = {};
  room.players.forEach((player) => {
    hands[player.id] = [cards.pop(), cards.pop()];
  });
  return { deck: cards, hands, community: [], folded: [], pot: room.players.length * 10, stage: "preflop", turn: 0 };
}

function initialBattleship(room) {
  return {
    setup: true,
    turn: 0,
    ships: Object.fromEntries(room.players.map((p) => [p.id, []])),
    shots: Object.fromEntries(room.players.map((p) => [p.id, []])),
    fleet: [5, 4, 3, 3, 2],
  };
}

function initialChess(room) {
  const mode4 = room.options.mode === "4 Spieler";
  const size = mode4 ? 12 : 8;
  const board = Array.from({ length: size }, () => Array(size).fill(""));
  if (mode4) {
    room.players.forEach((player, idx) => {
      for (let i = 3; i < 9; i += 1) {
        if (idx === 0) board[11][i] = "♙";
        if (idx === 1) board[0][i] = "♟";
        if (idx === 2) board[i][0] = "♙";
        if (idx === 3) board[i][11] = "♟";
      }
    });
  } else {
    board[0] = ["♜", "♞", "♝", "♛", "♚", "♝", "♞", "♜"];
    board[1] = Array(8).fill("♟");
    board[6] = Array(8).fill("♙");
    board[7] = ["♖", "♘", "♗", "♕", "♔", "♗", "♘", "♖"];
  }
  return { board, turn: 0, selected: null, mode: room.options.mode };
}

function initialRisk(room) {
  const names = ["Alba", "Boreal", "Cantos", "Doria", "Eld", "Fjord", "Galen", "Haven", "Iris", "Juno", "Kora", "Lumen"];
  return {
    turn: 0,
    territories: names.map((name, index) => ({
      name,
      owner: room.players[index % room.players.length].id,
      troops: 2 + (index % 3),
    })),
  };
}

function initialAsshole(room) {
  const cards = deck(assholeRanks);
  const hands = Object.fromEntries(room.players.map((p) => [p.id, []]));
  cards.forEach((card, index) => hands[room.players[index % room.players.length].id].push(card));
  Object.values(hands).forEach((hand) => hand.sort((a, b) => assholeRanks.indexOf(a.rank) - assholeRanks.indexOf(b.rank)));
  const starter = room.players.find((p) => hands[p.id].some((card) => card.rank === "7" && card.suit === "♦")) || room.players[0];
  const roles = room.lastAssholeRoles || {};
  const needsExchange = Object.keys(roles).length > 0;
  return {
    hands,
    turn: needsExchange ? 0 : room.players.indexOf(starter),
    pile: [],
    pass: [],
    finished: [],
    roles,
    exchange: needsExchange ? { active: true, requests: {}, completed: [] } : { active: false, requests: {}, completed: [] },
  };
}

function randomLetter() {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".replace(/[QXY]/g, "");
  return letters[Math.floor(Math.random() * letters.length)];
}

function render() {
  const room = getRoom();
  if (state.view === "room" && room) return renderRoom(room);
  return renderHome();
}

function renderHome() {
  app.innerHTML = `
    <main class="app-shell">
      <header class="topbar">
        <div class="brand">
          <div class="logo">GS</div>
          <div>
            <strong>Gemeinsamer Spieltisch</strong>
            <p class="tiny">Raum erstellen, Code teilen, losspielen.</p>
          </div>
        </div>
        <label class="tiny">Dein Name
          <input class="input" value="${escapeHtml(state.playerName)}" data-name-input />
        </label>
      </header>
      <section class="hero">
        <div>
          <p class="eyebrow">Multiplayer im Browser</p>
          <h1 class="title">Eine Website für eure Spieleabende.</h1>
          <p class="subtitle">Jedes Spiel bekommt einen Raumcode, Mitspieler treten per Code bei und nach dem Ende kann die ganze Runde per Rematch direkt neu starten.</p>
        </div>
        <div class="quick-join">
          <h2>Mit Code beitreten</h2>
          <div class="join-row">
            <input class="input" placeholder="z. B. A7K9P" data-join-code />
            <button class="button" data-join>Beitreten</button>
          </div>
          <div class="toast" data-toast></div>
        </div>
      </section>
      <section class="game-grid">
        ${games.map(gameCard).join("")}
      </section>
    </main>
  `;
  bindHome();
}

function gameCard(game) {
  return `
    <article class="game-card">
      <div class="badge">${game.players}</div>
      <h3>${game.name}</h3>
      <p>${game.description}</p>
      <div class="card-actions">
        <button class="button" data-create="${game.id}">Raum erstellen</button>
      </div>
    </article>
  `;
}

function bindHome() {
  document.querySelector("[data-name-input]").addEventListener("change", (event) => setPlayerName(event.target.value));
  document.querySelector("[data-join]").addEventListener("click", () => joinRoom(document.querySelector("[data-join-code]").value));
  document.querySelector("[data-join-code]").addEventListener("keydown", (event) => {
    if (event.key === "Enter") joinRoom(event.target.value);
  });
  document.querySelectorAll("[data-create]").forEach((button) => {
    button.addEventListener("click", () => createRoom(button.dataset.create));
  });
}

function renderRoom(room) {
  const game = gameByRoom(room);
  const isHost = room.hostId === state.playerId;
  app.innerHTML = `
    <main class="app-shell">
      <header class="topbar">
        <div class="brand">
          <button class="button secondary" data-leave>Zurück</button>
          <div>
            <p class="eyebrow">${game.players}</p>
            <h1>${game.name}</h1>
          </div>
        </div>
        <button class="button secondary" data-copy>Code kopieren</button>
      </header>
      <section class="room-layout">
        <aside class="side">
          <p class="tiny">Raumcode</p>
          <div class="room-code"><span>${room.code}</span><span>${room.phase}</span></div>
          <label class="tiny">Dein Name
            <input class="input" value="${escapeHtml(state.playerName)}" data-name-input />
          </label>
          ${renderOptions(game, room, isHost)}
          <h3>Spieler</h3>
          <div class="players">
            ${room.players.map((player, index) => `<div class="player"><span>${index + 1}. ${escapeHtml(player.name)}</span>${player.id === room.hostId ? '<span class="badge">Host</span>' : ""}</div>`).join("")}
          </div>
          ${room.phase === "lobby" ? `<button class="button" data-start ${!isHost || room.players.length < game.min ? "disabled" : ""}>Spiel starten</button>` : ""}
          ${room.phase === "ended" ? `<button class="button" data-rematch>Rematch ${room.rematch.length}/${room.players.length}</button>` : ""}
          <p class="status">${room.log.slice(0, 4).join("<br>")}</p>
        </aside>
        <section class="table">
          ${room.phase === "lobby" ? renderLobby(game, room) : renderGame(room)}
        </section>
      </section>
    </main>
  `;
  bindRoom(room);
}

function renderOptions(game, room, isHost) {
  if (!game.options.length) return "";
  return `
    <div class="panel-grid">
      ${game.options.map((option) => `
        <label class="tiny">${option.label}
          <select class="select" data-option="${option.key}" ${!isHost || room.phase !== "lobby" ? "disabled" : ""}>
            ${option.values.map((value) => `<option value="${value}" ${String(room.options[option.key]) === String(value) ? "selected" : ""}>${value}</option>`).join("")}
          </select>
        </label>
      `).join("")}
    </div>
  `;
}

function renderLobby(game, room) {
  return `
    <h2>Wartebereich</h2>
    <p class="status">Teile den Code <strong>${room.code}</strong>. Sobald genug Spieler da sind, kann der Host starten. Benötigt: ${game.min}-${game.max} Spieler.</p>
    <div class="panel-grid">
      ${games.map((item) => `<div class="mini-panel"><strong>${item.name}</strong><p class="tiny">${item.description}</p></div>`).join("")}
    </div>
  `;
}

function renderGame(room) {
  if (room.phase === "ended") return renderEnded(room);
  const renderers = {
    tictactoe: renderTicTacToe,
    connect4: renderConnect4,
    battleship: renderBattleship,
    blackjack: renderBlackjack,
    poker: renderPoker,
    stadtlandfluss: renderStadtLandFluss,
    chess: renderChess,
    ludo: renderLudo,
    risk: renderRisk,
    asshole: renderAsshole,
  };
  return renderers[room.gameId](room);
}

function renderEnded(room) {
  return `
    <h2>Spiel beendet</h2>
    <p class="status">${room.log[0] || "Die Runde ist vorbei."}</p>
    <button class="button" data-rematch>Rematch drücken</button>
  `;
}

function bindRoom(room) {
  document.querySelector("[data-leave]").addEventListener("click", leaveRoom);
  document.querySelector("[data-copy]").addEventListener("click", () => navigator.clipboard?.writeText(room.code));
  document.querySelector("[data-name-input]").addEventListener("change", (event) => setPlayerName(event.target.value));
  document.querySelector("[data-start]")?.addEventListener("click", startGame);
  document.querySelectorAll("[data-rematch]").forEach((button) => button.addEventListener("click", rematch));
  document.querySelectorAll("[data-option]").forEach((select) => {
    select.addEventListener("change", () => updateRoom((next) => {
      next.options[select.dataset.option] = select.value;
    }));
  });
  bindGame(room);
}

function bindGame(room) {
  const binders = {
    tictactoe: bindTicTacToe,
    connect4: bindConnect4,
    battleship: bindBattleship,
    blackjack: bindBlackjack,
    poker: bindPoker,
    stadtlandfluss: bindStadtLandFluss,
    chess: bindChess,
    ludo: bindLudo,
    risk: bindRisk,
    asshole: bindAsshole,
  };
  binders[room.gameId]?.(room);
}

function renderTicTacToe(room) {
  const data = room.data;
  const current = room.players[data.turn % 2];
  return `
    <h2>Tic Tac Toe</h2>
    <p class="status">Runde ${room.round}/${data.maxRounds}. Am Zug: <strong>${escapeHtml(current.name)}</strong></p>
    <div class="board ttt" style="--board-size: 430px; grid-template-columns: repeat(3, 1fr)">
      ${data.board.map((mark, index) => `<button class="cell playable" data-ttt="${index}">${mark}</button>`).join("")}
    </div>
    <div class="panel-grid">${room.players.map((p) => `<div class="mini-panel"><strong>${escapeHtml(p.name)}</strong><p>${data.wins[p.id] || 0} Siege</p></div>`).join("")}</div>
  `;
}

function bindTicTacToe(room) {
  document.querySelectorAll("[data-ttt]").forEach((cell) => cell.addEventListener("click", () => {
    updateRoom((next) => {
      const data = next.data;
      const index = Number(cell.dataset.ttt);
      if (next.players[data.turn % 2].id !== state.playerId || data.board[index]) return;
      const mark = data.turn % 2 === 0 ? "X" : "O";
      data.board[index] = mark;
      const winner = ticWinner(data.board);
      if (winner || data.board.every(Boolean)) {
        if (winner) {
          const player = next.players[mark === "X" ? 0 : 1];
          data.wins[player.id] = (data.wins[player.id] || 0) + 1;
          next.log.unshift(`${player.name} gewinnt Runde ${next.round}.`);
        } else {
          next.log.unshift(`Runde ${next.round} endet unentschieden.`);
        }
        if (next.round >= data.maxRounds) {
          next.phase = "ended";
          next.log.unshift("Tic Tac Toe ist beendet. Rematch?");
        } else {
          next.round += 1;
          data.board = Array(9).fill("");
          data.turn = next.round - 1;
        }
      } else {
        data.turn += 1;
      }
    });
  }));
}

function ticWinner(board) {
  return [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
    .some(([a, b, c]) => board[a] && board[a] === board[b] && board[a] === board[c]);
}

function renderConnect4(room) {
  const data = room.data;
  const current = room.players[data.turn % 2];
  return `
    <h2>4-Gewinnt</h2>
    <p class="status">Am Zug: <strong>${escapeHtml(current.name)}</strong></p>
    <div class="board connect" style="--board-size: 560px; grid-template-columns: repeat(7, 1fr); aspect-ratio: 7 / 6">
      ${data.board.flatMap((row, r) => row.map((cell, c) => `<button class="cell playable ${cell}" data-col="${c}" aria-label="Spalte ${c + 1}"></button>`)).join("")}
    </div>
  `;
}

function bindConnect4(room) {
  document.querySelectorAll("[data-col]").forEach((cell) => cell.addEventListener("click", () => {
    updateRoom((next) => {
      const data = next.data;
      if (next.players[data.turn % 2].id !== state.playerId) return;
      const col = Number(cell.dataset.col);
      for (let row = 5; row >= 0; row -= 1) {
        if (!data.board[row][col]) {
          data.board[row][col] = data.turn % 2 === 0 ? "red" : "yellow";
          const winner = connectWinner(data.board);
          if (winner) {
            next.phase = "ended";
            next.log.unshift(`${next.players[data.turn % 2].name} gewinnt 4-Gewinnt.`);
          } else if (data.board.every((line) => line.every(Boolean))) {
            next.phase = "ended";
            next.log.unshift("4-Gewinnt endet unentschieden.");
          } else {
            data.turn += 1;
          }
          break;
        }
      }
    });
  }));
}

function connectWinner(board) {
  const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
  for (let r = 0; r < 6; r += 1) for (let c = 0; c < 7; c += 1) {
    if (!board[r][c]) continue;
    if (dirs.some(([dr, dc]) => [0, 1, 2, 3].every((n) => board[r + dr * n]?.[c + dc * n] === board[r][c]))) return true;
  }
  return false;
}

function renderBattleship(room) {
  const data = room.data;
  const me = state.playerId;
  const opponent = room.players.find((p) => p.id !== me) || room.players[0];
  const myShips = data.ships[me] || [];
  const myShots = data.shots[me] || [];
  const placed = myShips.length;
  const setupDone = room.players.every((p) => data.ships[p.id]?.length === 17);
  return `
    <h2>Schiffe versenken</h2>
    <p class="status">${setupDone ? `Feuere auf ${escapeHtml(opponent.name)}. Am Zug: ${escapeHtml(room.players[data.turn % 2].name)}` : `Platziere deine Flotte: ${placed}/17 Felder. Schiffslängen: ${data.fleet.join(", ")}`}</p>
    <div class="panel-grid">
      <div>
        <h3>Dein Ozean</h3>
        <div class="board" style="--board-size: 420px; grid-template-columns: repeat(10, 1fr)">
          ${range(100).map((i) => battleCell(i, myShips, data.shots[opponent.id] || [], false, "place")).join("")}
        </div>
      </div>
      <div>
        <h3>Zielraster</h3>
        <div class="board" style="--board-size: 420px; grid-template-columns: repeat(10, 1fr)">
          ${range(100).map((i) => battleCell(i, data.ships[opponent.id] || [], myShots, true, "shot")).join("")}
        </div>
      </div>
    </div>
  `;
}

function battleCell(index, ships, shots, hidden, action) {
  const hasShip = ships.includes(index);
  const shot = shots.includes(index);
  const cls = shot && hasShip ? "hit" : shot ? "miss" : hasShip && !hidden ? "ship" : "water";
  const text = shot && hasShip ? "×" : shot ? "•" : "";
  return `<button class="cell playable ${cls}" data-${action}="${index}">${text}</button>`;
}

function bindBattleship(room) {
  document.querySelectorAll("[data-place]").forEach((cell) => cell.addEventListener("click", () => {
    updateRoom((next) => {
      const ships = next.data.ships[state.playerId] || [];
      const index = Number(cell.dataset.place);
      if (ships.includes(index)) next.data.ships[state.playerId] = ships.filter((item) => item !== index);
      else if (ships.length < 17) ships.push(index);
    });
  }));
  document.querySelectorAll("[data-shot]").forEach((cell) => cell.addEventListener("click", () => {
    updateRoom((next) => {
      const data = next.data;
      const playerIndex = next.players.findIndex((p) => p.id === state.playerId);
      if (!next.players.every((p) => data.ships[p.id]?.length === 17) || data.turn % 2 !== playerIndex) return;
      const opponent = next.players.find((p) => p.id !== state.playerId);
      const index = Number(cell.dataset.shot);
      if (data.shots[state.playerId].includes(index)) return;
      data.shots[state.playerId].push(index);
      const hits = data.shots[state.playerId].filter((shot) => data.ships[opponent.id].includes(shot)).length;
      if (hits >= 17) {
        next.phase = "ended";
        next.log.unshift(`${next.players[playerIndex].name} gewinnt Schiffe versenken.`);
      } else data.turn += 1;
    });
  }));
}

function renderBlackjack(room) {
  const data = room.data;
  const allDone = data.done.length === room.players.length;
  return `
    <h2>Black Jack</h2>
    <p class="status">${allDone ? "Alle Züge sind beendet. Die Karten sind offen." : "Hit oder Stand. Sobald alle fertig sind, werden alle Hände gezeigt."}</p>
    <div class="mini-panel"><strong>Dealer</strong><div class="hand">${data.dealer.map((card, i) => cardHtml(allDone || i === 0 ? card : null)).join("")}</div><p>${allDone ? handValue(data.dealer) : "?"}</p></div>
    <div class="panel-grid">
      ${room.players.map((p) => `<div class="mini-panel"><strong>${escapeHtml(p.name)}</strong>${data.done.includes(p.id) ? '<span class="badge">fertig</span>' : ""}<div class="hand">${(allDone || p.id === state.playerId ? data.hands[p.id] : [null, null]).map(cardHtml).join("")}</div><p>${allDone || p.id === state.playerId ? handValue(data.hands[p.id]) : "verdeckt"}</p></div>`).join("")}
    </div>
    <div class="controls"><button class="button" data-hit>Hit</button><button class="button secondary" data-stand>Stand</button></div>
  `;
}

function bindBlackjack(room) {
  document.querySelector("[data-hit]")?.addEventListener("click", () => {
    updateRoom((next) => {
      const data = next.data;
      if (data.done.includes(state.playerId)) return;
      data.hands[state.playerId].push(data.deck.pop());
      if (handValue(data.hands[state.playerId]) >= 21) data.done.push(state.playerId);
      finishDealer(next);
    });
  });
  document.querySelector("[data-stand]")?.addEventListener("click", () => {
    updateRoom((next) => {
      if (!next.data.done.includes(state.playerId)) next.data.done.push(state.playerId);
      finishDealer(next);
    });
  });
}

function finishDealer(room) {
  const data = room.data;
  if (data.done.length !== room.players.length) return;
  while (handValue(data.dealer) < 17) data.dealer.push(data.deck.pop());
  data.reveal = true;
  const dealerValue = handValue(data.dealer);
  room.log.unshift(`Dealer: ${dealerValue}. Gewinner: ${room.players.filter((p) => {
    const score = handValue(data.hands[p.id]);
    return score <= 21 && (dealerValue > 21 || score > dealerValue);
  }).map((p) => p.name).join(", ") || "Dealer"}.`);
  room.phase = "ended";
}

function renderPoker(room) {
  const data = room.data;
  return `
    <h2>Poker</h2>
    <p class="status">Pot: ${data.pot}. Phase: ${data.stage}. Vereinfachter Tisch mit Check/Fold und automatischem Showdown.</p>
    <h3>Community Cards</h3>
    <div class="card-row">${data.community.map(cardHtml).join("") || '<p class="tiny">Noch keine Karten.</p>'}</div>
    <div class="panel-grid">${room.players.map((p) => `<div class="mini-panel"><strong>${escapeHtml(p.name)}</strong>${data.folded.includes(p.id) ? '<span class="badge">Fold</span>' : ""}<div class="hand">${(p.id === state.playerId || data.stage === "showdown" ? data.hands[p.id] : [null, null]).map(cardHtml).join("")}</div></div>`).join("")}</div>
    <div class="controls"><button class="button" data-poker-check>Check</button><button class="button secondary" data-poker-fold>Fold</button></div>
  `;
}

function bindPoker(room) {
  document.querySelector("[data-poker-check]")?.addEventListener("click", () => pokerAdvance(false));
  document.querySelector("[data-poker-fold]")?.addEventListener("click", () => pokerAdvance(true));
}

function pokerAdvance(fold) {
  updateRoom((next) => {
    const data = next.data;
    if (fold && !data.folded.includes(state.playerId)) data.folded.push(state.playerId);
    data.turn += 1;
    if (data.turn % next.players.length === 0) {
      if (data.stage === "preflop") {
        data.community.push(data.deck.pop(), data.deck.pop(), data.deck.pop());
        data.stage = "flop";
      } else if (data.stage === "flop" || data.stage === "turn") {
        data.community.push(data.deck.pop());
        data.stage = data.stage === "flop" ? "turn" : "river";
      } else {
        data.stage = "showdown";
        next.phase = "ended";
        next.log.unshift(`Showdown. Gewinner nach High Card: ${pokerWinner(next)}.`);
      }
    }
  });
}

function pokerWinner(room) {
  const active = room.players.filter((p) => !room.data.folded.includes(p.id));
  const scored = active.map((p) => ({
    name: p.name,
    score: Math.max(...[...room.data.hands[p.id], ...room.data.community].map((card) => ranks.indexOf(card.rank))),
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.name || "niemand";
}

function renderStadtLandFluss(room) {
  const data = room.data;
  const answers = data.answers[state.playerId] || {};
  return `
    <h2>Stadt Land Fluss</h2>
    <p class="status">Buchstabe: <strong>${data.letter}</strong>${data.stoppedBy ? `. Gestoppt von ${escapeHtml(room.players.find((p) => p.id === data.stoppedBy)?.name || "")}.` : ""}</p>
    <div class="word-grid">
      ${data.categories.map((cat) => `<label>${cat}<input class="input" data-slf="${cat}" value="${escapeHtml(answers[cat] || "")}" ${data.stoppedBy ? "disabled" : ""}></label>`).join("")}
    </div>
    <div class="controls"><button class="button" data-slf-save>Speichern</button><button class="button warn" data-slf-stop>Stopp</button></div>
    <div class="panel-grid">${room.players.map((p) => `<div class="mini-panel"><strong>${escapeHtml(p.name)}</strong><p class="tiny">${Object.entries(data.answers[p.id] || {}).map(([k, v]) => `${k}: ${escapeHtml(v)}`).join("<br>") || "Noch leer"}</p></div>`).join("")}</div>
  `;
}

function bindStadtLandFluss() {
  document.querySelector("[data-slf-save]")?.addEventListener("click", () => {
    updateRoom((next) => {
      next.data.answers[state.playerId] = {};
      document.querySelectorAll("[data-slf]").forEach((input) => {
        next.data.answers[state.playerId][input.dataset.slf] = input.value;
      });
    });
  });
  document.querySelector("[data-slf-stop]")?.addEventListener("click", () => {
    updateRoom((next) => {
      next.data.stoppedBy = state.playerId;
      next.phase = "ended";
      next.log.unshift("Stadt Land Fluss Runde beendet. Vergleicht eure Antworten.");
    });
  });
}

function renderChess(room) {
  const data = room.data;
  const size = data.board.length;
  return `
    <h2>Schach</h2>
    <p class="status">Modus: ${data.mode}. Am Zug: ${escapeHtml(room.players[data.turn % room.players.length].name)}. Die Website prüft freie Zielfelder, Schachregeln bleiben bewusst leichtgewichtig.</p>
    <div class="board chessboard" style="--board-size: ${size === 12 ? "620px" : "520px"}; grid-template-columns: repeat(${size}, 1fr)">
      ${data.board.flatMap((row, r) => row.map((piece, c) => `<button class="cell playable" data-chess="${r},${c}">${piece}</button>`)).join("")}
    </div>
    <div class="controls"><button class="button warn" data-end-simple>Spiel beenden</button></div>
  `;
}

function bindChess() {
  document.querySelectorAll("[data-chess]").forEach((cell) => cell.addEventListener("click", () => {
    updateRoom((next) => {
      const data = next.data;
      const [r, c] = cell.dataset.chess.split(",").map(Number);
      if (!data.selected && data.board[r][c]) data.selected = [r, c];
      else if (data.selected) {
        const [sr, sc] = data.selected;
        data.board[r][c] = data.board[sr][sc];
        data.board[sr][sc] = "";
        data.selected = null;
        data.turn += 1;
      }
    });
  }));
  document.querySelector("[data-end-simple]")?.addEventListener("click", () => endGame("Schach beendet. Rematch?"));
}

function renderLudo(room) {
  const data = room.data;
  return `
    <h2>Mensch ärgere dich nicht</h2>
    <p class="status">Am Zug: ${escapeHtml(room.players[data.turn % room.players.length].name)}. Würfel: ${data.dice || "-"}</p>
    <div class="board" style="--board-size: 520px; grid-template-columns: repeat(11, 1fr)">
      ${range(121).map((i) => `<button class="cell">${ludoContent(room, i)}</button>`).join("")}
    </div>
    <div class="controls"><button class="button" data-roll>Würfeln und ziehen</button></div>
  `;
}

function ludoContent(room, index) {
  const entries = Object.entries(room.data.pieces).flatMap(([pid, arr]) => arr.map((pos, piece) => ({ pid, pos, piece })));
  const hit = entries.find((item) => item.pos === index);
  if (!hit) return "";
  const pIndex = room.players.findIndex((p) => p.id === hit.pid);
  return `${pIndex + 1}.${hit.piece + 1}`;
}

function bindLudo() {
  document.querySelector("[data-roll]")?.addEventListener("click", () => {
    updateRoom((next) => {
      const data = next.data;
      const current = next.players[data.turn % next.players.length];
      if (current.id !== state.playerId) return;
      const dice = Math.floor(Math.random() * 6) + 1;
      data.dice = dice;
      data.pieces[current.id][0] = Math.min(120, data.pieces[current.id][0] + dice);
      if (data.pieces[current.id][0] >= 120) {
        next.phase = "ended";
        next.log.unshift(`${current.name} gewinnt Mensch ärgere dich nicht.`);
      } else data.turn += 1;
    });
  });
}

function renderRisk(room) {
  const data = room.data;
  return `
    <h2>Risiko</h2>
    <p class="status">Am Zug: ${escapeHtml(room.players[data.turn % room.players.length].name)}. Wähle ein eigenes Gebiet zum Verstärken oder ein fremdes zum Angriff.</p>
    <div class="board risk-map" style="--board-size: 620px; grid-template-columns: repeat(4, 1fr); aspect-ratio: 4 / 3">
      ${data.territories.map((territory, index) => {
        const owner = room.players.find((p) => p.id === territory.owner);
        return `<button class="cell playable" style="border-color:${owner.color}; color:${owner.color}" data-risk="${index}"><span>${territory.name}<br>${escapeHtml(owner.name)}<br>${territory.troops}</span></button>`;
      }).join("")}
    </div>
    <div class="controls"><button class="button warn" data-end-simple>Spiel beenden</button></div>
  `;
}

function bindRisk() {
  document.querySelectorAll("[data-risk]").forEach((cell) => cell.addEventListener("click", () => {
    updateRoom((next) => {
      const data = next.data;
      const current = next.players[data.turn % next.players.length];
      if (current.id !== state.playerId) return;
      const territory = data.territories[Number(cell.dataset.risk)];
      if (territory.owner === state.playerId) territory.troops += 1;
      else {
        const roll = Math.floor(Math.random() * 6) + 1;
        if (roll + 1 >= territory.troops) {
          territory.owner = state.playerId;
          territory.troops = 1;
        } else territory.troops -= 1;
      }
      if (data.territories.every((item) => item.owner === state.playerId)) {
        next.phase = "ended";
        next.log.unshift(`${current.name} kontrolliert die Karte und gewinnt Risiko.`);
      } else data.turn += 1;
    });
  }));
  document.querySelector("[data-end-simple]")?.addEventListener("click", () => endGame("Risiko beendet. Rematch?"));
}

function renderAsshole(room) {
  const data = room.data;
  if (data.exchange?.active) return renderAssholeExchange(room);
  const hand = data.hands[state.playerId] || [];
  const current = room.players[data.turn % room.players.length];
  const needed = data.pile.length ? `${data.pile.length}x höher als ${data.pile[0].rank}` : "neu auslegen";
  return `
    <h2>Arschloch</h2>
    <p class="status">Am Zug: ${escapeHtml(current.name)}. Vorgabe: ${needed}. Rollen entstehen nach der Reihenfolge des Leerwerdens.</p>
    <h3>Stich</h3>
    <div class="card-row">${data.pile.map(cardHtml).join("") || '<p class="tiny">Noch leer.</p>'}</div>
    <h3>Deine Hand</h3>
    <div class="hand">${hand.map((card, index) => `<button class="playing-card ${isRed(card) ? "red-suit" : ""}" data-ass-card="${index}">${card.rank}${card.suit}</button>`).join("")}</div>
    <div class="controls"><button class="button" data-ass-play>Ausgewählte legen</button><button class="button secondary" data-ass-pass>Passen</button></div>
    <div class="panel-grid">${room.players.map((p) => `<div class="mini-panel"><strong>${escapeHtml(p.name)}</strong><p>${(data.hands[p.id] || []).length} Karten</p><p class="tiny">${data.roles[p.id] || ""}</p></div>`).join("")}</div>
  `;
}

function renderAssholeExchange(room) {
  const data = room.data;
  const role = data.roles[state.playerId];
  const canAsk = role === "Präsident" || role === "Vize-Präsident";
  const requested = data.exchange.requests[state.playerId] || [];
  return `
    <h2>Arschloch: Drücken</h2>
    <p class="status">Präsident fragt nach 2 Karten, Vize-Präsident nach 1 Karte. Danach gibt der höhere Rang beliebige Karten zurück.</p>
    <div class="panel-grid">
      ${room.players.map((p) => `<div class="mini-panel"><strong>${escapeHtml(p.name)}</strong><p>${data.roles[p.id] || "keine Rolle"}</p><p class="tiny">${data.exchange.completed.includes(p.id) ? "fertig" : "wartet"}</p></div>`).join("")}
    </div>
    <h3>Deine Hand</h3>
    <div class="hand">${(data.hands[state.playerId] || []).map(cardHtml).join("")}</div>
    ${canAsk ? `
      <div class="controls">
        <select class="select" data-ex-rank-1>${assholeRanks.map((rank) => `<option value="${rank}">${rank}</option>`).join("")}</select>
        ${role === "Präsident" ? `<select class="select" data-ex-rank-2>${assholeRanks.map((rank) => `<option value="${rank}">${rank}</option>`).join("")}</select>` : ""}
        <button class="button" data-ex-ask>${requested.length ? "Frage ändern" : "Karten fragen"}</button>
      </div>
      <p class="tiny">Gefragt: ${requested.join(", ") || "noch nichts"}</p>
    ` : `<p class="status">Warte, bis Präsident und Vize-Präsident ihre Kartenfragen abschließen.</p>`}
    <button class="button secondary" data-ex-ready>Drücken abschließen</button>
  `;
}

let selectedAssholeCards = new Set();

function bindAsshole(room) {
  if (room.data.exchange?.active) {
    document.querySelector("[data-ex-ask]")?.addEventListener("click", () => {
      updateRoom((next) => {
        const role = next.data.roles[state.playerId];
        const ranksToAsk = [document.querySelector("[data-ex-rank-1]")?.value];
        if (role === "Präsident") ranksToAsk.push(document.querySelector("[data-ex-rank-2]")?.value);
        next.data.exchange.requests[state.playerId] = ranksToAsk.filter(Boolean);
        applyAssholeExchange(next, state.playerId, ranksToAsk.filter(Boolean));
      });
    });
    document.querySelector("[data-ex-ready]")?.addEventListener("click", () => {
      updateRoom((next) => {
        if (!next.data.exchange.completed.includes(state.playerId)) next.data.exchange.completed.push(state.playerId);
        if (next.data.exchange.completed.length === next.players.length) {
          next.data.exchange.active = false;
          const starter = next.players.find((p) => next.data.roles[p.id] === "Arschloch") || next.players[0];
          next.data.turn = next.players.indexOf(starter);
          next.log.unshift("Drücken abgeschlossen. Das Arschloch beginnt.");
        }
      });
    });
    return;
  }
  selectedAssholeCards = new Set();
  document.querySelectorAll("[data-ass-card]").forEach((card) => card.addEventListener("click", () => {
    const index = Number(card.dataset.assCard);
    if (selectedAssholeCards.has(index)) {
      selectedAssholeCards.delete(index);
      card.style.outline = "";
    } else {
      selectedAssholeCards.add(index);
      card.style.outline = "3px solid var(--brand)";
    }
  }));
  document.querySelector("[data-ass-play]")?.addEventListener("click", () => {
    updateRoom((next) => {
      const data = next.data;
      const current = next.players[data.turn % next.players.length];
      if (current.id !== state.playerId) return;
      const indices = [...selectedAssholeCards].sort((a, b) => b - a);
      const picked = indices.map((i) => data.hands[state.playerId][i]);
      if (!picked.length || !picked.every((card) => card.rank === picked[0].rank)) return;
      if (data.pile.length && (picked.length !== data.pile.length || assholeRanks.indexOf(picked[0].rank) <= assholeRanks.indexOf(data.pile[0].rank))) return;
      indices.forEach((i) => data.hands[state.playerId].splice(i, 1));
      data.pile = picked;
      data.pass = [];
      if (!data.hands[state.playerId].length && !data.finished.includes(state.playerId)) data.finished.push(state.playerId);
      assignAssholeRoles(next);
      data.turn += 1;
    });
  });
  document.querySelector("[data-ass-pass]")?.addEventListener("click", () => {
    updateRoom((next) => {
      const data = next.data;
      const current = next.players[data.turn % next.players.length];
      if (current.id !== state.playerId) return;
      if (!data.pass.includes(state.playerId)) data.pass.push(state.playerId);
      const active = next.players.filter((p) => !data.finished.includes(p.id));
      if (data.pass.length >= active.length - 1) {
        data.pile = [];
        data.pass = [];
      }
      data.turn += 1;
    });
  });
}

function applyAssholeExchange(room, askerId, requestedRanks) {
  const data = room.data;
  const askerRole = data.roles[askerId];
  const giverRole = askerRole === "Präsident" ? "Arschloch" : "Vize-Arschloch";
  const giver = room.players.find((p) => data.roles[p.id] === giverRole);
  if (!giver) return;
  const giverHand = data.hands[giver.id];
  const askerHand = data.hands[askerId];
  const taken = [];
  requestedRanks.forEach((rank) => {
    const matching = giverHand.filter((card) => card.rank === rank);
    if (matching.length === 1) {
      const index = giverHand.findIndex((card) => card.rank === rank);
      taken.push(...giverHand.splice(index, 1));
    }
  });
  if (!taken.length) return;
  askerHand.push(...taken);
  askerHand.sort((a, b) => assholeRanks.indexOf(a.rank) - assholeRanks.indexOf(b.rank));
  const returnCards = askerHand.slice(0, taken.length);
  returnCards.forEach((card) => {
    const index = askerHand.indexOf(card);
    if (index >= 0) giverHand.push(...askerHand.splice(index, 1));
  });
  giverHand.sort((a, b) => assholeRanks.indexOf(a.rank) - assholeRanks.indexOf(b.rank));
}

function assignAssholeRoles(room) {
  const data = room.data;
  if (data.finished.length < room.players.length - 1) return;
  const last = room.players.find((p) => !data.finished.includes(p.id))?.id;
  const order = [...data.finished, last].filter(Boolean);
  const labels = ["Präsident", "Vize-Präsident", "Vize-Arschloch", "Arschloch"];
  order.forEach((pid, index) => data.roles[pid] = labels[index] || `${index + 1}. Platz`);
  room.lastAssholeRoles = { ...data.roles };
  room.phase = "ended";
  room.log.unshift(`Runde beendet: ${order.map((pid) => `${room.players.find((p) => p.id === pid).name} = ${data.roles[pid]}`).join(", ")}. Nächste Runde enthält das Drücken.`);
}

function cardHtml(card) {
  if (!card) return `<div class="playing-card">?</div>`;
  return `<div class="playing-card ${isRed(card) ? "red-suit" : ""}">${card.rank}${card.suit}</div>`;
}

function isRed(card) {
  return card.suit === "♥" || card.suit === "♦";
}

function range(length) {
  return Array.from({ length }, (_, index) => index);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  })[char]);
}

function showToast(message) {
  const toast = document.querySelector("[data-toast]");
  if (toast) toast.textContent = message;
}

setInterval(pollRoom, 1000);
render();
