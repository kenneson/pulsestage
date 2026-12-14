// Personagens do estilo "Pessoas" (Open Peeps, de Pablo Stanley, CC0; peças do pacote react-peeps, MIT) e qual
// personagem aparece em cada ilustração do vocabulário (mesma lista de src/lib/domain/slide-art.ts).
// `box`: recorte [x, y, largura, altura] medido do desenho inteiro (corpo todo).

export const PEEP_PRESETS = {
  explaining: { body: "PointingFingerWB", face: "Explaining", hair: "MediumBangs", accessory: "None", facialHair: "None", box: [-16, 49, 1300, 2620] },
  dancing: { body: "RoboDanceWB", face: "SmileBig", hair: "Afro", accessory: "None", facialHair: "None", box: [-146, 8, 1350, 2981] },
  thinking: { body: "EasingWB", face: "Calm", hair: "Bun", accessory: "GlassRound", facialHair: "None", box: [-190, -34, 1075, 2980] },
  confident: { body: "CrossedArmsWB", face: "Smile", hair: "ShortWavy", accessory: "None", facialHair: "Goatee", box: [-199, 15, 1071, 2918] },
  walking: { body: "WalkingWB", face: "Driven", hair: "Long", accessory: "None", facialHair: "None", box: [-83, 32, 1035, 2878] },
  calm: { body: "RestingWB", face: "Cute", hair: "Hijab", accessory: "None", facialHair: "None", box: [7, 37, 1274, 2904] },
  formal: { body: "BlazerWB", face: "Serious", hair: "Short", accessory: "GlassClubmaster", facialHair: "Full", box: [-75, 65, 1046, 2828] },
  happy: { body: "ShirtPantsWB", face: "LoveGrin", hair: "Twists", accessory: "None", facialHair: "None", box: [44, 1, 894, 2995] },
  seated: { body: "MediumWB", face: "Calm", hair: "GrayShort", accessory: "GlassRoundThick", facialHair: "None", box: [-285, 52, 1322, 1843] },
  relaxed: { body: "CrossedLegs", face: "Smile", hair: "LongCurly", accessory: "None", facialHair: "None", box: [89, -42, 1421, 2347] },
};

export const SLIDE_PEEPS_MAP = {
  rocket: "dancing", idea: "thinking", growth: "explaining", decline: "thinking", chart: "explaining",
  trophy: "dancing", target: "walking", handshake: "formal", team: "confident", person: "calm",
  "raising-hand": "explaining", wave: "happy", applause: "dancing", strength: "confident", "thumbs-up": "happy",
  celebrate: "dancing", world: "walking", map: "walking", compass: "walking", money: "formal", bank: "formal",
  card: "formal", cart: "walking", package: "walking", truck: "walking", plane: "walking", office: "formal",
  factory: "confident", house: "relaxed", calendar: "seated", clock: "seated", hourglass: "thinking",
  stopwatch: "walking", school: "explaining", books: "relaxed", teacher: "explaining", technologist: "seated",
  laptop: "seated", phone: "relaxed", robot: "thinking", brain: "thinking", gear: "confident", tools: "confident",
  puzzle: "thinking", lock: "formal", shield: "confident", key: "formal", link: "explaining", seedling: "calm",
  recycle: "calm", energy: "dancing", sun: "happy", megaphone: "explaining", chat: "happy", question: "thinking",
  check: "happy", warning: "thinking", sparkles: "dancing", fire: "dancing", star: "happy", gem: "formal",
  search: "thinking", microscope: "thinking", health: "calm", clipboard: "seated", memo: "seated",
  envelope: "relaxed", finish: "dancing", mountain: "walking", balance: "calm", eyes: "thinking", gift: "happy",
};
