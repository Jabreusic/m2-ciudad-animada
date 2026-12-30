// M2 Rig 3D Unificado — Fase 2: 6 Arquetipos 3D de Agarre y Renderizado para los 114 Props de Producción.
// Preserva intactos los sólidos dedicados de glass, phone y plate; enruta los demás 110 props
// por arquetipo cinemático (cylinder, flat, handle, pinch, twoHand, carry) con anclaje real 3D.
import { objectCatalog } from '../../object-catalog.js';

const INK = '#201d31';

export const PROP_ARCHETYPES = {
  cylinder: {
    gripPose: 'cylinder',
    solidKind: 'glass',
    radius: 7.5,
    halfHeight: 19,
    offset: (s, side, pelY) => [side * (s.shoulderHalf + 20), s.legSpan + pelY + s.torsoLen * 0.50, 54]
  },
  flat: {
    gripPose: 'phone',
    solidKind: 'phone',
    radius: 8,
    halfHeight: 16,
    offset: (s, side, pelY) => [side * (s.shoulderHalf + 12), s.legSpan + pelY + s.torsoLen * 0.50, 54]
  },
  handle: {
    gripPose: 'cylinder',
    solidKind: 'glass',
    radius: 6.5,
    halfHeight: 15,
    offset: (s, side, pelY) => [side * (s.shoulderHalf + 26), s.legSpan + pelY + s.torsoLen * 0.56, 62]
  },
  pinch: {
    gripPose: 'pinch',
    solidKind: 'knob',
    radius: 6.0,
    halfHeight: 10,
    offset: (s, side, pelY) => [side * (s.shoulderHalf + 16), s.legSpan + pelY + s.torsoLen * 0.52, 54]
  },
  twoHand: {
    gripPose: 'guitar',
    solidKind: 'guitar',
    radius: 7.0,
    halfHeight: 22,
    twoHanded: true,
    offset: (s, side, pelY) => [side * (s.shoulderHalf * 0.45), s.legSpan + pelY + s.torsoLen * 0.34, 52]
  },
  carry: {
    gripPose: 'bagHandle',
    solidKind: 'bagHandle',
    radius: 4.6,
    halfHeight: 13.5,
    offset: (s, side, pelY) => [side * Math.max(s.shoulderHalf + 18, s.waistHalf + 24), s.legSpan + pelY + s.torsoLen * 0.04, 14]
  }
};

