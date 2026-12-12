"use strict";
const assert = require("node:assert/strict");
const UNO = require("../game-engine.js");

assert.equal(UNO.makeDeck().length, 108, "classic deck must contain 108 cards");
const game = UNO.createGame(["A", "B", "C", "D"]);
assert.equal(game.players.length, 4);
assert.ok(game.players.every(p => p.hand.length === 7));
assert.equal(game.drawPile.length + game.discardPile.length + game.players.reduce((n, p) => n + p.hand.length, 0), 108);
assert.equal(game.discardPile[0].type, UNO.TYPES.NUMBER, "opening card is a number card");

// Every +4 is immediately resolved: four cards drawn, next player skipped, no challenge phase.
const g4 = UNO.createGame(["A", "B", "C"]);
g4.players[0].hand = [{ id: "w4", color: null, type: UNO.TYPES.WILD_DRAW_FOUR }, { id: "keep4", color: "green", type: UNO.TYPES.NUMBER, value: 5 }];
g4.players[1].hand = [];
g4.currentPlayer = 0;
const before4 = g4.players[1].hand.length;
UNO.playCard(g4, 0, "w4", "blue");
assert.equal(g4.players[1].hand.length, before4 + 4);
assert.equal(g4.currentPlayer, 2);
assert.equal(g4.lastAction, "draw_four_resolved");
assert.equal(g4.pendingDraw, 0);

// +2 also resolves immediately and skips the next player.
const g2 = UNO.createGame(["A", "B", "C"]);
g2.players[0].hand = [{ id: "d2", color: "red", type: UNO.TYPES.DRAW_TWO }, { id: "keep2", color: "green", type: UNO.TYPES.NUMBER, value: 5 }];
g2.currentPlayer = 0;
g2.currentColor = "red";
g2.discardPile = [{ id: "top2", color: "red", type: UNO.TYPES.NUMBER, value: 1 }];
const before2 = g2.players[1].hand.length;
UNO.playCard(g2, 0, "d2");
assert.equal(g2.players[1].hand.length, before2 + 2);
assert.equal(g2.currentPlayer, 2);

// In a two-player game, Reverse acts like Skip and returns the turn to the player who played it.
const g2p = UNO.createGame(["A", "B"]);
g2p.players[0].hand = [{ id: "rev", color: "red", type: UNO.TYPES.REVERSE }, { id: "keeprev", color: "green", type: UNO.TYPES.NUMBER, value: 5 }];
g2p.currentPlayer = 0;
g2p.currentColor = "red";
g2p.discardPile = [{ id: "toprev", color: "red", type: UNO.TYPES.NUMBER, value: 1 }];
UNO.playCard(g2p, 0, "rev");
assert.equal(g2p.currentPlayer, 0);
assert.equal(g2p.direction, -1);


// After drawing, only the newly drawn card may be played; otherwise the player passes.
const gd = UNO.createGame(["A", "B"]);
gd.players[0].hand = [
  { id: "old", color: "red", type: UNO.TYPES.NUMBER, value: 3 }
];
gd.drawPile = [{ id: "drawn", color: "red", type: UNO.TYPES.NUMBER, value: 8 }];
gd.discardPile = [{ id: "top", color: "red", type: UNO.TYPES.NUMBER, value: 3 }];
gd.currentColor = "red";
gd.currentPlayer = 0;
const drawResult = UNO.drawCard(gd, 0);
assert.equal(drawResult.drawnCard.id, "drawn");
assert.throws(() => UNO.playCard(gd, 0, "old"), /只能打出刚抽到/);
UNO.playCard(gd, 0, "drawn");
assert.equal(gd.currentPlayer, 1);

// Three-player Skip skips exactly the next player.
const gs = UNO.createGame(["A", "B", "C"]);
gs.players[0].hand = [{ id: "skip", color: "yellow", type: UNO.TYPES.SKIP }, { id: "skipKeep", color: "blue", type: UNO.TYPES.NUMBER, value: 2 }];
gs.currentPlayer = 0;
gs.currentColor = "yellow";
gs.discardPile = [{ id: "skipTop", color: "yellow", type: UNO.TYPES.NUMBER, value: 1 }];
UNO.playCard(gs, 0, "skip");
assert.equal(gs.currentPlayer, 2);

// Three-player Reverse changes direction and sends play to the previous seat.
const gr = UNO.createGame(["A", "B", "C"]);
gr.players[0].hand = [{ id: "reverse3", color: "green", type: UNO.TYPES.REVERSE }, { id: "reverseKeep", color: "blue", type: UNO.TYPES.NUMBER, value: 2 }];
gr.currentPlayer = 0;
gr.currentColor = "green";
gr.discardPile = [{ id: "reverseTop", color: "green", type: UNO.TYPES.NUMBER, value: 1 }];
UNO.playCard(gr, 0, "reverse3");
assert.equal(gr.direction, -1);
assert.equal(gr.currentPlayer, 2);

// Wild card applies the selected color.
const gw = UNO.createGame(["A", "B"]);
gw.players[0].hand = [{ id: "wild", color: null, type: UNO.TYPES.WILD }, { id: "wildKeep", color: "green", type: UNO.TYPES.NUMBER, value: 2 }];
gw.currentPlayer = 0;
UNO.playCard(gw, 0, "wild", "blue");
assert.equal(gw.currentColor, "blue");
assert.equal(gw.currentPlayer, 1);

// Playing the final card ends the game and records the winner.
const win = UNO.createGame(["A", "B"]);
win.players[0].hand = [{ id: "winning", color: "red", type: UNO.TYPES.NUMBER, value: 7 }];
win.currentPlayer = 0;
win.currentColor = "red";
win.discardPile = [{ id: "winTop", color: "red", type: UNO.TYPES.NUMBER, value: 1 }];
UNO.playCard(win, 0, "winning");
assert.equal(win.status, "finished");
assert.equal(win.winner, win.players[0].id);

// Players cannot act out of turn or play an illegal card.
const illegal = UNO.createGame(["A", "B"]);
assert.throws(() => UNO.drawCard(illegal, 1), /不是该玩家的回合/);
illegal.players[0].hand = [{ id: "illegal", color: "yellow", type: UNO.TYPES.NUMBER, value: 8 }];
illegal.currentColor = "red";
illegal.discardPile = [{ id: "illegalTop", color: "red", type: UNO.TYPES.NUMBER, value: 1 }];
assert.throws(() => UNO.playCard(illegal, 0, "illegal"), /不能打出/);

// When the draw pile is empty, recycle the discard pile while keeping its top card.
const recycle = UNO.createGame(["A", "B"]);
recycle.players[0].hand = [];
recycle.drawPile = [];
recycle.discardPile = [
  { id: "oldA", color: "red", type: UNO.TYPES.NUMBER, value: 1 },
  { id: "oldB", color: "blue", type: UNO.TYPES.NUMBER, value: 2 },
  { id: "recycleTop", color: "green", type: UNO.TYPES.NUMBER, value: 3 }
];
recycle.currentColor = "green";
recycle.currentPlayer = 0;
const recycledDraw = UNO.drawCard(recycle, 0, { random: () => 0 });
assert.equal(recycledDraw.drawnCard.id, "oldA");
assert.equal(recycle.discardPile.length, 1);
assert.equal(recycle.discardPile[0].id, "recycleTop");

console.log("UNO Classic engine tests passed.");
