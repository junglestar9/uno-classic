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

console.log("UNO Classic engine tests passed.");