// Exhaustive classification of all 114 production props in src/story.js into the 6 archetypes + visual shape.
const PROP_MAP = {
  // 1. Cylinder (drinks, sticks, mics, torches, blades/handles held vertically)
  glass: ['cylinder', 'glass'], cup: ['cylinder', 'cup'], bottle: ['cylinder', 'bottle'],
  can: ['cylinder', 'can'], waterBottle: ['cylinder', 'bottle'], wine: ['cylinder', 'wine'],
  pitcher: ['cylinder', 'pitcher'], cannedFood: ['cylinder', 'can'],
  torch: ['cylinder', 'torch'], candle: ['cylinder', 'candle'], mic: ['cylinder', 'mic'],
  micStand: ['cylinder', 'micStand'], umbrella: ['cylinder', 'umbrella'], bat: ['cylinder', 'bat'],
  wand: ['cylinder', 'wand'], dumbbell: ['cylinder', 'dumbbell'], trafficCone: ['cylinder', 'cone'],
  lamp: ['cylinder', 'lamp'], trophy: ['cylinder', 'trophy'], grenade: ['cylinder', 'grenade'],
  knife: ['cylinder', 'knife'], axe: ['cylinder', 'axe'], katana: ['cylinder', 'katana'],
  cross: ['cylinder', 'cross'], skull: ['cylinder', 'skull'],

  // 2. Flat / Box (phones, papers, books, wallets, laptops, trays, boxes)
  phone: ['flat', 'phone'], plate: ['flat', 'plate'],
  paper: ['flat', 'paper'], document: ['flat', 'paper'], letter: ['flat', 'letter'],
  receipt: ['flat', 'paper'], napkin: ['flat', 'paper'], sheetMusic: ['flat', 'paper'],
  medicalChart: ['flat', 'clipboard'], clipboard: ['flat', 'clipboard'], map: ['flat', 'map'],
  photo: ['flat', 'photo'], card: ['flat', 'card'], wallet: ['flat', 'wallet'],
  book: ['flat', 'book'], creditBook: ['flat', 'book'], menu: ['flat', 'book'], grimoire: ['flat', 'book'],
  laptop: ['flat', 'laptop'], tray: ['flat', 'tray'], posTerminal: ['flat', 'remote'],
  box: ['flat', 'box'], cardboardBox: ['flat', 'box'], cigarBox: ['flat', 'box'],
  gift: ['flat', 'gift'], audioInterface: ['flat', 'box'], radio: ['flat', 'radio'],
  clothes: ['flat', 'folded'], towel: ['flat', 'folded'], apron: ['flat', 'folded'],
  cake: ['flat', 'cake'], food: ['flat', 'food'], bread: ['flat', 'bread'],

  // 3. Handle / Pistol / Tool grip
  gun: ['handle', 'gun'], pan: ['handle', 'pan'], wrench: ['handle', 'wrench'],
  lantern: ['handle', 'lantern'], remote: ['handle', 'remote'], cameraProp: ['handle', 'camera'],
  magnifying: ['handle', 'magnifying'], detonator: ['handle', 'remote'],

  // 4. Pinch / Small handheld
  domino: ['pinch', 'domino'], keys: ['pinch', 'keys'], money: ['pinch', 'money'], pencil: ['pinch', 'pencil'],
  crayon: ['pinch', 'pencil'], cutlery: ['pinch', 'cutlery'], thermometer: ['pinch', 'pencil'],
  medicine: ['pinch', 'bottle'], rose: ['pinch', 'rose'], flower: ['pinch', 'rose'],
  bouquet: ['pinch', 'bouquet'], ring: ['pinch', 'ring'], apple: ['pinch', 'apple'],
  icecream: ['pinch', 'icecream'], lollipop: ['pinch', 'lollipop'], tissue: ['pinch', 'paper'],
  cigarette: ['pinch', 'cigarette'], cigar: ['pinch', 'cigarette'], lighter: ['pinch', 'lighter'],
  glassesProp: ['pinch', 'glasses'], capProp: ['pinch', 'cap'], watchProp: ['pinch', 'watch'],
  chainProp: ['pinch', 'chain'], headphones: ['pinch', 'headphones'], stethoscope: ['pinch', 'headphones'],
  cables: ['pinch', 'chain'], toy: ['pinch', 'teddy'], teddy: ['pinch', 'teddy'],
  ball: ['pinch', 'ball'], balloon: ['pinch', 'balloon'], kite: ['pinch', 'kite'],

  // 5. Two-handed / Large instruments & long items
  guitar: ['twoHand', 'guitar'], rifle: ['twoHand', 'rifle'], broom: ['twoHand', 'broom'],
  barbell: ['twoHand', 'barbell'], midiKeyboard: ['twoHand', 'keyboard'], waterJug: ['twoHand', 'jug'],

  // 6. Carry / Hanging bags, cases, shields
  backpack: ['carry', 'bag'], purse: ['carry', 'purse'], bag: ['carry', 'bag'],
  shoppingBag: ['carry', 'bag'], briefcase: ['carry', 'briefcase'], suitcase: ['carry', 'suitcase'],
  instrumentCase: ['carry', 'briefcase'], medkit: ['carry', 'medkit'], toolbox: ['carry', 'toolbox'],
  bucket: ['carry', 'bucket'], shield: ['carry', 'shield']
};

export function resolvePropArchetype(propId) {
  if (!propId || propId === 'none') return null;
  const entry = PROP_MAP[propId] || ['flat', 'box'];
  const [archetype, shape] = entry;
  const spec = PROP_ARCHETYPES[archetype];
  const cat = objectCatalog[propId];
  return {
    id: propId,
    archetype,
    shape,
    color: cat?.color || '#7c96ad',
    gripPose: spec.gripPose,
    solidKind: spec.solidKind,
    radius: spec.radius,
    halfHeight: spec.halfHeight,
    twoHanded: !!spec.twoHanded,
    offset: spec.offset
  };
}

