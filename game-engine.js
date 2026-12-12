/* UNO Classic core engine. Pure rules layer; persistence/realtime belongs to the app layer. */
(function (root) {
  "use strict";

  const COLORS = ["red", "yellow", "green", "blue"];
  const TYPES = { NUMBER: "number", SKIP: "skip", REVERSE: "reverse", DRAW_TWO: "draw2", WILD: "wild", WILD_DRAW_FOUR: "wild4" };

  function makeDeck() {
    const deck = [];
    let id = 0;
    for (const color of COLORS) {
      deck.push({ id: "c" + id++, color, type: TYPES.NUMBER, value: 0 });
      for (let n = 1; n <= 9; n++) {
        deck.push({ id: "c" + id++, color, type: TYPES.NUMBER, value: n });
        deck.push({ id: "c" + id++, color, type: TYPES.NUMBER, value: n });
      }
      for (const type of [TYPES.SKIP, TYPES.REVERSE, TYPES.DRAW_TWO]) {
        deck.push({ id: "c" + id++, color, type });
        deck.push({ id: "c" + id++, color, type });
      }
    }
    for (let i = 0; i < 4; i++) {
      deck.push({ id: "c" + id++, color: null, type: TYPES.WILD });
      deck.push({ id: "c" + id++, color: null, type: TYPES.WILD_DRAW_FOUR });
    }
    return deck;
  }

  function shuffle(cards, random) {
    const out = cards.slice();
    const rng = random || Math.random;
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function requirePlayer(game, playerIndex) {
    if (!Number.isInteger(playerIndex) || playerIndex !== game.currentPlayer) {
      throw new Error("现在不是该玩家的回合");
    }
    if (!game.players[playerIndex]) throw new Error("玩家不存在");
  }

  function recycleDrawPile(game, random) {
    if (game.drawPile.length || game.discardPile.length <= 1) return;
    const top = game.discardPile.pop();
    game.drawPile = shuffle(game.discardPile, random);
    game.discardPile = [top];
  }

  function takeCards(game, count, random) {
    const cards = [];
    for (let i = 0; i < count; i++) {
      recycleDrawPile(game, random);
      if (!game.drawPile.length) break;
      cards.push(game.drawPile.pop());
    }
    return cards;
  }

  function nextIndex(game, from, steps) {
    const direction = game.direction;
    return (from + direction * steps + game.players.length * steps) % game.players.length;
  }

  function createGame(playerNames, options) {
    if (!Array.isArray(playerNames) || playerNames.length < 2 || playerNames.length > 20) {
      throw new Error("UNO Classic 支持 2 至 20 位玩家");
    }
    const random = options && options.random;
    const deck = shuffle(makeDeck(), random);
    const players = playerNames.map((name, index) => ({
      id: "p" + (index + 1),
      name: String(name || ("玩家" + (index + 1))),
      hand: [],
      saidUno: false
    }));
    for (let n = 0; n < 7; n++) {
      for (const player of players) player.hand.push(deck.pop());
    }
    const discardPile = [];
    let first;
    do {
      first = deck.pop();
      if (first && first.type !== TYPES.NUMBER) deck.unshift(first);
    } while (first && first.type !== TYPES.NUMBER);
    if (!first) throw new Error("无法抽取起始牌");
    discardPile.push(first);

    return {
      status: "playing",
      players,
      drawPile: deck,
      discardPile,
      currentPlayer: 0,
      direction: 1,
      currentColor: first.color,
      pendingDraw: 0,
      drawnCardId: null,
      winner: null,
      lastAction: "game_started"
    };
  }

  function isPlayable(game, card) {
    if (!card || !game || game.status !== "playing") return false;
    const top = game.discardPile[game.discardPile.length - 1];
    return card.type === TYPES.WILD ||
      card.type === TYPES.WILD_DRAW_FOUR ||
      card.color === game.currentColor ||
      (card.type === top.type && card.type === TYPES.NUMBER && card.value === top.value) ||
      (card.type === top.type && card.type !== TYPES.NUMBER);
  }

  function playCard(game, playerIndex, cardId, chosenColor, options) {
    requirePlayer(game, playerIndex);
    if (game.pendingDraw) throw new Error("必須先完成抽牌，不能疊加 +2 或 +4");
    const player = game.players[playerIndex];
    const cardIndex = player.hand.findIndex(c => c.id === cardId);
    if (cardIndex < 0) throw new Error("手牌中找不到這張牌");
    const card = player.hand[cardIndex];
    if (game.drawnCardId && cardId !== game.drawnCardId) throw new Error("抽牌后只能打出刚抽到的那张牌");
    if (!isPlayable(game, card)) throw new Error("這張牌目前不能打出");
    if ((card.type === TYPES.WILD || card.type === TYPES.WILD_DRAW_FOUR) && !COLORS.includes(chosenColor)) {
      throw new Error("万能牌必须选择红、黄、绿或蓝色");
    }

    player.hand.splice(cardIndex, 1);
    game.drawnCardId = null;
    player.saidUno = false;
    game.discardPile.push(card);
    game.currentColor = card.color || chosenColor;
    game.lastAction = "card_played";

    if (player.hand.length === 0) {
      game.status = "finished";
      game.winner = player.id;
      game.lastAction = "game_won";
      return game;
    }

    let steps = 1;
    if (card.type === TYPES.SKIP) steps = 2;
    if (card.type === TYPES.REVERSE) {
      game.direction *= -1;
      steps = game.players.length === 2 ? 2 : 1;
    }
    if (card.type === TYPES.DRAW_TWO) {
      const target = nextIndex(game, playerIndex, 1);
      game.players[target].hand.push(...takeCards(game, 2, options && options.random));
      steps = 2;
      game.lastAction = "draw_two_resolved";
    }
    if (card.type === TYPES.WILD_DRAW_FOUR) {
      const target = nextIndex(game, playerIndex, 1);
      game.players[target].hand.push(...takeCards(game, 4, options && options.random));
      steps = 2;
      game.lastAction = "draw_four_resolved";
    }
    game.currentPlayer = nextIndex(game, playerIndex, steps);
    return game;
  }

  function drawCard(game, playerIndex, options) {
    requirePlayer(game, playerIndex);
    if (game.pendingDraw) throw new Error("抽牌惩罚已直接结算，不可叠加");
    const player = game.players[playerIndex];
    const cards = takeCards(game, 1, options && options.random);
    if (!cards.length) throw new Error("牌堆和弃牌堆都没有可抽取的牌");
    player.hand.push(cards[0]);
    game.drawnCardId = cards[0].id;
    player.saidUno = false;
    game.lastAction = "card_drawn";
    return { game, drawnCard: cards[0], canPlayDrawnCard: isPlayable(game, cards[0]) };
  }

  function passAfterDraw(game, playerIndex) {
    requirePlayer(game, playerIndex);
    game.drawnCardId = null;
    game.currentPlayer = nextIndex(game, playerIndex, 1);
    game.lastAction = "turn_passed_after_draw";
    return game;
  }

  function callUno(game, playerIndex) {
    const player = game.players[playerIndex];
    if (!player) throw new Error("玩家不存在");
    if (player.hand.length !== 1) throw new Error("只有剩下一张手牌时才能喊 UNO");
    player.saidUno = true;
    game.lastAction = "uno_called";
    return game;
  }

  function getPublicState(game) {
    return {
      status: game.status,
      players: game.players.map(p => ({ id: p.id, name: p.name, cardCount: p.hand.length })),
      topCard: game.discardPile[game.discardPile.length - 1],
      currentColor: game.currentColor,
      currentPlayer: game.currentPlayer,
      direction: game.direction,
      winner: game.winner,
      lastAction: game.lastAction,
      drawPileCount: game.drawPile.length
    };
  }

  const api = { COLORS, TYPES, makeDeck, shuffle, createGame, isPlayable, playCard, drawCard, passAfterDraw, callUno, getPublicState };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.UNOClassicEngine = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
