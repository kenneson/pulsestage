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
  doctor: { body: "DocStethoscope", face: "Smile", hair: "Bun", accessory: "None", facialHair: "None", box: [2, -34, 942, 3005] },
  teacher: { body: "BlazerPantsWB", face: "Explaining", hair: "GrayBun", accessory: "GlassRound", facialHair: "None", box: [-75, 6, 1046, 2883] },
  presenter: { body: "PointingFingerBW", face: "SmileTeeth", hair: "ShortCurly", accessory: "None", facialHair: "None", box: [-15, 68, 1300, 2601] },
  party: { body: "RoboDanceBW", face: "SmileLol", hair: "BantuKnots", accessory: "None", facialHair: "None", box: [-146, 3, 1350, 2985] },
  traveler: { body: "WalkingBW", face: "Calm", hair: "Turban", accessory: "None", facialHair: "Full", box: [-83, 1, 1035, 2909] },
  dots: { body: "PolkaDots", face: "Cute", hair: "LongBangs", accessory: "None", facialHair: "None", box: [42, 47, 830, 2852] },
  focused: { body: "ShirtBW", face: "Serious", hair: "ShortMessy", accessory: "None", facialHair: "Chin", box: [44, 55, 895, 2940] },
  chill: { body: "RestingBW", face: "Smile", hair: "CornRows", accessory: "None", facialHair: "None", box: [7, 28, 1274, 2914] },
  curious: { body: "EasingBW", face: "Suspicious", hair: "MediumStraight", accessory: "GlassButterfly", facialHair: "None", box: [-190, 42, 1075, 2904] },
  leader: { body: "CrossedArmsBW", face: "Driven", hair: "BaldSides", accessory: "None", facialHair: "Full", box: [-211, 56, 1090, 2878] },
  listener: { body: "HandsBackWB", face: "Calm", hair: "Bangs", accessory: "None", facialHair: "None", box: [-88, 56, 1258, 1813] },
  playful: { body: "OneLegUpWB", face: "SmileTeeth", hair: "Mohawk", accessory: "None", facialHair: "None", box: [-72, -13, 1305, 1995] },
  reader: { body: "ClosedLegBW", face: "Smile", hair: "LongAfro", accessory: "GlassRoundThick", facialHair: "None", box: [-2, -120, 1347, 2148] },
  sharp: { body: "BlazerPantsBW", face: "Calm", hair: "Pomp", accessory: "None", facialHair: "MoustacheThin", box: [-75, 0, 1046, 2888] },
};

export const SLIDE_PEEPS_MAP = {
  rocket: "party", idea: "thinking", growth: "presenter", decline: "curious", chart: "explaining",
  trophy: "dancing", target: "focused", handshake: "sharp", team: "leader", person: "calm",
  "raising-hand": "listener", wave: "happy", applause: "party", strength: "confident", "thumbs-up": "chill",
  celebrate: "dancing", world: "traveler", map: "walking", compass: "traveler", money: "formal", bank: "sharp",
  card: "dots", cart: "walking", package: "chill", truck: "traveler", plane: "walking", office: "formal",
  factory: "leader", house: "relaxed", calendar: "seated", clock: "focused", hourglass: "listener",
  stopwatch: "walking", school: "teacher", books: "reader", teacher: "teacher", technologist: "seated",
  laptop: "playful", phone: "relaxed", robot: "curious", brain: "thinking", gear: "confident", tools: "focused",
  puzzle: "listener", lock: "formal", shield: "leader", key: "sharp", link: "presenter", seedling: "calm",
  recycle: "dots", energy: "party", sun: "happy", megaphone: "presenter", chat: "happy", question: "curious",
  check: "chill", warning: "thinking", sparkles: "dancing", fire: "party", star: "happy", gem: "dots",
  search: "curious", microscope: "doctor", health: "doctor", clipboard: "seated", memo: "reader",
  envelope: "relaxed", finish: "dancing", mountain: "walking", balance: "calm", eyes: "thinking", gift: "playful",
};
