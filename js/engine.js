(function () {
  const App = (window.PlatypusApp = window.PlatypusApp || {});
  const { DEFAULT_ADJECTIVES, DEFAULT_NOUNS } = App.data;

  function shuffleArray(items) {
    const arr = items.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function drawRandomSlotNumber() {
    return Math.floor(Math.random() * 8) + 1;
  }

  function getAllNouns(customNouns) {
    const seen = new Set();
    const combined = [];
    const list = (customNouns || []).concat(DEFAULT_NOUNS);
    for (let i = 0; i < list.length; i++) {
      const clean = String(list[i] || '').trim();
      if (clean && !seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase());
        combined.push(clean);
      }
    }
    return combined;
  }

  function computeRolesForStandard(playerCount, seekerTokenIndex, variant) {
    const v = variant || 'koala';
    const safeToken = ((seekerTokenIndex % playerCount) + playerCount) % playerCount;
    const singleSeeker = playerCount === 3 || (v === 'chameleon' && playerCount === 4);
    const seekerIndices = singleSeeker
      ? [safeToken]
      : [safeToken, (safeToken + 1) % playerCount];

    const firstGuideIndex = (seekerIndices[seekerIndices.length - 1] + 1) % playerCount;
    const guideIndices = [];
    for (let offset = 0; offset < playerCount; offset++) {
      const idx = (firstGuideIndex + offset) % playerCount;
      if (seekerIndices.indexOf(idx) === -1) {
        guideIndices.push(idx);
      }
    }
    return { seekerIndices, guideIndices };
  }

  function pickRandomChameleon(guideIndices) {
    if (!guideIndices || guideIndices.length === 0) return null;
    const pos = Math.floor(Math.random() * guideIndices.length);
    return guideIndices[pos];
  }

  function computeNextSeekerTokenIndex(variant, playerCount, currentToken, currentFirstGuide) {
    if (variant === 'dingo') {
      const step = playerCount % 2 === 0 ? 1 : 2;
      return (currentToken + step) % playerCount;
    }
    return currentFirstGuide % playerCount;
  }

  function drawAdjectives(count, deck, discard) {
    let workingDeck = deck.slice();
    let workingDiscard = discard.slice();
    const drawn = [];

    for (let i = 0; i < count; i++) {
      if (workingDeck.length === 0) {
        if (workingDiscard.length === 0) {
          workingDeck = shuffleArray(DEFAULT_ADJECTIVES);
        } else {
          workingDeck = shuffleArray(workingDiscard);
          workingDiscard = [];
        }
      }
      const card = workingDeck.pop();
      if (card) drawn.push(card);
    }
    return { drawn, deck: workingDeck, discard: workingDiscard };
  }

  function createDigitalGame(params) {
    const { variant, sydneyWithDingo, handSize, playerNames, customNouns } = params;
    const shuffledNouns = shuffleArray(getAllNouns(customNouns));
    const boardWords = shuffledNouns.slice(0, 8);
    const reserveCount = variant === 'dingo' || (variant === 'sydney' && sydneyWithDingo) ? 20 : 3;
    const nounReserve = shuffledNouns.slice(8, 8 + reserveCount);
    const nounBox = shuffledNouns.slice(8 + reserveCount);

    const board = boardWords.map((word, index) => ({
      slotNumber: index + 1,
      word,
      eliminated: false,
    }));

    let adjDeck = shuffleArray(DEFAULT_ADJECTIVES);
    let adjDiscard = [];

    const players = playerNames.map((name, idx) => {
      const cleanName = (name || '').trim() || 'Игрок ' + (idx + 1);
      if (variant === 'sydney') {
        return { id: 'p-' + idx, name: cleanName, hand: [] };
      }
      const res = drawAdjectives(handSize, adjDeck, adjDiscard);
      adjDeck = res.deck;
      adjDiscard = res.discard;
      return { id: 'p-' + idx, name: cleanName, hand: res.drawn };
    });

    let seekerIndices = [];
    let guideIndices = [];
    if (variant === 'sydney') {
      guideIndices = [0, 1, 2];
      seekerIndices = players
        .map((_, i) => i)
        .filter((i) => guideIndices.indexOf(i) === -1);
    } else {
      const roles = computeRolesForStandard(players.length, 0, variant);
      seekerIndices = roles.seekerIndices;
      guideIndices = roles.guideIndices;
    }

    const maxRounds =
      variant === 'dingo' || (variant === 'sydney' && sydneyWithDingo) ? null : 4;
    const chameleonIndex = variant === 'chameleon' ? pickRandomChameleon(guideIndices) : null;

    return {
      variant,
      sydneyWithDingo: Boolean(sydneyWithDingo),
      handSize,
      players,
      roundNumber: 1,
      maxRounds,
      score: 0,
      board,
      nounReserve,
      nounBox,
      adjectiveDeck: adjDeck,
      adjectiveDiscard: adjDiscard,
      seekerTokenIndex: 0,
      seekerIndices,
      guideIndices,
      currentGuidePointer: 0,
      secretSlot: drawRandomSlotNumber(),
      currentClues: [],
      lastClue: null,
      lastGuidePassed: false,
      turnCounter: 1,
      screen: variant === 'sydney' ? 'sydney-pick-guides' : 'board-review',
      history: [],
      lastRoundWon: null,
      sydneyCurrentHandSize: handSize,
      chameleonIndex,
      pendingWordFound: null,
    };
  }

  function assignSydneyGuides(state, chosenGuideIndices) {
    let adjDeck = state.adjectiveDeck.slice();
    let adjDiscard = state.adjectiveDiscard.slice();

    state.players.forEach((p) => {
      if (p.hand.length > 0) {
        adjDiscard = adjDiscard.concat(p.hand);
      }
    });

    const updatedPlayers = state.players.map((p, idx) => {
      if (chosenGuideIndices.indexOf(idx) !== -1) {
        const res = drawAdjectives(state.sydneyCurrentHandSize, adjDeck, adjDiscard);
        adjDeck = res.deck;
        adjDiscard = res.discard;
        return Object.assign({}, p, { hand: res.drawn });
      }
      return Object.assign({}, p, { hand: [] });
    });

    const seekerIndices = updatedPlayers
      .map((_, idx) => idx)
      .filter((idx) => chosenGuideIndices.indexOf(idx) === -1);

    return Object.assign({}, state, {
      players: updatedPlayers,
      guideIndices: chosenGuideIndices.slice(),
      seekerIndices,
      currentGuidePointer: 0,
      adjectiveDeck: adjDeck,
      adjectiveDiscard: adjDiscard,
      screen: 'board-review',
    });
  }

  function swapBoardWord(state, slotNumber) {
    const nounBox = state.nounBox.slice();
    const nounReserve = state.nounReserve.slice();

    let replacement = nounBox.length > 0 ? nounBox.shift() : nounReserve.shift();
    if (!replacement) return state;

    const oldSlot = state.board.find((s) => s.slotNumber === slotNumber);
    if (oldSlot) nounBox.push(oldSlot.word);

    const board = state.board.map((s) =>
      s.slotNumber === slotNumber ? Object.assign({}, s, { word: replacement }) : s
    );

    return Object.assign({}, state, { board, nounBox, nounReserve });
  }

  function playGuideClue(state, cardIndex) {
    const guidePlayerIndex = state.guideIndices[state.currentGuidePointer];
    const guide = state.players[guidePlayerIndex];
    if (!guide || cardIndex < 0 || cardIndex >= guide.hand.length) return state;

    const chosenWord = guide.hand[cardIndex];
    let newHand = guide.hand.filter((_, i) => i !== cardIndex);
    let adjDeck = state.adjectiveDeck.slice();
    let adjDiscard = state.adjectiveDiscard.slice();

    const minHandFloor =
      state.variant === 'sydney' ? Math.min(4, state.sydneyCurrentHandSize) : 4;
    if (newHand.length < minHandFloor) {
      const res = drawAdjectives(minHandFloor - newHand.length, adjDeck, adjDiscard);
      adjDeck = res.deck;
      adjDiscard = res.discard;
      newHand = newHand.concat(res.drawn);
    }

    const players = state.players.map((p, idx) =>
      idx === guidePlayerIndex ? Object.assign({}, p, { hand: newHand }) : p
    );

    const clue = {
      id: 'clue-' + state.roundNumber + '-' + state.turnCounter + '-' + Date.now(),
      word: chosenWord,
      guideName: guide.name,
      guideIndex: guidePlayerIndex,
      turnNumber: state.turnCounter,
    };

    return Object.assign({}, state, {
      players,
      adjectiveDeck: adjDeck,
      adjectiveDiscard: adjDiscard,
      currentClues: state.currentClues.concat([clue]),
      lastClue: clue,
      lastGuidePassed: false,
      screen: 'clue-announcement',
    });
  }

  function passGuideTurn(state) {
    if (state.lastGuidePassed) return state;
    const nextPointer = (state.currentGuidePointer + 1) % state.guideIndices.length;
    return Object.assign({}, state, {
      currentGuidePointer: nextPointer,
      lastGuidePassed: true,
      screen: 'guide-gate',
    });
  }

  function eliminateNouns(state, slotNumbers) {
    if (!slotNumbers || slotNumbers.length < 1 || slotNumbers.length > 2) return state;

    const updatedBoard = state.board.map((slot) =>
      slotNumbers.indexOf(slot.slotNumber) !== -1
        ? Object.assign({}, slot, { eliminated: true, eliminatedOnTurn: state.turnCounter })
        : slot
    );

    const secretEliminated = slotNumbers.indexOf(state.secretSlot) !== -1;
    const remainingOpen = updatedBoard.filter((s) => !s.eliminated);
    const wordFound =
      !secretEliminated &&
      remainingOpen.length === 1 &&
      remainingOpen[0].slotNumber === state.secretSlot;

    const secretSlotObj = updatedBoard.find((s) => s.slotNumber === state.secretSlot);
    const seekerNames = state.seekerIndices.map((i) => state.players[i].name);
    const guideNames = state.guideIndices.map((i) => state.players[i].name);

    if ((secretEliminated || wordFound) && state.variant === 'chameleon') {
      return Object.assign({}, state, {
        board: updatedBoard,
        pendingWordFound: wordFound,
        screen: 'chameleon-vote',
      });
    }

    if (secretEliminated) {
      const summary = {
        roundNumber: state.roundNumber,
        secretSlot: state.secretSlot,
        secretWord: secretSlotObj.word,
        won: false,
        pointsEarned: 0,
        eliminatedWrongWord: secretSlotObj.word,
        clues: state.currentClues.slice(),
        seekerNames,
        guideNames,
      };
      return Object.assign({}, state, {
        board: updatedBoard,
        history: state.history.concat([summary]),
        lastRoundWon: false,
        screen: 'round-result',
      });
    }

    if (wordFound) {
      const summary = {
        roundNumber: state.roundNumber,
        secretSlot: state.secretSlot,
        secretWord: secretSlotObj.word,
        won: true,
        pointsEarned: 1,
        clues: state.currentClues.slice(),
        seekerNames,
        guideNames,
      };
      return Object.assign({}, state, {
        board: updatedBoard,
        score: state.score + 1,
        history: state.history.concat([summary]),
        lastRoundWon: true,
        screen: 'round-result',
      });
    }

    const nextPointer = (state.currentGuidePointer + 1) % state.guideIndices.length;
    return Object.assign({}, state, {
      board: updatedBoard,
      currentGuidePointer: nextPointer,
      turnCounter: state.turnCounter + 1,
      lastGuidePassed: false,
      screen: 'guide-gate',
    });
  }

  function resolveChameleonVote(state, accusedPlayerIndex) {
    const secretSlotObj = state.board.find((s) => s.slotNumber === state.secretSlot);
    const seekerNames = state.seekerIndices.map((i) => state.players[i].name);
    const guideNames = state.guideIndices.map((i) => state.players[i].name);

    const wordFound = state.pendingWordFound === true;
    const caught = state.chameleonIndex !== null && accusedPlayerIndex === state.chameleonIndex;
    const pointsEarned = (wordFound ? 1 : 0) + (caught ? 1 : 0);

    const chameleonName =
      state.chameleonIndex !== null && state.players[state.chameleonIndex]
        ? state.players[state.chameleonIndex].name
        : undefined;
    const accusedName = state.players[accusedPlayerIndex]
      ? state.players[accusedPlayerIndex].name
      : undefined;

    const summary = {
      roundNumber: state.roundNumber,
      secretSlot: state.secretSlot,
      secretWord: secretSlotObj.word,
      won: wordFound,
      pointsEarned,
      clues: state.currentClues.slice(),
      seekerNames,
      guideNames,
      chameleonName,
      accusedName,
      chameleonCaught: caught,
    };

    return Object.assign({}, state, {
      score: state.score + pointsEarned,
      history: state.history.concat([summary]),
      lastRoundWon: pointsEarned > 0,
      pendingWordFound: null,
      screen: 'round-result',
    });
  }

  function advanceToNextRound(state) {
    const isDingoStyle =
      state.variant === 'dingo' || (state.variant === 'sydney' && state.sydneyWithDingo);

    if (isDingoStyle && state.lastRoundWon === false) {
      return Object.assign({}, state, { screen: 'game-over' });
    }
    if (!isDingoStyle && state.maxRounds !== null && state.roundNumber >= state.maxRounds) {
      return Object.assign({}, state, { screen: 'game-over' });
    }

    const adjDiscard = state.adjectiveDiscard.concat(state.currentClues.map((c) => c.word));
    const nounReserve = state.nounReserve.slice();
    let nounBox = state.nounBox.slice();
    let nextNoun = nounReserve.shift();
    if (!nextNoun && nounBox.length > 0) nextNoun = nounBox.shift();
    if (!nextNoun) {
      const onBoard = new Set(state.board.map((b) => b.word));
      const refreshed = shuffleArray(DEFAULT_NOUNS.filter((w) => !onBoard.has(w)));
      nextNoun = refreshed.shift() || 'Утконос';
      nounBox = refreshed;
    }

    const nextBoard = state.board.map((slot) =>
      slot.slotNumber === state.secretSlot
        ? { slotNumber: slot.slotNumber, word: nextNoun, eliminated: false }
        : { slotNumber: slot.slotNumber, word: slot.word, eliminated: false }
    );

    const nextRound = state.roundNumber + 1;
    const nextSecretSlot = drawRandomSlotNumber();

    if (state.variant === 'sydney') {
      const nextSydneyHandSize = Math.max(3, state.sydneyCurrentHandSize - 1);
      return Object.assign({}, state, {
        roundNumber: nextRound,
        board: nextBoard,
        nounReserve,
        nounBox,
        adjectiveDiscard: adjDiscard,
        secretSlot: nextSecretSlot,
        currentClues: [],
        lastClue: null,
        lastGuidePassed: false,
        turnCounter: 1,
        lastRoundWon: null,
        sydneyCurrentHandSize: nextSydneyHandSize,
        screen: 'sydney-pick-guides',
      });
    }

    const nextTokenIndex = computeNextSeekerTokenIndex(
      state.variant,
      state.players.length,
      state.seekerTokenIndex,
      state.guideIndices[0]
    );
    const roles = computeRolesForStandard(state.players.length, nextTokenIndex, state.variant);
    const nextChameleonIndex =
      state.variant === 'chameleon' ? pickRandomChameleon(roles.guideIndices) : null;

    return Object.assign({}, state, {
      roundNumber: nextRound,
      board: nextBoard,
      nounReserve,
      nounBox,
      adjectiveDiscard: adjDiscard,
      seekerTokenIndex: nextTokenIndex,
      seekerIndices: roles.seekerIndices,
      guideIndices: roles.guideIndices,
      currentGuidePointer: 0,
      secretSlot: nextSecretSlot,
      currentClues: [],
      lastClue: null,
      lastGuidePassed: false,
      turnCounter: 1,
      lastRoundWon: null,
      chameleonIndex: nextChameleonIndex,
      pendingWordFound: null,
      screen: 'board-review',
    });
  }

  function createPaperModeState(params) {
    const { variant, handSize, playerNames, customNouns } = params;
    const shuffledNouns = shuffleArray(getAllNouns(customNouns));
    const board = shuffledNouns.slice(0, 8);
    const reserveCount = variant === 'dingo' ? 20 : 3;
    const reserve = shuffledNouns.slice(8, 8 + reserveCount);
    const nounBox = shuffledNouns.slice(8 + reserveCount);

    let adjDeck = shuffleArray(DEFAULT_ADJECTIVES);
    const hands = playerNames.map((name) => {
      const words = adjDeck.slice(0, handSize);
      adjDeck = adjDeck.slice(handSize);
      return { playerName: name, words, viewed: false };
    });

    return {
      variant,
      handSize,
      playerNames: playerNames.slice(),
      roundNumber: 1,
      maxRounds: variant === 'dingo' ? null : 4,
      score: 0,
      board,
      reserve,
      nounBox,
      adjectiveDeck: adjDeck,
      seekerTokenIndex: 0,
      secretSlot: drawRandomSlotNumber(),
      hands,
      activeHandIndex: 0,
      screen: 'paper-board',
      history: [],
    };
  }

  App.engine = {
    shuffleArray,
    drawRandomSlotNumber,
    getAllNouns,
    computeRolesForStandard,
    computeNextSeekerTokenIndex,
    createDigitalGame,
    assignSydneyGuides,
    swapBoardWord,
    playGuideClue,
    passGuideTurn,
    eliminateNouns,
    resolveChameleonVote,
    advanceToNextRound,
    createPaperModeState,
  };
})();