// Clean stylized 2D cartoon renderer anchored to the projected 3D hand position.
export function drawArchetypeProp(c, propId, px, py, opts = {}) {
  const info = resolvePropArchetype(propId);
  if (!info) return;
  const col = opts.dbgFill || info.color;
  const tilt = opts.tilt || 0;
  const sc = opts.scale || 1;
  const dir = opts.dir || 1;

  const paint = (d, fill, stroke = INK, w = 2.6) => {
    const p = typeof d === 'string' ? new Path2D(d) : d;
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (stroke && w > 0) { c.strokeStyle = stroke; c.lineWidth = w; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(p); }
  };
  const oval = (x, y, rx, ry, fill, stroke = INK, w = 2.4) => {
    c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke && w > 0) { c.strokeStyle = stroke; c.lineWidth = w; c.stroke(); }
  };
  const line = (x1, y1, x2, y2, w = 2.4, stroke = INK) => {
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineWidth = w; c.strokeStyle = stroke; c.lineCap = 'round'; c.stroke();
  };

  c.save();
  c.translate(px, py);
  c.rotate(tilt);
  c.scale(sc, sc);

  switch (info.shape) {
    case 'cup':
      paint('M-11 -14 H11 L9 12 Q0 15 -9 12 Z', col);
      paint('M10 -9 Q19 -9 19 0 Q19 9 9 8', null, INK, 2.8);
      if (!opts.dbgFill) oval(0, -14, 10, 3.2, '#5a3822', INK, 1.6);
      break;
    case 'bottle':
      paint('M-4 -30 H4 V-18 L9 -10 V16 Q9 20 5 20 H-5 Q-9 20 -9 16 V-10 L-4 -18 Z', col);
      if (!opts.dbgFill) paint('M-8 -4 H8 V7 H-8 Z', '#f6f2e4', INK, 1.4);
      break;
    case 'can':
      paint('M-9 -14 H9 V14 H-9 Z', col);
      oval(0, -14, 9, 2.6, '#d9e0e8', INK, 1.8);
      break;
    case 'wine':
      line(0, 2, 0, 20, 2.8); line(-8, 20, 8, 20, 2.8);
      paint('M-10 -22 H10 Q10 -2 0 2 Q-10 -2 -10 -22 Z', 'rgba(225,244,255,0.75)');
      if (!opts.dbgFill) paint('M-8 -11 H8 Q8 -2 0 1 Q-8 -2 -8 -11 Z', col, null, 0);
      break;
    case 'torch':
      paint('M-5 -12 H5 L3 24 H-3 Z', '#7b4f2c');
      paint('M-8 -16 H8 L6 -10 H-6 Z', '#4a4e5c');
      if (!opts.dbgFill) {
        paint('M0 -42 Q12 -28 8 -16 H-8 Q-12 -28 0 -42 Z', '#ff8c24', '#d94814', 2.0);
        paint('M0 -33 Q6 -23 4 -16 H-4 Q-6 -23 0 -33 Z', '#ffe36e', null, 0);
      }
      break;
    case 'candle':
      paint('M-6 -14 H6 V18 H-6 Z', '#fff8e7');
      if (!opts.dbgFill) paint('M0 -28 Q5 -20 3 -15 H-3 Q-5 -20 0 -28 Z', '#ffb324', '#d95314', 1.6);
      break;
    case 'mic':
      paint('M-4 -4 H4 L2.5 22 H-2.5 Z', '#28303e');
      oval(0, -12, 9, 10, '#8d99a8');
      line(-8, -12, 8, -12, 1.8, INK);
      break;
    case 'umbrella':
      line(0, -64, 0, 8, 3.2, '#4a3a2a');
      paint('M0 8 Q0 15 7 15', null, '#4a3a2a', 3.0);
      paint('M-40 -48 Q0 -76 40 -48 Q20 -54 0 -48 Q-20 -54 -40 -48 Z', col);
      break;
    case 'bag': case 'purse': case 'briefcase': case 'suitcase': case 'medkit': case 'toolbox':
      paint('M-18 8 H18 V38 H-18 Z', col);
      paint('M-8 8 Q-8 -3 0 -3 Q8 -3 8 8', null, INK, 2.8);
      if (info.shape === 'medkit') { line(-6, 23, 6, 23, 3.2, '#e03a3a'); line(0, 17, 0, 29, 3.2, '#e03a3a'); }
      break;
    case 'gun':
      c.scale(dir, 1);
      paint('M-10 -12 H22 V-2 H4 L-2 16 H-12 L-8 -2 H-10 Z', '#2f3644');
      paint('M0 -2 H9 V5 H1 Z', null, INK, 1.8);
      break;
    case 'rifle':
      c.scale(dir, 1);
      paint('M-34 -4 H36 V3 H6 L0 12 H-10 L-6 3 H-34 Z', '#2e3440');
      paint('M-34 -3 H-14 V6 H-34 Z', '#6b4528');
      break;
    case 'guitar': {
      // Acoustic guitar tilted naturally across torso (fretting hand left, strumming hand right)
      if(!opts.planeAligned)c.rotate(-0.18);
      paint('M-22 -2 H78 V7 H-22 Z', '#6e4022', INK, 2.6);
      paint('M76 -5 H92 V10 H76 Z', '#4d2b16', INK, 2.4);
      paint('M-52 -24 Q-30 -32 -16 -18 Q-4 -26 12 -18 Q24 -6 14 14 Q2 28 -18 22 Q-34 32 -52 22 Q-64 2 -52 -24 Z', '#d98834', INK, 3.0);
      oval(-16, 1, 10, 10, '#2a1d18', INK, 2.0);
      line(-34, -2, 78, -2, 1.2, '#f5ebd1');
      line(-34, 2, 78, 2, 1.2, '#f5ebd1');
      line(-34, 6, 78, 6, 1.2, '#f5ebd1');
      break;
    }
    case 'paper': case 'letter': case 'photo': case 'map':
      paint('M-15 -19 H15 V19 H-15 Z', info.shape === 'map' ? '#f2e4bd' : '#fcfaf2');
      if (info.shape === 'letter') paint('M-15 -19 L0 -4 L15 -19', null, INK, 1.8);
      else if (info.shape === 'photo') paint('M-11 -14 H11 V6 H-11 Z', '#79b4d9', INK, 1.4);
      else { line(-10, -10, 10, -10, 1.6, '#7a8a99'); line(-10, -2, 8, -2, 1.6, '#7a8a99'); line(-10, 6, 10, 6, 1.6, '#7a8a99'); }
      break;
    case 'book': case 'clipboard':
      paint('M-16 -20 H16 V20 H-16 Z', col);
      line(-11, -20, -11, 20, 2.0, INK);
      if (info.shape === 'clipboard') paint('M-7 -24 H7 V-17 H-7 Z', '#b0bcc8');
      break;
    case 'wallet': case 'card':
      paint('M-16 -11 H16 V11 H-16 Z', col);
      paint('M4 -4 H16 V4 H4 Z', '#d9b56b', INK, 1.6);
      break;
    case 'laptop':
      paint('M-22 -24 H22 V2 H-22 Z', '#384354');
      paint('M-18 -20 H18 V-2 H-18 Z', '#9bd9e9', INK, 1.4);
      paint('M-26 2 H26 L22 10 H-22 Z', '#8f9cab');
      break;
    case 'tray':
      oval(0, -4, 30, 8, '#c6cfd9', INK, 2.6);
      oval(0, -4, 23, 5, null, '#8f9ba8', 1.4);
      break;
    case 'keys':
      oval(0, -8, 6, 6, null, '#d4af37', 2.8);
      line(-2, -2, -6, 14, 2.8, '#d4af37'); line(2, -2, 7, 13, 2.8, '#c29b27');
      line(-6, 10, -2, 10, 2.2, '#d4af37'); line(7, 9, 11, 9, 2.2, '#c29b27');
      break;
    case 'money':
      paint('M-16 -9 H16 V9 H-16 Z', '#62b56e');
      oval(0, 0, 5, 5, '#3d8247', INK, 1.4);
      break;
    case 'pencil':
      paint('M-3 -22 H3 V14 L0 22 L-3 14 Z', col);
      paint('M-3 -22 H3 V-16 H-3 Z', '#e88b98', INK, 1.5);
      break;
    case 'rose': case 'bouquet':
      line(0, -10, 0, 22, 2.6, '#2f7a3e');
      oval(0, -14, 8, 8, '#d9324b');
      if (info.shape === 'bouquet') { oval(-9, -11, 7, 7, '#f07898'); oval(9, -11, 7, 7, '#f2b84b'); }
      break;
    case 'apple':
      oval(0, 0, 11, 10, '#d93636');
      line(0, -10, 2, -16, 2.2, '#5c3c24');
      oval(5, -14, 4, 2.2, '#47a34b', INK, 1.2);
      break;
    case 'icecream':
      paint('M-8 0 H8 L0 22 Z', '#e0a960');
      oval(0, -6, 10, 9, '#f7c2d4');
      break;
    case 'lollipop':
      line(0, 0, 0, 22, 2.4, '#eee');
      oval(0, -8, 10, 10, '#e85d8a');
      break;
    case 'knife': case 'katana': case 'axe': case 'bat': case 'broom':
      line(0, -34, 0, 22, 3.6, info.shape === 'bat' || info.shape === 'broom' ? '#b87c4b' : '#4a5568');
      if (info.shape === 'knife' || info.shape === 'katana') paint('M-4 -36 L5 -30 L3 -4 H-3 Z', '#d2dce6');
      else if (info.shape === 'axe') paint('M0 -34 Q18 -36 18 -18 Q10 -14 0 -18 Z', '#b4c0cc');
      else if (info.shape === 'broom') paint('M-12 18 H12 L16 34 H-16 Z', '#d9b560');
      break;
    case 'shield':
      paint('M-18 -20 H18 V4 Q0 24 -18 4 Z', col);
      paint('M-10 -12 H10 V2 Q0 14 -10 2 Z', '#f3bf72', INK, 1.8);
      break;
    case 'radio': case 'camera': case 'remote':
      paint('M-16 -12 H16 V12 H-16 Z', col);
      oval(info.shape === 'camera' ? 0 : -6, 0, 6, 6, '#1f2836', '#dce8f2', 1.8);
      if (info.shape === 'radio') line(10, -12, 16, -28, 2.2, '#aeb8c2');
      break;
    case 'pan':
      line(0, 0, 0, 22, 3.6, '#2a303a');
      oval(0, -14, 18, 12, '#343b46');
      break;
    case 'wrench':
      line(0, -16, 0, 20, 4.2, '#aeb8c4');
      paint('M-8 -24 Q0 -12 8 -24 L8 -14 Q0 -10 -8 -14 Z', '#aeb8c4');
      break;
    case 'ball': case 'balloon': case 'trophy': case 'ring':
      if (info.shape === 'ring') oval(0, 0, 7, 7, null, '#f2c94c', 3.0);
      else if (info.shape === 'trophy') { paint('M-12 -20 H12 L7 0 H-7 Z', '#f2c249'); line(0, 0, 0, 12, 3.4, '#d9a42e'); paint('M-9 12 H9 V18 H-9 Z', '#6b4726'); }
      else { oval(0, info.shape === 'balloon' ? -18 : 0, 13, 14, col); if (info.shape === 'balloon') line(0, -4, 0, 20, 1.6, INK); }
      break;
    default:
      paint('M-14 -14 H14 V14 H-14 Z', col);
      if (!opts.dbgFill) line(-14, -4, 14, -4, 1.8, INK);
      break;
  }
  c.restore();
}
