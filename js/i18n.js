(function () {
  const App = (window.PlatypusApp = window.PlatypusApp || {});
  const data = App.data;

  // 312 English nouns aligned 1-to-1 with App.data.DEFAULT_NOUNS (Russian)
  const DEFAULT_NOUNS_EN = [
    // Official rulebook cards
    'Platypus',
    'Litter Box',
    'Diaper',
    'Ostrich',
    'Dracula',
    'Julius Caesar',
    'Loch Ness Monster',
    'Wonder Woman',
    'Mismatched Sock',
    'Darth Vader',

    // Animals and creatures
    'Koala',
    'Kangaroo',
    'Wild Dingo',
    'Chameleon',
    'Octopus',
    'Unicorn',
    'Skunk',
    'Sloth',
    'Penguin',
    'Jellyfish',
    'Hedgehog',
    'Beaver',
    'Flamingo',
    'Pigeon',
    'Mole',
    'Crocodile',
    'Parrot',
    'Mosquito',
    'Snail',
    'Cockroach',
    'Capybara',
    'Dinosaur',
    'Yeti',
    'Werewolf',
    'Ghost',
    'Zombie',
    'Raccoon',
    'Otter',
    'Walrus',
    'Giraffe',
    'Hippo',
    'Rhino',
    'Dolphin',
    'Shark',
    'Whale',
    'Scorpion',
    'Praying Mantis',
    'Firefly',
    'Turtle',
    'Frog',
    'Owl',
    'Peacock',
    'Raven',
    'Seagull',
    'Bat',
    'Hamster',
    'Llama',
    'Alpaca',
    'Camel',
    'Meerkat',
    'Panda',
    'Red Panda',
    'Porcupine',
    'Armadillo',
    'Dragon',
    'Griffin',
    'Phoenix',
    'Kraken',

    // Characters, professions, and famous figures
    'Sherlock Holmes',
    'Cleopatra',
    'Napoleon',
    'Albert Einstein',
    'Santa Claus',
    'Baba Yaga',
    'Pirate',
    'Ninja',
    'Clown',
    'Astronaut',
    'Magician',
    'Viking',
    'Mermaid',
    'Superman',
    'Harry Potter',
    'Robot Vacuum',
    'Gladiator',
    'Mummy',
    'Genie in a Lamp',
    'Snowman',
    'Batman',
    'Spider-Man',
    'Shrek',
    'Yoda',
    'James Bond',
    'Robin Hood',
    'Don Quixote',
    'Frankenstein',
    'Immortal Lich',
    'Three-Headed Dragon',
    'Snow Maiden',
    'Mozart',
    'Leonardo da Vinci',
    'Charlie Chaplin',
    'Marilyn Monroe',
    'Cowboy',
    'Samurai',
    'Knight',
    'Witch',
    'Alien',
    'Vampire',
    'Gnome',
    'Elf',
    'Troll',
    'Dentist',
    'Firefighter',
    'Chef',
    'Detective',
    'Astrologer',
    'DJ',
    'Ballerina',
    'Archaeologist',
    'Beekeeper',

    // Everyday objects, gadgets, and tools
    'Toothbrush',
    'Alarm Clock',
    'Plunger',
    'Umbrella',
    'Vacuum Cleaner',
    'Kettle',
    'Clothes Iron',
    'Toilet Paper',
    'Corkscrew',
    'Flashlight',
    'Mirror',
    'Pillow',
    'Glasses',
    'Suitcase',
    'Duct Tape',
    'Paperclip',
    'Mousetrap',
    'Candle',
    'Compass',
    'Magnet',
    'Broom',
    'Cooking Pot',
    'Thermos',
    'Weighing Scale',
    'Headphones',
    'Smartphone',
    'Calculator',
    'Battery',
    'Extension Cord',
    'TV Remote',
    'Microwave',
    'Toaster',
    'Blender',
    'Hair Dryer',
    'Washing Machine',
    'Refrigerator',
    'Sewing Machine',
    'Stapler',
    'Hole Punch',
    'Drafting Compass',
    'Eraser',
    'Globe',
    'Hourglass',
    'Thermometer',
    'Binoculars',
    'Microscope',
    'Telescope',
    'Kettlebell',
    'Dumbbell',
    'Jump Rope',
    'Sleeping Bag',
    'Hammock',
    'Stool',
    'Stepladder',
    'Clothespin',
    'Coat Hanger',
    'Hairbrush',
    'Loofah',
    'Rubber Duck',
    'Matches',
    'Lighter',
    'Fire Extinguisher',
    'Safe',
    'Handcuffs',
    'Piggy Bank',
    'Matryoshka Doll',
    "Rubik's Cube",
    'Boomerang',
    'Slingshot',
    'Fishing Rod',
    'Whistle',
    'Megaphone',
    'Drum',
    'Accordion',
    'Bagpipes',
    'Violin',
    'Electric Guitar',

    // Food, drinks, and plants
    'Pizza',
    'Garlic',
    'Ice Cream',
    'Watermelon',
    'Cactus',
    'Banana',
    'Cucumber',
    'Blue Cheese',
    'Coffee',
    'Chewing Gum',
    'Popcorn',
    'Dumpling',
    'Pickle',
    'Lemon',
    'Chocolate',
    'Burger',
    'Chili Pepper',
    'Cotton Candy',
    'Sushi',
    'Borscht',
    'Pineapple',
    'Coconut',
    'Avocado',
    'Pomegranate',
    'Broccoli',
    'Onion',
    'Pumpkin',
    'Fly Agaric Mushroom',
    'Dandelion',
    'Stinging Nettle',
    'Bamboo',
    'Palm Tree',
    'Bonsai',
    'Shawarma',
    'Hot Dog',
    'Croissant',
    'Donut',
    'Pancake',
    'Cold Soup',
    'Meat Jelly',
    'Condensed Milk',
    'Honey',
    'Wasabi',
    'Mustard',
    'Ketchup',
    'Potato Chips',
    'Sunflower Seeds',
    'Crouton',
    'Gummy Candy',
    'Marshmallow',
    'Lemonade',
    'Kvass',
    'Energy Drink',
    'Tea Bag',

    // Places, transport, clothing, and phenomena
    'Submarine',
    'Hot Air Balloon',
    'Roller Coaster',
    'Volcano',
    'Rainbow',
    'Tornado',
    'Iceberg',
    'Pyramid',
    'Eiffel Tower',
    'Elevator',
    'Tram',
    'Bicycle',
    'Skateboard',
    'Trampoline',
    'Tent',
    'Lighthouse',
    'Disco Ball',
    'Fireworks',
    'Shadow',
    'Dream',
    'Subway',
    'Escalator',
    'Tractor',
    'Blimp',
    'Rocket',
    'Satellite',
    'Icebreaker Ship',
    'Kick Scooter',
    'Parachute',
    'Catapult',
    'Helmet',
    'Crown',
    'Sombrero',
    'Felt Boots',
    'Swim Fins',
    'Onesie Pajamas',
    'Necktie',
    'Masquerade Mask',
    'Northern Lights',
    'Eclipse',
    'Lightning',
    'Mirage',
    'Avalanche',
    'Geyser',
    'Swamp',
    'Desert',
    'Cave',
    'Labyrinth',
    'Ferris Wheel',
    'Water Park',
    'Circus',
    'Library',
    'Museum',
    'Attic',
    'Waiting Line',
    'Traffic Jam',
    'Monday',
    'Vacation',
    'Deja Vu',
    'Secret',
  ];

  // 288 English adjectives aligned 1-to-1 with App.data.DEFAULT_ADJECTIVES (Russian)
  const DEFAULT_ADJECTIVES_EN = [
    // Official rulebook cards
    'Magnificent',
    'Sweet',
    'Annoying',
    'Eccentric',
    'Hairy',
    'Acidic',
    'Disposable',
    'Alive',
    'Mysterious',
    'Biodegradable',
    'Smelly',

    // Physical properties, shape, and textures
    'Soft',
    'Sticky',
    'Slippery',
    'Prickly',
    'Heavy',
    'Lightweight',
    'Hot',
    'Icy',
    'Wet',
    'Dry',
    'Fragile',
    'Sturdy',
    'Sharp',
    'Smooth',
    'Fluffy',
    'Rough',
    'Flexible',
    'Hard',
    'Transparent',
    'Shiny',
    'Dusty',
    'Rusty',
    'Inflatable',
    'Foldable',
    'Pocket-Sized',
    'Giant',
    'Tiny',
    'Long',
    'Round',
    'Square',
    'Flat',
    'Striped',
    'Spotted',
    'Colorful',
    'Dark',
    'Bright',
    'Invisible',
    'Wooden',
    'Metallic',
    'Rubber',
    'Plastic',
    'Glass',
    'Paper',
    'Stone',
    'Golden',
    'Silver',
    'Velvet',
    'Plush',
    'Knitted',
    'Leather',
    'Holey',
    'Crumpled',
    'Crooked',
    'Narrow',
    'Wide',
    'Tall',
    'Low',
    'Empty',
    'Warm',
    'Cool',
    'Damp',
    'Raw',
    'Stiff',
    'Bouncy',
    'Gooey',
    'Powdery',
    'Mirrored',
    'Matte',
    'Neon',
    'Glowing',
    'Black-and-White',
    'Orange',
    'Green',
    'Blue',
    'Red',

    // Character, style, status, and impressions
    'Funny',
    'Scary',
    'Boring',
    'Dangerous',
    'Safe',
    'Useful',
    'Useless',
    'Expensive',
    'Cheap',
    'Luxurious',
    'Weird',
    'Ordinary',
    'Rare',
    'Popular',
    'Famous',
    'Forgotten',
    'Ancient',
    'Modern',
    'Futuristic',
    'Fairytale',
    'Legendary',
    'Magical',
    'Scientific',
    'Historical',
    'Secret',
    'Forbidden',
    'Illegal',
    'Family-Friendly',
    'Childish',
    'Adult',
    'Romantic',
    'Dramatic',
    'Epic',
    'Heroic',
    'Villainous',
    'Cunning',
    'Naive',
    'Smart',
    'Silly',
    'Lazy',
    'Energetic',
    'Calm',
    'Nervous',
    'Aggressive',
    'Friendly',
    'Cute',
    'Creepy',
    'Awkward',
    'Cozy',
    'Comfortable',
    'Proud',
    'Modest',
    'Greedy',
    'Generous',
    'Stubborn',
    'Cowardly',
    'Brave',
    'Amusing',
    'Ridiculous',
    'Pretentious',
    'Serious',
    'Ironic',
    'Crazy',
    'Genius',
    'Enigmatic',
    'Suspicious',
    'Unreliable',
    'Eternal',
    'Temporary',
    'Vintage',
    'Trendy',
    'Outdated',
    'Elite',
    'Budget',
    'Iconic',
    'Scandalous',
    'Elegant',
    'Touching',
    'Nostalgic',
    'Unpredictable',
    'Chaotic',
    'Perfect',
    'Questionable',
    'Mandatory',
    'Extra',
    'Lost',
    'Collectible',
    'Gift-Worthy',
    'Souvenir',

    // Taste, smell, sound, motion, and mechanics
    'Tasty',
    'Bitter',
    'Salty',
    'Sour',
    'Spicy',
    'Crunchy',
    'Juicy',
    'Fragrant',
    'Fresh',
    'Rotten',
    'Loud',
    'Quiet',
    'Noisy',
    'Musical',
    'Squeaky',
    'Fast',
    'Slow',
    'Clumsy',
    'Graceful',
    'Flying',
    'Swimming',
    'Jumpy',
    'Explosive',
    'Electric',
    'Magnetic',
    'Radioactive',
    'Toxic',
    'Venomous',
    'Burning',
    'Bland',
    'Sugary',
    'High-Calorie',
    'Diet',
    'Ringing',
    'Raspy',
    'Rustling',
    'Creaky',
    'Vibrating',
    'Spinning',
    'Crawling',
    'Nimble',
    'Motionless',
    'Wind-Up',
    'Mechanical',
    'Digital',
    'Wireless',
    'Automatic',
    'Manual',
    'Fiery',
    'Smoky',
    'Steamy',
    'Waterproof',

    // Context, time, environment, and features
    'Household',
    'Outdoor',
    'Wild',
    'Forest',
    'Marine',
    'Cosmic',
    'Underground',
    'Tropical',
    'Winter',
    'Summer',
    'Autumn',
    'Spring',
    'Nocturnal',
    'Morning',
    'Festive',
    'Everyday',
    'Sporty',
    'Office',
    'Kitchen',
    'Beach',
    'Tourist',
    'Medical',
    'Military',
    'Royal',
    'School',
    'Circus',
    'Museum',
    'Cinematic',
    'Cartoony',
    'Urban',
    'Rural',
    'Australian',
    'Arctic',
    'Desert',
    'Swampy',
    'Mountain',
    'Island',
    'Mustachioed',
    'Tailed',
    'Winged',
    'Horned',
    'Toothy',
    'Toothless',
    'Big-Eyed',
    'Bearded',
    'Bald',
    'Reusable',
    'Homemade',
    'Inedible',
    'Edible',
    'Overrated',
    'Essential',
    'Spare',
    'Contagious',
    'Allergenic',
    'Sleep-Inducing',
    'Energizing',
    'Refreshing',
    'Warming',
    'Protective',
    'Camouflaged',
  ];

  const DEFAULT_PLAYER_NAMES_EN = [
    'Anna',
    'Max',
    'Olga',
    'Sam',
    'Kate',
    'Alex',
    'Emma',
    'Leo',
    'Maya',
    'Ben',
    'Zoe',
    'Ryan',
    'Mia',
    'Eli',
  ];

  // Build 1-to-1 lookup maps for instant live translation when toggling RU <-> EN
  const nounRuToEn = new Map();
  const nounEnToRu = new Map();
  for (let i = 0; i < data.DEFAULT_NOUNS.length && i < DEFAULT_NOUNS_EN.length; i++) {
    nounRuToEn.set(data.DEFAULT_NOUNS[i], DEFAULT_NOUNS_EN[i]);
    nounEnToRu.set(DEFAULT_NOUNS_EN[i], data.DEFAULT_NOUNS[i]);
  }

  const adjRuToEn = new Map();
  const adjEnToRu = new Map();
  for (let i = 0; i < data.DEFAULT_ADJECTIVES.length && i < DEFAULT_ADJECTIVES_EN.length; i++) {
    adjRuToEn.set(data.DEFAULT_ADJECTIVES[i], DEFAULT_ADJECTIVES_EN[i]);
    adjEnToRu.set(DEFAULT_ADJECTIVES_EN[i], data.DEFAULT_ADJECTIVES[i]);
  }

  const playerRuToEn = new Map();
  const playerEnToRu = new Map();
  for (let i = 0; i < data.DEFAULT_PLAYER_NAMES.length && i < DEFAULT_PLAYER_NAMES_EN.length; i++) {
    playerRuToEn.set(data.DEFAULT_PLAYER_NAMES[i], DEFAULT_PLAYER_NAMES_EN[i]);
    playerEnToRu.set(DEFAULT_PLAYER_NAMES_EN[i], data.DEFAULT_PLAYER_NAMES[i]);
  }

  const KOALA_RATINGS_EN = [
    {
      score: 0,
      title: '0 points',
      description: 'Are you sure you read the rules? Play again — next time you will nail it!',
    },
    {
      score: 1,
      title: '1 point',
      description: 'Not bad for a start, though nothing to brag about yet :)',
    },
    {
      score: 2,
      title: '2 points',
      description: 'Solid result and a strong foundation for the next round!',
    },
    {
      score: 3,
      title: '3 points',
      description: 'Awesome! Your team is one of the best!',
    },
    {
      score: 4,
      title: '4 points',
      description:
        'Perfection! If Platypus ever becomes an Olympic sport, your team definitely belongs there!',
    },
  ];

  function getKoalaRatings(lang) {
    return lang === 'en' ? KOALA_RATINGS_EN : data.KOALA_RATINGS;
  }

  function getKoalaRating(score, lang) {
    const clamped = Math.max(0, Math.min(4, score));
    return getKoalaRatings(lang)[clamped];
  }

  function getDingoRating(score, lang) {
    if (lang !== 'en') return data.getDingoRating(score);
    if (score === 0) return 'Streak ended on round one. Time for a rematch!';
    if (score <= 2) return 'Nice warm-up in Dingo mode — your best streak is still ahead.';
    if (score <= 4) return 'Strong streak! Your team has sharp intuition.';
    if (score <= 7) return 'Outstanding run! True deduction masters.';
    return 'Legendary Dingo streak! A record to be proud of.';
  }

  function getChameleonRating(score, lang) {
    if (lang !== 'en') return data.getChameleonRating(score);
    if (score <= 2) return 'The Chameleons completely outsmarted the team!';
    if (score <= 4) return 'Tense hunt — the traitors slipped away a couple of times.';
    if (score <= 6) return 'Great deduction! Almost every Chameleon was exposed.';
    return 'Flawless investigation! Not a single Chameleon escaped.';
  }

  const STRINGS = {
    ru: {
      docTitle: 'Кто же тут? — Platypus',
      appTitle: 'Кто же тут?',
      topSetupDigital: 'Новая партия',
      topSetupPaper: 'Бумага и карандаш',
      topModules: 'Модули',
      topRound: 'Раунд {round}',
      topScore: 'Очки: {score}',
      tagChameleon: 'Хамелеон · ',
      tagDingo: 'Динго · ',
      tagSydney: 'Сидней · ',
      ariaBack: 'Назад',
      ariaHome: 'Главная',
      ariaSettings: 'Настройки',
      ariaClose: 'Закрыть',
      ariaLangToggle: 'Переключить язык на английский',
      ariaDecrease: 'Уменьшить',
      ariaIncrease: 'Увеличить',
      ariaDeleteWord: 'Удалить {word}',
      ariaDiscardGame: 'Сбросить партию',

      // Home
      resumeDigitalLabel: 'Раунд {round} · Очки: {score}',
      resumePaperLabel: 'Бумага · Раунд {round} · Очки: {score}',
      resumeActiveGame: 'Активная партия',
      resumeActivePaper: 'Активная партия (Бумага)',
      resumeBtn: 'Продолжить',
      discardConfirmPrompt: 'Сбросить сохранённую партию?',
      discardCancel: 'Отмена',
      discardConfirm: 'Сбросить',
      homeInstallTitle: 'Установить для офлайн-игры',
      homeInstallSub: 'Работает без интернета прямо с экрана телефона',
      homeInstallBtn: 'Установить',
      homeInstallIosBtn: 'Инструкция iOS',
      homeDingoRecord: 'Рекорд Динго: {score}',
      homeCustomWords: 'Своих слов: {count}',
      homeDigitalTitle: 'Цифровая игра',
      homeDigitalSub: 'Коала · Динго · Хамелеон · Сидней',
      homePlay: 'Играть',
      homePaperTitle: 'Бумага и карандаш',
      homePaperDesc: 'Лист стола, 1–8 и карты',
      homeOpen: 'Открыть',
      homeModulesTitle: 'Модули',
      homeModulesDesc: 'Колоды и свои слова',
      homeChoose: 'Выбрать',

      // Setup
      setupStep1Title: 'Режим и карты',
      setupStep2Title: 'Игроки по кругу',
      variantKoalaTitle: 'Режим Коалы',
      variantKoalaMeta: 'Классика · 4 раунда · 3–8 игроков',
      variantChameleonTitle: 'Режим Хамелеона',
      variantChameleonMeta: 'Предатель среди Ведущих · 4–10 игроков',
      variantDingoTitle: 'Режим Динго',
      variantDingoMeta: 'На рекорд до первого провала · 3–8 игроков',
      variantSydneyTitle: 'Режим Сиднея',
      variantSydneyMeta: 'Большая компания · 3 Ведущих · 6–14 игроков',
      sydneyWithDingoLabel: 'Вместе с режимом Динго (на рекорд)',
      handSizeLabel: 'Карт прилагательных на старте',
      hand8: '8 карт',
      hand8Sub: 'Обычный',
      hand6: '6 карт',
      hand6Sub: 'Сложнее',
      hand4: '4 карты',
      hand4Sub: 'Хардкор',
      btnNextPlayers: 'Далее: игроки',
      btnBack: 'Назад',
      btnDealCards: 'Раздать карты',
      roleSummarySydney: '3 Ведущих · остальные Искатели',
      roleSummaryCham4: '1 Искатель · 3 Ведущих (1 Хамелеон)',
      roleSummaryChamMany: '2 Искателя · {guides} Ведущих (1 Хамелеон)',
      roleSummaryStd3: '1 Искатель · 2 Ведущих',
      roleSummaryStdMany: '2 Искателя · {guides} Ведущих',
      roleGuide: 'Ведущий',
      roleParticipant: 'Участник',
      roleSeekerToken: 'Искатель (жетон)',
      roleSeeker1: '1-й Искатель',
      roleSeeker2: '2-й Искатель',
      playerPlaceholder: 'Игрок {num}',

      // Digital Game
      sydneyPickTitle: 'Выберите 3 Ведущих',
      sydneyPickedCount: 'Выбрано {count} / 3',
      seekersLabel: 'Искатели: ',
      guidesLabel: 'Ведущие: ',
      firstGuideLabel: '1-й Вед.: ',
      boardHintChameleon: 'Среди Ведущих 1 тайный Хамелеон — слово узнаете на своём ходу',
      boardHintSwap: 'Нажмите на незнакомое слово для замены',
      btnToFirstGuide: 'К первому Ведущему',
      btnDrawSecret: 'Вытянуть тайное число',
      secretOnlyGuides: 'Только для Ведущих',
      secretNotLooking: 'Не смотрят: {names}',
      card1to8: 'Карта 1–8',
      holdToSee: 'Удерживайте, чтобы увидеть',
      holdCard: 'Зажмите карту',
      secretWordTitle: 'Загаданное слово',
      releaseToHide: 'Отпустите, чтобы скрыть',
      btnToGuide: 'К Ведущему',
      guideTurnPrivate: 'Личный ход · Роль скрыта',
      guideTurnLabel: 'Ход Ведущего',
      passPhoneTo: 'Передайте телефон игроку {name}',
      lastGuidePassedNotice: 'Прошлый Ведущий спасовал — нужно сыграть карту.',
      holdIAm: 'Удерживайте: я {name}',
      holdingDefault: 'Держите...',
      holdingOpenCards: 'Открываем карты...',
      holdingOpenList: 'Открываем список...',
      youAreChameleon: 'ТЫ ХАМЕЛЕОН · Слово скрыто!',
      chameleonAdvice: 'Подстройся под подсказки или запутай Искателей',
      cluesPrefix: 'Подсказки: ',
      btnPass: 'Пас',
      btnPlayClue: 'Выложить подсказку',
      clueFrom: 'Подсказка · {name}',
      clueHeroPhrase: 'Утконос — {word}!',
      seekersTurnOf: 'Ход Искателей: {names}',
      btnEliminate: 'Исключить лишнее',
      btnSelect1to2: 'Выберите 1–2 слова',
      btnKookaburra: 'Кукабарра! Убрать ({count})',
      chameleonWordFound: 'Слово найдено (+1): {word}',
      chameleonWordLost: 'Слово потеряно (0): {word}',
      whoWasChameleon: 'Кто был Хамелеоном?',
      chameleonVoteHint: 'Обсудите подсказки и выберите подозреваемого (+1 очко за разоблачение)',
      guidePassedNoClue: 'Спасовал / не ходил',
      btnRevealChameleon: 'Раскрыть Хамелеона',
      resPerfectRound: 'Идеальный раунд!',
      resPartialWordOnly: 'Слово найдено, Хамелеон ушёл',
      resPartialChamOnly: 'Хамелеон пойман, слово потеряно',
      resRoundFailed: 'Раунд проигран',
      resPlatypusFound: 'Утконос найден!',
      resThatWasPlatypus: 'Это был утконос',
      breakdownWordLabel: 'Загаданное слово',
      breakdownWordFound: 'Найдено (+1)',
      breakdownWordLost: 'Потеряно (0)',
      breakdownChamLabel: 'Хамелеон',
      breakdownChamCaught: 'Пойман (+1)',
      breakdownChamEscaped: 'Сбежал (0)',
      breakdownAccused: 'Подозревали: {name}',
      chameleonTag: ' (Хамелеон)',
      chameleonCaughtTag: ' · пойман',
      chameleonEscapedTag: ' · сбежал',
      chameleonHistoryLabel: 'Хамелеон: {name}',
      btnGameSummary: 'Итоги партии',
      btnNextRound: 'Раунд {round}',
      btnHome: 'Главная',
      btnPlayAgain: 'Ещё раз',

      // Paper mode
      paperHintRound1: 'Перепишите 8 слов на лист · нажмите для замены',
      paperHintNextRound: 'Обновите слово #{slot} на листе',
      paperHintNextRoundGeneric: 'Обновите заменённое слово на листе',
      paperBtnDealAdj: 'Раздать прилагательные',
      paperBtnToNumber: 'К числу 1–8',
      paperPersonalWords: 'Личные {count} слов',
      paperHideList: 'Скрыть список',
      paperBtnToSecret: 'К тайному числу',
      paperBtnNextPlayer: 'Далее: {name}',
      paperSeekersDontLook: 'Искатели не смотрят: ',
      paperSecretTitle: 'Тайное число 1–8',
      paperSecretHold: 'Удерживайте для показа Ведущим',
      paperDrawAdjTitle: 'Добор прилагательного',
      paperDrawPlus1: '+1 карта',
      paperHide: 'Скрыть',
      paperRoundEndBtn: 'Итог раунда',
      paperRoundEndLabel: 'Итог раунда',
      paperOutcomeWin: 'Угадали (+1)',
      paperOutcomeLose: 'Проиграли (0)',

      // Modules
      modTabNumbers: '1–8',
      modTabBoard: 'Поле',
      modTabCards: 'Карты',
      modTabCustom: 'Свои',
      modHoldCard: 'Удерживайте карту',
      modNewNumber: 'Новое число',
      modTapToSwap: 'Нажмите на слово для замены',
      modNew8: 'Новые 8',
      modSelectCount: 'Выберите количество карт',
      modCustomEmpty: 'Свои слова автоматически замешиваются в колоду',
      modCustomPlaceholder: 'Одно слово или список через запятую / с новой строки...',
      modAddBtn: 'Добавить',
      modBulkHint: 'Можно вставить сразу несколько слов (через запятую или с новой строки)',
      modAddedFeedback: 'Добавлено слов: {count}',
      modDuplicateFeedback: 'Все указанные слова уже есть в списке',
      modExportCopy: 'Копировать',
      modExportDownload: 'Файл .txt',
      modImportFile: 'Импорт .txt',
      modClearAll: 'Очистить',
      modClearConfirm: 'Удалить все свои слова ({count})?',
      modCopiedFeedback: 'Список скопирован ({count})',
      modCopyFailed: 'Не удалось скопировать — скачайте .txt',
      modExportEmpty: 'Словарь пуст',
      modImportedFeedback: 'Импортировано новых слов: {count}',
      modImportNone: 'Новых слов для импорта не найдено',

      // Settings & PWA
      settingsTitle: 'Настройки',
      btnRules: 'Правила игры',
      settingSound: 'Звук',
      settingHaptics: 'Тактильная отдача',
      settingKeepAwake: 'Не выключать экран',
      settingWakeLockUnsupported: 'Не поддерживается этим браузером',
      settingThemeTitle: 'Оформление',
      themeAuto: 'Авто',
      themeLight: 'Светлая',
      themeDark: 'Тёмная',
      settingOfflineApp: 'Автономное приложение',
      pwaInstalled: 'Установлено на устройство и работает без интернета',
      pwaInstallBtn: 'Установить на устройство',
      pwaIosBtn: 'Как установить на iPhone / iPad',
      pwaIosStep1: 'Откройте сайт в Safari и нажмите кнопку «Поделиться».',
      pwaIosStep2: 'Выберите «На экран «Домой»» и нажмите «Добавить».',
      pwaFallbackHint:
        'Работает локально и без интернета. Для установки откройте меню браузера и выберите «Установить приложение» или «На экран «Домой»».',
      offlineStatusChecking: 'Проверяем офлайн-кэш...',
      offlineStatusReady: 'Офлайн-кэш готов ({cached}/{total}) — можно играть без интернета',
      offlineStatusPartial: 'Кэширование офлайн-файлов ({cached}/{total})...',
      offlineStatusUnavailable: 'Офлайн-кэш Service Worker недоступен в этом режиме',
      networkOfflineBadge: 'Сейчас без сети (офлайн)',
      reinstallDesc:
        'Обновит файлы и кэш только этой игры. Текущая партия, игроки, свои слова и другие приложения не пострадают.',
      reinstallBtn: 'Переустановить приложение',
      reinstallCancel: 'Отмена',
      reinstallConfirm: 'Подтвердить',
      reinstallUpdating: 'Обновляем...',
      reinstallOfflineErr:
        'Нет связи с сервером — обновление отменено, текущая офлайн-версия сохранена.',
      btnDone: 'Готово',
      btnClose: 'Закрыть',
      rulesTitle: 'Правила «Кто же тут?»',
    },

    en: {
      docTitle: 'Platypus — Word Deduction Game',
      appTitle: 'Platypus',
      topSetupDigital: 'New Game',
      topSetupPaper: 'Pen & Paper',
      topModules: 'Modules',
      topRound: 'Round {round}',
      topScore: 'Score: {score}',
      tagChameleon: 'Chameleon · ',
      tagDingo: 'Dingo · ',
      tagSydney: 'Sydney · ',
      ariaBack: 'Back',
      ariaHome: 'Home',
      ariaSettings: 'Settings',
      ariaClose: 'Close',
      ariaLangToggle: 'Switch language to Russian',
      ariaDecrease: 'Decrease',
      ariaIncrease: 'Increase',
      ariaDeleteWord: 'Delete {word}',
      ariaDiscardGame: 'Discard saved game',

      // Home
      resumeDigitalLabel: 'Round {round} · Score: {score}',
      resumePaperLabel: 'Paper · Round {round} · Score: {score}',
      resumeActiveGame: 'Active game',
      resumeActivePaper: 'Active game (Paper)',
      resumeBtn: 'Resume',
      discardConfirmPrompt: 'Discard saved game?',
      discardCancel: 'Cancel',
      discardConfirm: 'Discard',
      homeInstallTitle: 'Install for offline play',
      homeInstallSub: 'Runs without internet right from your home screen',
      homeInstallBtn: 'Install',
      homeInstallIosBtn: 'iOS guide',
      homeDingoRecord: 'Dingo record: {score}',
      homeCustomWords: 'Custom words: {count}',
      homeDigitalTitle: 'Digital Game',
      homeDigitalSub: 'Koala · Dingo · Chameleon · Sydney',
      homePlay: 'Play',
      homePaperTitle: 'Pen & Paper',
      homePaperDesc: 'Table sheet, 1–8 & cards',
      homeOpen: 'Open',
      homeModulesTitle: 'Modules',
      homeModulesDesc: 'Decks & custom words',
      homeChoose: 'Explore',

      // Setup
      setupStep1Title: 'Mode & Cards',
      setupStep2Title: 'Players Around Table',
      variantKoalaTitle: 'Koala Mode',
      variantKoalaMeta: 'Classic · 4 rounds · 3–8 players',
      variantChameleonTitle: 'Chameleon Mode',
      variantChameleonMeta: 'Traitor among Guides · 4–10 players',
      variantDingoTitle: 'Dingo Mode',
      variantDingoMeta: 'High-score streak until first miss · 3–8 players',
      variantSydneyTitle: 'Sydney Mode',
      variantSydneyMeta: 'Big group · 3 Guides · 6–14 players',
      sydneyWithDingoLabel: 'Combine with Dingo mode (streak record)',
      handSizeLabel: 'Starting adjective cards',
      hand8: '8 cards',
      hand8Sub: 'Standard',
      hand6: '6 cards',
      hand6Sub: 'Harder',
      hand4: '4 cards',
      hand4Sub: 'Hardcore',
      btnNextPlayers: 'Next: Players',
      btnBack: 'Back',
      btnDealCards: 'Deal Cards',
      roleSummarySydney: '3 Guides · everyone else is a Seeker',
      roleSummaryCham4: '1 Seeker · 3 Guides (1 Chameleon)',
      roleSummaryChamMany: '2 Seekers · {guides} Guides (1 Chameleon)',
      roleSummaryStd3: '1 Seeker · 2 Guides',
      roleSummaryStdMany: '2 Seekers · {guides} Guides',
      roleGuide: 'Guide',
      roleParticipant: 'Player',
      roleSeekerToken: 'Seeker (token)',
      roleSeeker1: '1st Seeker',
      roleSeeker2: '2nd Seeker',
      playerPlaceholder: 'Player {num}',

      // Digital Game
      sydneyPickTitle: 'Choose 3 Guides',
      sydneyPickedCount: 'Selected {count} / 3',
      seekersLabel: 'Seekers: ',
      guidesLabel: 'Guides: ',
      firstGuideLabel: '1st Guide: ',
      boardHintChameleon: '1 secret Chameleon among Guides — learn the word on your turn',
      boardHintSwap: 'Tap any unfamiliar word to swap it',
      btnToFirstGuide: 'To First Guide',
      btnDrawSecret: 'Reveal Secret Number',
      secretOnlyGuides: 'Guides Only',
      secretNotLooking: 'Look away: {names}',
      card1to8: 'Card 1–8',
      holdToSee: 'Hold to peek',
      holdCard: 'Press and hold card',
      secretWordTitle: 'Secret Word',
      releaseToHide: 'Release to hide',
      btnToGuide: 'To Guide Turn',
      guideTurnPrivate: 'Private Turn · Role Hidden',
      guideTurnLabel: 'Guide Turn',
      passPhoneTo: 'Pass the phone to {name}',
      lastGuidePassedNotice: 'Previous Guide passed — you must play a card.',
      holdIAm: 'Hold: I am {name}',
      holdingDefault: 'Hold...',
      holdingOpenCards: 'Opening hand...',
      holdingOpenList: 'Opening list...',
      youAreChameleon: 'YOU ARE THE CHAMELEON · Word hidden!',
      chameleonAdvice: 'Blend in with clues or mislead the Seekers',
      cluesPrefix: 'Clues: ',
      btnPass: 'Pass',
      btnPlayClue: 'Play Clue',
      clueFrom: 'Clue · {name}',
      clueHeroPhrase: 'The Platypus is {word}!',
      seekersTurnOf: 'Seekers turn: {names}',
      btnEliminate: 'Eliminate Words',
      btnSelect1to2: 'Pick 1–2 words',
      btnKookaburra: 'Kookaburra! Eliminate ({count})',
      chameleonWordFound: 'Word found (+1): {word}',
      chameleonWordLost: 'Word eliminated (0): {word}',
      whoWasChameleon: 'Who was the Chameleon?',
      chameleonVoteHint: 'Discuss the clues and pick a suspect (+1 point if caught)',
      guidePassedNoClue: 'Passed / no clue',
      btnRevealChameleon: 'Reveal Chameleon',
      resPerfectRound: 'Perfect round!',
      resPartialWordOnly: 'Word found, Chameleon escaped',
      resPartialChamOnly: 'Chameleon caught, word lost',
      resRoundFailed: 'Round lost',
      resPlatypusFound: 'Platypus found!',
      resThatWasPlatypus: 'That was the Platypus',
      breakdownWordLabel: 'Secret word',
      breakdownWordFound: 'Found (+1)',
      breakdownWordLost: 'Lost (0)',
      breakdownChamLabel: 'Chameleon',
      breakdownChamCaught: 'Caught (+1)',
      breakdownChamEscaped: 'Escaped (0)',
      breakdownAccused: 'Suspected: {name}',
      chameleonTag: ' (Chameleon)',
      chameleonCaughtTag: ' · caught',
      chameleonEscapedTag: ' · escaped',
      chameleonHistoryLabel: 'Chameleon: {name}',
      btnGameSummary: 'Game Summary',
      btnNextRound: 'Round {round}',
      btnHome: 'Home',
      btnPlayAgain: 'Play Again',

      // Paper mode
      paperHintRound1: 'Write these 8 words on paper · tap any word to swap',
      paperHintNextRound: 'Update word #{slot} on your paper sheet',
      paperHintNextRoundGeneric: 'Update the replaced word on your paper sheet',
      paperBtnDealAdj: 'Deal Adjectives',
      paperBtnToNumber: 'To Secret 1–8',
      paperPersonalWords: 'Personal {count} words',
      paperHideList: 'Hide list',
      paperBtnToSecret: 'To Secret Number',
      paperBtnNextPlayer: 'Next: {name}',
      paperSeekersDontLook: 'Seekers look away: ',
      paperSecretTitle: 'Secret Number 1–8',
      paperSecretHold: 'Hold to show Guides',
      paperDrawAdjTitle: 'Draw Extra Adjective',
      paperDrawPlus1: '+1 card',
      paperHide: 'Hide',
      paperRoundEndBtn: 'Round Outcome',
      paperRoundEndLabel: 'Round Outcome',
      paperOutcomeWin: 'Found (+1)',
      paperOutcomeLose: 'Missed (0)',

      // Modules
      modTabNumbers: '1–8',
      modTabBoard: 'Board',
      modTabCards: 'Cards',
      modTabCustom: 'Custom',
      modHoldCard: 'Press and hold card',
      modNewNumber: 'New Number',
      modTapToSwap: 'Tap a word to swap it',
      modNew8: 'New 8',
      modSelectCount: 'Choose how many cards to draw',
      modCustomEmpty: 'Custom words are automatically shuffled into the deck',
      modCustomPlaceholder: 'Single word or a list separated by commas / new lines...',
      modAddBtn: 'Add',
      modBulkHint: 'Paste multiple words at once (separated by commas or new lines)',
      modAddedFeedback: 'Added words: {count}',
      modDuplicateFeedback: 'All entered words are already in your list',
      modExportCopy: 'Copy',
      modExportDownload: 'Save .txt',
      modImportFile: 'Import .txt',
      modClearAll: 'Clear',
      modClearConfirm: 'Delete all custom words ({count})?',
      modCopiedFeedback: 'Copied list ({count})',
      modCopyFailed: 'Clipboard blocked — use Save .txt instead',
      modExportEmpty: 'Custom list is empty',
      modImportedFeedback: 'Imported new words: {count}',
      modImportNone: 'No new words found to import',

      // Settings & PWA
      settingsTitle: 'Settings',
      btnRules: 'How to Play',
      settingSound: 'Sound Effects',
      settingHaptics: 'Haptic Feedback',
      settingKeepAwake: 'Keep Screen Awake',
      settingWakeLockUnsupported: 'Not supported by this browser',
      settingThemeTitle: 'Appearance',
      themeAuto: 'Auto',
      themeLight: 'Light',
      themeDark: 'Dark',
      settingOfflineApp: 'Offline App',
      pwaInstalled: 'Installed on device and ready for offline play',
      pwaInstallBtn: 'Install App',
      pwaIosBtn: 'How to install on iPhone / iPad',
      pwaIosStep1: 'Open this site in Safari and tap the Share button.',
      pwaIosStep2: 'Choose "Add to Home Screen" and tap "Add".',
      pwaFallbackHint:
        'Works locally without internet. To install, open your browser menu and select "Install app" or "Add to Home Screen".',
      offlineStatusChecking: 'Checking offline cache...',
      offlineStatusReady: 'Offline cache ready ({cached}/{total}) — playable without internet',
      offlineStatusPartial: 'Caching offline files ({cached}/{total})...',
      offlineStatusUnavailable: 'Service Worker offline cache unavailable in this mode',
      networkOfflineBadge: 'Currently offline',
      reinstallDesc:
        'Refreshes files and cache for this game only. Active games, players, custom words, and other apps stay intact.',
      reinstallBtn: 'Reinstall App',
      reinstallCancel: 'Cancel',
      reinstallConfirm: 'Confirm',
      reinstallUpdating: 'Updating...',
      reinstallOfflineErr:
        'No connection to server — update cancelled, your offline copy is safe.',
      btnDone: 'Done',
      btnClose: 'Close',
      rulesTitle: 'Platypus Rules',
    },
  };

  function getLang(settings) {
    return settings && settings.language === 'en' ? 'en' : 'ru';
  }

  function t(lang, key, vars) {
    const dict = STRINGS[lang === 'en' ? 'en' : 'ru'] || STRINGS.ru;
    let str = dict[key] !== undefined ? dict[key] : STRINGS.ru[key] || key;
    if (vars) {
      Object.keys(vars).forEach(function (k) {
        str = str.replace(new RegExp('\\{' + k + '\\}', 'g'), String(vars[k]));
      });
    }
    return str;
  }

  function formatPoints(points, lang) {
    if (lang === 'en') {
      return '+' + points + ' ' + (points === 1 ? 'pt' : 'pts');
    }
    const word = points === 1 ? 'очко' : points >= 2 && points <= 4 ? 'очка' : 'очков';
    return '+' + points + ' ' + word;
  }

  function formatCardsEach(count, lang) {
    if (lang === 'en') {
      return count + ' ' + (count === 1 ? 'card' : 'cards') + ' each';
    }
    const word = count === 1 ? 'карте' : count >= 2 && count <= 4 ? 'карты' : 'карт';
    return 'По ' + count + ' ' + word + ' каждому';
  }

  function getNouns(lang) {
    return lang === 'en' ? DEFAULT_NOUNS_EN : data.DEFAULT_NOUNS;
  }

  function getAdjectives(lang) {
    return lang === 'en' ? DEFAULT_ADJECTIVES_EN : data.DEFAULT_ADJECTIVES;
  }

  function getDefaultPlayerNames(lang) {
    return lang === 'en' ? DEFAULT_PLAYER_NAMES_EN : data.DEFAULT_PLAYER_NAMES;
  }

  function translateNoun(word, toLang) {
    if (typeof word !== 'string') return word;
    if (toLang === 'en') return nounRuToEn.get(word) || word;
    return nounEnToRu.get(word) || word;
  }

  function translateAdj(word, toLang) {
    if (typeof word !== 'string') return word;
    if (toLang === 'en') return adjRuToEn.get(word) || word;
    return adjEnToRu.get(word) || word;
  }

  function translatePlayerName(name, toLang) {
    if (typeof name !== 'string') return name;
    if (toLang === 'en') {
      if (playerRuToEn.has(name)) return playerRuToEn.get(name);
      const m = /^Игрок (\d+)$/.exec(name);
      if (m) return 'Player ' + m[1];
      return name;
    }
    if (playerEnToRu.has(name)) return playerEnToRu.get(name);
    const m = /^Player (\d+)$/.exec(name);
    if (m) return 'Игрок ' + m[1];
    return name;
  }

  function getRulesHtml(lang, familySvgHtml, ratingsRowsHtml) {
    if (lang === 'en') {
      return (
        '<section class="rules-section">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;margin-bottom:0.5rem">' +
        '<h3 style="margin:0">1. Goal & Roles</h3>' +
        familySvgHtml +
        '</div>' +
        '<p>There are <strong>8 nouns</strong> on the board. Guides know the secret number (1–8) and describe that word using adjective cards. Seekers eliminate wrong words. Leave only the secret word standing to earn <strong>1 point</strong>.</p>' +
        '<ul>' +
        '<li><strong>3 players:</strong> 1 Seeker and 2 Guides.</li>' +
        '<li><strong>4–8 players:</strong> 2 Seekers and everyone else is a Guide.</li>' +
        '<li>Each player starts with <strong>8 adjective cards</strong> (6 or 4 for a tougher challenge).</li>' +
        '</ul>' +
        '</section>' +
        '<section class="rules-section">' +
        '<h3>2. Round Flow</h3>' +
        '<ol>' +
        '<li><strong>Secret number:</strong> Guides press and hold card 1–8. Seekers look away.</li>' +
        '<li><strong>Phase A (Guide):</strong> plays 1 adjective saying "The Platypus is..." or passes. <strong>Two passes in a row are not allowed.</strong> If down to 3 cards, refill to 4.</li>' +
        '<li><strong>Phase B (Seekers):</strong> eliminate 1–2 wrong words and shout "Kookaburra!". Guides stay silent.</li>' +
        '<li><strong>Check:</strong> eliminated the secret word — round lost. Only the secret word remains — victory (+1). Otherwise the next Guide goes.</li>' +
        '</ol>' +
        '</section>' +
        '<section class="rules-section">' +
        '<h3>3. Next Round & Koala Ratings</h3>' +
        '<p>The secret word is replaced from the reserve, and the other 7 words flip back open. The Seeker token moves to the previous round’s first Guide. A game lasts <strong>4 rounds</strong>.</p>' +
        '<div class="ratings-table">' +
        ratingsRowsHtml +
        '</div>' +
        '</section>' +
        '<section class="rules-section">' +
        '<h3>4. Chameleon Mode (Traitor, 4+ players)</h3>' +
        '<p>One Guide secretly becomes the <strong>Chameleon</strong> — they <strong>do not know</strong> the secret word! Other Guides see the target on their turn. The Chameleon tries to blend in (or subtly mislead the Seekers).</p>' +
        '<ul>' +
        '<li>At the end of every round, the team votes on <strong>who was the Chameleon</strong>.</li>' +
        '<li><strong>+1 point</strong> for finding the word and <strong>+1 point</strong> for catching the Chameleon (up to 2 pts/round, max 8 over 4 rounds).</li>' +
        '</ul>' +
        '</section>' +
        '<section class="rules-section">' +
        '<h3>5. Dingo Mode (High-Score Streak)</h3>' +
        '<p>Endless word supply — play until your first loss. The Seeker token advances by <strong>1 seat</strong> with an even player count or <strong>2 seats</strong> with an odd player count.</p>' +
        '</section>' +
        '<section class="rules-section">' +
        '<h3>6. Sydney Mode (Big Group, 6–14 players)</h3>' +
        '<p>Each round picks <strong>3 Guides</strong>; everyone else is a Seeker. Only Guides receive adjective cards. Each new round rotates to 3 different Guides with 1 fewer card (minimum 3). Can be combined with Dingo.</p>' +
        '</section>' +
        '<section class="rules-section">' +
        '<h3>7. Good to Know</h3>' +
        '<ul>' +
        '<li>Tap any unfamiliar noun on the board before the round starts to replace it.</li>' +
        '<li>Add your own words (including bulk lists and .txt import/export) in "Modules → Custom".</li>' +
        '<li>Private screens use press-and-hold protection against accidental peeks.</li>' +
        '</ul>' +
        '</section>'
      );
    }

    return (
      '<section class="rules-section">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;margin-bottom:0.5rem">' +
      '<h3 style="margin:0">1. Цель и роли</h3>' +
      familySvgHtml +
      '</div>' +
      '<p>На поле лежат <strong>8 существительных</strong>. Ведущие знают тайный номер (1–8) и описывают это слово прилагательными. Искатели исключают лишние слова. Осталось только загаданное слово — команда получает <strong>1 очко</strong>.</p>' +
      '<ul>' +
      '<li><strong>3 игрока:</strong> 1 Искатель и 2 Ведущих.</li>' +
      '<li><strong>4–8 игроков:</strong> 2 Искателя и остальные — Ведущие.</li>' +
      '<li>На старте по <strong>8 карт</strong> прилагательных (сложнее — 6 или 4).</li>' +
      '</ul>' +
      '</section>' +
      '<section class="rules-section">' +
      '<h3>2. Ход раунда</h3>' +
      '<ol>' +
      '<li><strong>Тайное число:</strong> Ведущие удерживают карту 1–8. Искатели не смотрят.</li>' +
      '<li><strong>Фаза А (Ведущий):</strong> играет 1 прилагательное со словами «Утконос...» или пасует. <strong>Два паса подряд запрещены.</strong> Если осталось 3 карты — добирает 1 до 4.</li>' +
      '<li><strong>Фаза Б (Искатели):</strong> исключают 1–2 лишних слова и говорят «Кукабарра!». Ведущие хранят тишину.</li>' +
      '<li><strong>Проверка:</strong> убрали загаданное — раунд проигран. Осталось одно оно — победа (+1). Иначе ходит следующий Ведущий.</li>' +
      '</ol>' +
      '</section>' +
      '<section class="rules-section">' +
      '<h3>3. Новый раунд и оценки (Коала)</h3>' +
      '<p>Загаданное слово заменяется новой картой из запаса, остальные 7 снова открываются. Жетон Искателя переходит первому Ведущему прошлого раунда. Партия длится <strong>4 раунда</strong>.</p>' +
      '<div class="ratings-table">' +
      ratingsRowsHtml +
      '</div>' +
      '</section>' +
      '<section class="rules-section">' +
      '<h3>4. Режим Хамелеона (предатель, от 4 игроков)</h3>' +
      '<p>Один из Ведущих тайно становится <strong>Хамелеоном</strong> — он <strong>не знает</strong> загаданное слово! Остальные Ведущие видят цель на своём ходу. Хамелеон пытается подстроиться под подсказки и не выдать себя (или сбить Искателей).</p>' +
      '<ul>' +
      '<li>В конце каждого раунда команда голосует, <strong>кто был Хамелеоном</strong>.</li>' +
      '<li><strong>+1 очко</strong> за найденное слово и <strong>+1 очко</strong> за разоблачение Хамелеона (до 2 очков за раунд, максимум 8 за 4 раунда).</li>' +
      '</ul>' +
      '</section>' +
      '<section class="rules-section">' +
      '<h3>5. Режим Динго (на рекорд)</h3>' +
      '<p>Бесконечный запас слов — игра идёт до первого поражения. Жетон Искателя сдвигается на <strong>1 место</strong> при чётном числе игроков или на <strong>2 места</strong> при нечётном.</p>' +
      '</section>' +
      '<section class="rules-section">' +
      '<h3>6. Режим Сиднея (6–14 игроков)</h3>' +
      '<p>На каждый раунд выбираются <strong>3 Ведущих</strong>, остальные — Искатели. Карты прилагательных получают только Ведущие. В каждом новом раунде выбираются 3 других Ведущих и берут на 1 карту меньше (минимум 3). Сочетается с Динго.</p>' +
      '</section>' +
      '<section class="rules-section">' +
      '<h3>7. Полезно знать</h3>' +
      '<ul>' +
      '<li>Незнакомое слово на поле можно заменить нажатием до начала раунда.</li>' +
      '<li>Свои слова (включая списки и импорт/экспорт .txt) добавляются в разделе «Модули → Свои».</li>' +
      '<li>Для защиты от подглядывания личные экраны открываются удержанием.</li>' +
      '</ul>' +
      '</section>'
    );
  }

  App.i18n = {
    DEFAULT_NOUNS_EN,
    DEFAULT_ADJECTIVES_EN,
    DEFAULT_PLAYER_NAMES_EN,
    getLang,
    t,
    formatPoints,
    formatCardsEach,
    getNouns,
    getAdjectives,
    getDefaultPlayerNames,
    translateNoun,
    translateAdj,
    translatePlayerName,
    getKoalaRatings,
    getKoalaRating,
    getDingoRating,
    getChameleonRating,
    getRulesHtml,
  };
})();
