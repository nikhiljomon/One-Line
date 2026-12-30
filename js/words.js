export const DIFFICULTY_META = {
  easy: {
    label: "Easy",
    // Indexed by wrong guesses before a correct answer: 0, 1, 2
    guesserPoints: [60, 40, 20],
    drawerPoints: [30, 20, 10],
  },
  medium: {
    label: "Medium",
    guesserPoints: [120, 80, 40],
    drawerPoints: [60, 40, 20],
  },
  hard: {
    label: "Hard",
    guesserPoints: [180, 120, 60],
    drawerPoints: [90, 60, 30],
  },
};

export const WORDS = {
  easy: [
    "apple", "sun", "moon", "star", "cloud", "rain", "tree", "leaf", "flower", "grass",
    "house", "door", "key", "chair", "table", "bed", "cup", "spoon", "fork", "bowl",
    "book", "pencil", "hat", "shoe", "sock", "glasses", "ring", "clock", "bell", "flag",
    "boat", "car", "bus", "bike", "ball", "kite", "balloon", "gift", "candle", "cake",
    "egg", "fish", "cat", "dog", "bird", "snake", "worm", "snail", "heart", "smile",
    "arrow", "ladder", "bridge", "fence", "mountain", "wave", "fire", "ice", "box", "bag",
  ],
  medium: [
    "umbrella", "scissors", "hammer", "wrench", "anchor", "crown", "guitar", "drum", "piano", "camera",
    "bottle", "lamp", "toaster", "kettle", "teapot", "backpack", "pillow", "bucket", "shovel", "broom",
    "violin", "rocket", "airplane", "train", "tractor", "canoe", "tent", "castle", "igloo", "lighthouse",
    "cactus", "mushroom", "carrot", "banana", "cherry", "grapes", "pizza", "donut", "pretzel", "lollipop",
    "butterfly", "spider", "turtle", "rabbit", "whale", "shark", "owl", "duck", "crab", "penguin",
    "ghost", "snowman", "skull", "sword", "shield", "magnet", "compass", "hourglass", "trophy", "padlock",
  ],
  hard: [
    "windmill", "accordion", "boomerang", "chandelier", "telescope", "microscope", "stethoscope", "parachute", "submarine", "helicopter",
    "roller coaster", "carousel", "escalator", "catapult", "drawbridge", "pyramid", "fountain", "volcano", "tornado", "waterfall",
    "giraffe", "elephant", "kangaroo", "flamingo", "seahorse", "octopus", "jellyfish", "scorpion", "peacock", "hedgehog",
    "pineapple", "artichoke", "croissant", "hamburger", "spaghetti", "cupcake", "popsicle", "avocado", "watermelon", "acorn",
    "binoculars", "thermometer", "metronome", "typewriter", "wheelbarrow", "watering can", "toothbrush", "flashlight", "magnifying glass", "paperclip",
    "sailboat", "hot air balloon", "skateboard", "trampoline", "hammock", "scarecrow", "mermaid", "unicorn", "dragon", "astronaut",
  ],
};

export function normalizeGuess(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function createWordDeck() {
  const used = new Set();

  function getPool(difficulty) {
    const levels = difficulty === "all" ? ["easy", "medium", "hard"] : [difficulty];
    const items = [];
    for (const level of levels) {
      for (const word of WORDS[level]) {
        items.push({ word, difficulty: level });
      }
    }
    return items;
  }

  function nextWord(difficulty) {
    const pool = getPool(difficulty);
    let available = pool.filter((entry) => !used.has(entry.word));

    if (available.length === 0) {
      for (const entry of pool) {
        used.delete(entry.word);
      }
      available = pool;
    }

    const chosen = available[Math.floor(Math.random() * available.length)];
    used.add(chosen.word);
    return chosen;
  }

  function reset() {
    used.clear();
  }

  return { nextWord, reset };
}
