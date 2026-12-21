export const words = [
  'airplane', 'alligator', 'alarm clock', 'apple', 'astronaut', 'avocado', 'backpack',
  'balloon', 'banana', 'barn', 'basketball', 'bathtub', 'beach ball', 'beehive',
  'bicycle', 'birdhouse', 'birthday cake', 'blueberry', 'bonsai tree', 'bow tie',
  'bread', 'broccoli', 'broom', 'bubble', 'butterfly', 'cactus', 'calculator',
  'campfire', 'canoe', 'carrot', 'castle', 'caterpillar', 'ceiling fan', 'chameleon',
  'cheeseburger', 'cherry', 'chessboard', 'coconut', 'coffee mug', 'compass',
  'cookie', 'couch', 'crab', 'crown', 'cupcake', 'daisy', 'dinosaur', 'donut',
  'doorbell', 'dragon', 'drum', 'duck', 'earth', 'elevator', 'elephant', 'envelope',
  'feather', 'ferris wheel', 'fire truck', 'fishbowl', 'flamingo', 'flashlight',
  'flowerpot', 'football', 'fountain', 'fox', 'frog', 'garlic', 'giraffe', 'globe',
  'goldfish', 'grapes', 'guitar', 'hammer', 'hammock', 'hedgehog', 'helicopter',
  'hot dog', 'hourglass', 'ice cream', 'igloo', 'jellyfish', 'kangaroo', 'kettle',
  'kite', 'koala', 'ladder', 'ladybug', 'lantern', 'lemon', 'lighthouse', 'lobster',
  'macaroni', 'mailbox', 'map', 'mermaid', 'microphone', 'microscope', 'mittens',
  'moon', 'motorcycle', 'mushroom', 'nest', 'octopus', 'onion', 'ostrich', 'owl',
  'paintbrush', 'palm tree', 'pancake', 'panda', 'parachute', 'parrot', 'peacock',
  'pear', 'penguin', 'piano', 'pickle', 'pineapple', 'pizza', 'popcorn', 'pretzel',
  'pumpkin', 'puzzle', 'rabbit', 'rainbow', 'rake', 'raccoon', 'refrigerator',
  'ring', 'robot', 'roller skate', 'rocket', 'sailboat', 'sandcastle', 'sandwich',
  'scarecrow', 'scissors', 'seahorse', 'shark', 'shoe', 'skateboard', 'skeleton',
  'snail', 'snowflake', 'snowman', 'soccer ball', 'spider', 'squirrel', 'starfish',
  'strawberry', 'submarine', 'suitcase', 'sunflower', 'sunglasses', 'surfboard',
  'swing', 'taco', 'telescope', 'tennis racket', 'thermometer', 'tiger', 'toaster',
  'tomato', 'toothbrush', 'tractor', 'treasure chest', 'trombone', 'turtle',
  'umbrella', 'unicorn', 'vacuum', 'violin', 'volcano', 'waffle', 'watermelon',
  'watering can', 'whale', 'wheelbarrow', 'windmill', 'woodpecker', 'yo-yo', 'zebra'
];

function normalize(value) {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]/g, '');
}

export function matchesGuess(guess, answer) {
  const typed = normalize(guess);
  const target = normalize(answer);
  if (typed === target || (target.length >= 4 && typed === target + 's')) return true;
  const tolerance = target.length < 5 ? 0 : target.length < 10 ? 1 : 2;
  if (Math.abs(typed.length - target.length) > tolerance || tolerance === 0) return false;

  // Count an adjacent transposition as one typo.
  const distance = Array.from({length: target.length + 1}, (_, i) => [i]);
  for (let j = 1; j <= typed.length; j++) distance[0][j] = j;
  for (let i = 1; i <= target.length; i++) {
    for (let j = 1; j <= typed.length; j++) {
      const cost = Number(target[i - 1] !== typed[j - 1]);
      distance[i][j] = Math.min(distance[i - 1][j] + 1, distance[i][j - 1] + 1, distance[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && target[i - 1] === typed[j - 2] && target[i - 2] === typed[j - 1]) {
        distance[i][j] = Math.min(distance[i][j], distance[i - 2][j - 2] + 1);
      }
    }
  }
  return distance[target.length][typed.length] <= tolerance;
}
