import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GAME_REFERENCE_BOARDS,
  filterGameReferences,
} from './gameReferences';

test('GAME_REFERENCE_BOARDS covers all 6 visual pillars with valid Steam benchmark links and Unity recipes', () => {
  assert.equal(GAME_REFERENCE_BOARDS.length, 6);

  for (const board of GAME_REFERENCE_BOARDS) {
    assert.ok(board.title.length > 0);
    assert.ok(board.unityRecipe.length > 10);
    assert.ok(board.keyTakeaways.length >= 3);
    assert.ok(board.benchmarkGames.length >= 2);
    for (const game of board.benchmarkGames) {
      assert.ok(
        game.steamUrl.startsWith('https://store.steampowered.com/app/'),
        `Expected valid Steam URL for ${game.title}`,
      );
    }
  }
});

test('filterGameReferences scopes boards cleanly by build stage', () => {
  assert.equal(filterGameReferences('all').length, 6);
  assert.equal(filterGameReferences('environment').length, 1);
  assert.equal(filterGameReferences('buildings').length, 2);
  assert.equal(filterGameReferences('monsters').length, 2);
  assert.equal(filterGameReferences('biomes').length, 1);
});
