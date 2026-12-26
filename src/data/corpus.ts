// Bundled practice corpus (zero-network requirement).
//
// Source note: all word lists, sentences, and passages here are original writing
// in the public-domain style, authored for this project. No third-party text is
// included, so there is no external attribution or license to track.

// Common English words for the word/sentence stages. Filtered at runtime by the
// currently-unlocked key set (see filterWords).
export const WORD_LIST: string[] = [
  "as", "ask", "dad", "sad", "fad", "add", "all", "lad", "fall", "hall",
  "shall", "slash", "flag", "flask", "jazz", "lass", "sash", "dash", "gas",
  "had", "has", "and", "the", "for", "you", "can", "not", "but", "are", "was",
  "have", "from", "they", "this", "that", "with", "will", "your", "what", "when",
  "make", "like", "time", "just", "know", "take", "into", "good", "some", "them",
  "see", "work", "look", "word", "more", "come", "over", "think", "also", "back",
  "use", "two", "how", "our", "new", "want", "way", "any", "only", "very",
  "little", "hand", "great", "even", "here", "where", "before", "after", "first", "last",
  "left", "right", "keep", "play", "run", "go", "get", "put", "let", "set",
];

// Chinese passages for the Chinese speed test (mode 'chinese').
export const CHINESE_TEXTS: string[] = [
  "盲打是一项值得慢慢练习的技能。开始时不要着急，把手指放在基准键上，眼睛看着屏幕，让每一个字母都落得准确。速度会在准确的基础上自然增长。",
  "每天练习十分钟，胜过偶尔练一小时。手指会记住每一个键的位置，直到你不再需要低头寻找。坚持是最简单的秘诀，也是最难做到的事。",
  "学会盲打之后，写作和回复消息都会变得轻松许多。你的注意力不再被键盘分散，而是可以完全放在想表达的内容上。",
  "打字的速度不是追求来的，而是练出来的。当你不再想手指该往哪里去，思路就会顺畅地变成文字，练习的意义也就显现出来了。",
];

// Endless-mode articles, one array per difficulty tier.
export const ENDLESS_TEXTS: string[][] = [
  [
    "The cat sat on the mat and looked at the dog.",
    "We like to read a good book by the fire.",
    "A small bird sings in the tree all day long.",
    "She went to the store to buy some bread and milk.",
  ],
  [
    "Learning to type without looking at the keys takes time and practice. Start slowly, keep your fingers on the home row, and let your speed build on its own.",
    "The best way to improve is to practice a little every day. Focus on accuracy first; speed will follow as your hands learn where each key lives.",
    "Good posture helps more than most people think. Sit up straight, keep your wrists relaxed, and let your eyes stay on the screen, not the keyboard.",
  ],
  [
    "Typing is a skill that compounds quietly: the hours you spend drilling simple letter combinations today become the effortless fluency you rely on tomorrow. Do not rush the awkward early stages, because accuracy built slowly lasts longer than speed borrowed in haste.",
    "There is no shortcut to muscle memory. Each repetition teaches your fingers something they cannot unlearn, and every correction you make while the habit is still soft is a correction you will not have to make again when it has hardened.",
  ],
];
