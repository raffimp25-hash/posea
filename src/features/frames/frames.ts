import { MONO, SANS, SERIF } from './draw-utils';
import { LAYOUTS } from './layouts';
import type { FrameCategory, FrameDef, LayoutDef, LayoutId, PaletteId, Rect } from './types';

const BASE = import.meta.env.BASE_URL;

export const CATEGORIES: { id: FrameCategory | 'semua'; label: string }[] = [
  { id: 'semua', label: 'Semua' },
  { id: 'korea', label: 'Korea' },
  { id: 'y2k', label: 'Y2K' },
  { id: 'cute', label: 'Cute' },
  { id: 'aesthetic', label: 'Aesthetic' },
];

const CATEGORY_LABELS: Record<FrameCategory, string> = {
  korea: 'Korea',
  y2k: 'Y2K',
  cute: 'Cute',
  aesthetic: 'Aesthetic',
};

const ALL_PALETTES: PaletteId[] = ['putih', 'rose', 'sage', 'champagne', 'graphite'];

interface OverlaySpec {
  id: string;
  name: string;
  category: FrameCategory;
  blurb: string;
  aspect: number;
  slots: Rect[];
  layout?: 'strip3' | 'strip4' | 'grid4' | 'grid6';
  sampleTitle?: string;
}

const LAYOUT_LABELS: Record<LayoutId, string> = {
  strip3: 'Strip 3',
  strip4: 'Strip 4',
  grid4: 'Kotak 4',
  grid6: 'Kotak 6',
  magazine3: 'Majalah 3',
  polaroid1: 'Polaroid 1',
};

function makeOverlayFrame(spec: OverlaySpec): FrameDef {
  const poses = (spec.slots.length === 3 ? 3 : spec.slots.length === 6 ? 6 : 4) as 3 | 4 | 6;
  const primaryLayout: LayoutId = spec.layout ?? (poses === 3 ? 'strip3' : poses === 6 ? 'grid6' : 'strip4');
  return {
    id: spec.id,
    name: spec.name,
    category: spec.category,
    categoryLabel: CATEGORY_LABELS[spec.category],
    blurb: spec.blurb,
    poses,
    layouts: [primaryLayout],
    primaryLayout,
    palettes: ALL_PALETTES,
    slotRadius: 0,
    sampleTitle: spec.sampleTitle ?? spec.name,
    overlaySrc: `${BASE}frames/${spec.id}.webp`,
    overlayAspect: spec.aspect,
    overlaySlots: spec.slots,
    back(a) {
      // Clean backing paper under transparent cutout slots / beveled borders.
      a.ctx.fillStyle = a.palette.id === 'putih' ? '#FFFFFF' : a.palette.bg;
      a.ctx.fillRect(0, 0, 600, a.D);
    },
  };
}

export const FRAMES: FrameDef[] = [
  makeOverlayFrame({
    id: 'nct-chrome',
    name: 'NCT Chrome',
    category: 'y2k',
    blurb: 'Strip monokrom Y2K dengan aksen krom cair dan papan catur.',
    aspect: 0.4091614906832298,
    slots: [
      { x: 0.10436432637571158, y: 0.03260869565217391, w: 0.7912713472485768, h: 0.19487577639751552 },
      { x: 0.10246679316888045, y: 0.25854037267080743, w: 0.793168880455408, h: 0.18633540372670807 },
      { x: 0.08349146110056926, y: 0.4751552795031056, w: 0.8102466793168881, h: 0.20108695652173914 },
      { x: 0.10246679316888045, y: 0.6925465838509317, w: 0.8235294117647058, h: 0.21428571428571427 },
    ],
  }),
  makeOverlayFrame({
    id: 'denim-arch',
    name: 'Denim Arch',
    category: 'korea',
    blurb: 'Strip denim jahitan putih dengan pita mutiara dan jendela melengkung.',
    aspect: 0.3364406779661017,
    slots: [
      { x: 0.1385390428211587, y: 0.048305084745762714, w: 0.7304785894206549, h: 0.29152542372881357 },
      { x: 0.13350125944584382, y: 0.3576271186440678, w: 0.7380352644836272, h: 0.29152542372881357 },
      { x: 0.1385390428211587, y: 0.6677966101694915, w: 0.7355163727959698, h: 0.2864406779661017 },
    ],
  }),
  makeOverlayFrame({
    id: 'floral-sixteen',
    name: 'Floral Sixteen',
    category: 'cute',
    blurb: 'Kertas krem berbunga dengan bingkai scallop pink vintage.',
    aspect: 0.3382066276803119,
    slots: [
      { x: 0.09221902017291066, y: 0.11988304093567251, w: 0.829971181556196, h: 0.16569200779727095 },
      { x: 0.09221902017291066, y: 0.30116959064327486, w: 0.829971181556196, h: 0.16569200779727095 },
      { x: 0.09221902017291066, y: 0.48148148148148145, w: 0.829971181556196, h: 0.16569200779727095 },
      { x: 0.09221902017291066, y: 0.6617933723196882, w: 0.829971181556196, h: 0.16666666666666666 },
    ],
  }),
  makeOverlayFrame({
    id: 'denim-hearts',
    name: 'Denim Hearts',
    category: 'cute',
    blurb: 'Denim patch jendela hati dengan boneka beruang, stroberi, dan renda.',
    aspect: 0.3325740318906606,
    slots: [
      { x: 0.1506849315068493, y: 0.05466970387243736, w: 0.702054794520548, h: 0.214123006833713 },
      { x: 0.1506849315068493, y: 0.35079726651480636, w: 0.702054794520548, h: 0.23348519362186787 },
      { x: 0.1506849315068493, y: 0.6651480637813212, w: 0.702054794520548, h: 0.21298405466970388 },
    ],
  }),
  makeOverlayFrame({
    id: 'good-vibes-denim',
    name: 'Good Vibes Denim',
    category: 'korea',
    blurb: 'Denim gelap jahitan kuning dan bintang retro.',
    aspect: 0.329971181556196,
    slots: [
      { x: 0.08733624454148471, y: 0.09510086455331412, w: 0.8427947598253275, h: 0.2017291066282421 },
      { x: 0.08733624454148471, y: 0.3515850144092219, w: 0.8427947598253275, h: 0.2017291066282421 },
      { x: 0.08733624454148471, y: 0.6109510086455331, w: 0.8471615720524017, h: 0.2017291066282421 },
    ],
  }),
  makeOverlayFrame({
    id: 'mini-albums-denim',
    name: 'Mini Albums Denim',
    category: 'korea',
    blurb: 'Denim renda putih dengan tiga jendela oval manis.',
    aspect: 0.33429394812680113,
    slots: [
      { x: 0.05603448275862069, y: 0.0893371757925072, w: 0.896551724137931, h: 0.1988472622478386 },
      { x: 0.05603448275862069, y: 0.3256484149855908, w: 0.896551724137931, h: 0.2017291066282421 },
      { x: 0.0603448275862069, y: 0.569164265129683, w: 0.8922413793103449, h: 0.1930835734870317 },
    ],
  }),
  makeOverlayFrame({
    id: 'little-moments-denim',
    name: 'Little Moments Denim',
    category: 'korea',
    blurb: 'Denim biru muda cerah dengan bintang kotak-kotak.',
    aspect: 0.3357348703170029,
    slots: [
      { x: 0.060085836909871244, y: 0.1642651296829971, w: 0.8927038626609443, h: 0.20028818443804033 },
      { x: 0.060085836909871244, y: 0.4020172910662824, w: 0.8927038626609443, h: 0.21613832853025935 },
      { x: 0.060085836909871244, y: 0.6268011527377522, w: 0.8927038626609443, h: 0.21181556195965417 },
    ],
  }),
  makeOverlayFrame({
    id: 'ineco-y2k',
    name: 'Hot Girl i-neco',
    category: 'y2k',
    blurb: 'Denim Y2K dengan bintang glitter pink, rantai perak, dan maskot boneka.',
    aspect: 0.3456998313659359,
    slots: [
      { x: 0.07804878048780488, y: 0.03372681281618887, w: 0.8780487804878049, h: 0.22934232715008432 },
      { x: 0.1024390243902439, y: 0.26138279932546377, w: 0.8195121951219512, h: 0.16188870151770657 },
      { x: 0.1024390243902439, y: 0.4974704890387858, w: 0.8536585365853658, h: 0.13490725126475547 },
      { x: 0.1073170731707317, y: 0.7251264755480608, w: 0.7951219512195122, h: 0.11804384485666104 },
    ],
  }),
  makeOverlayFrame({
    id: 'celestial-clouds',
    name: 'Celestial Clouds',
    category: 'aesthetic',
    blurb: 'Langit malam ungu dengan awan keemasan dan bintang.',
    aspect: 0.3448275862068966,
    slots: [
      { x: 0.08857142857142856, y: 0.033497536945812804, w: 0.8257142857142857, h: 0.23645320197044334 },
      { x: 0.07142857142857142, y: 0.30049261083743845, w: 0.8571428571428571, h: 0.24532019704433497 },
      { x: 0.07142857142857142, y: 0.5724137931034483, w: 0.8571428571428571, h: 0.2413793103448276 },
    ],
  }),
  makeOverlayFrame({
    id: 'boom-dark',
    name: 'Boom Dark Y2K',
    category: 'y2k',
    blurb: 'Strip hitam grunge dengan stiker BOOM!, bulan sabit, dan gelombang suara.',
    aspect: 0.350210970464135,
    slots: [
      { x: 0.13855421686746988, y: 0.05485232067510549, w: 0.7289156626506024, h: 0.18565400843881857 },
      { x: 0.12048192771084337, y: 0.31223628691983124, w: 0.7469879518072289, h: 0.19198312236286919 },
      { x: 0.12650602409638553, y: 0.5506329113924051, w: 0.7409638554216867, h: 0.17932489451476794 },
      { x: 0.10240963855421686, y: 0.7763713080168776, w: 0.7831325301204819, h: 0.20042194092827004 },
    ],
  }),
  makeOverlayFrame({
    id: 'newjeans-os',
    name: 'NewJeans Retro OS',
    category: 'korea',
    blurb: 'Jendela OS retro biru langit dengan bingkai hati dan ilustrasi chibi.',
    aspect: 0.4020618556701031,
    slots: [
      { x: 0.11282051282051282, y: 0.2865979381443299, w: 0.6564102564102564, h: 0.1958762886597938 },
      { x: 0.15384615384615385, y: 0.488659793814433, w: 0.6256410256410256, h: 0.1979381443298969 },
      { x: 0.18974358974358974, y: 0.7298969072164948, w: 0.6666666666666666, h: 0.21649484536082475 },
    ],
  }),
  makeOverlayFrame({
    id: 'tomorrow-wings',
    name: 'Tomorrow Wings',
    category: 'y2k',
    blurb: 'Strip biru es Y2K dengan gitar elektrik, rantai, dan tipografi krom.',
    aspect: 0.3273809523809524,
    slots: [
      { x: 0.03636363636363636, y: 0.027777777777777776, w: 0.9151515151515152, h: 0.19047619047619047 },
      { x: 0.03636363636363636, y: 0.25992063492063494, w: 0.9151515151515152, h: 0.18253968253968253 },
      { x: 0.03636363636363636, y: 0.48214285714285715, w: 0.9151515151515152, h: 0.18452380952380953 },
      { x: 0.03636363636363636, y: 0.7043650793650794, w: 0.9151515151515152, h: 0.1865079365079365 },
    ],
  }),
  makeOverlayFrame({
    id: 'pretty-pop',
    name: 'Pretty Pop',
    category: 'korea',
    blurb: 'Kolase ceria penuh warna dengan stiker bintang dan hati pop-art.',
    aspect: 0.3333333333333333,
    slots: [
      { x: 0.13043478260869565, y: 0.059782608695652176, w: 0.7364130434782609, h: 0.22554347826086957 },
      { x: 0.14673913043478262, y: 0.32608695652173914, w: 0.7092391304347826, h: 0.24547101449275363 },
      { x: 0.15217391304347827, y: 0.6086956521739131, w: 0.7038043478260869, h: 0.24547101449275363 },
    ],
  }),
  makeOverlayFrame({
    id: 'y2k-rhinestone',
    name: 'Y2K Rhinestone',
    category: 'y2k',
    blurb: 'Krom cair gelap dengan bingkai berlian, pita metalik, dan bintang.',
    aspect: 0.4797297297297297,
    slots: [
      { x: 0.11267605633802817, y: 0.05574324324324324, w: 0.7746478873239436, h: 0.25 },
      { x: 0.11267605633802817, y: 0.36317567567567566, w: 0.7746478873239436, h: 0.2533783783783784 },
      { x: 0.11267605633802817, y: 0.6706081081081081, w: 0.7746478873239436, h: 0.2516891891891892 },
    ],
  }),
  makeOverlayFrame({
    id: 'purple-star-zine',
    name: 'Purple Star Zine',
    category: 'y2k',
    layout: 'strip3',
    blurb: 'Strip ungu kolase zine dengan corat-coret bintang rock dan tulisan Star.',
    aspect: 0.3639304488475536,
    slots: [
      { x: 0.1671, y: 0.0589, w: 0.6632, h: 0.2217 },
      { x: 0.1671, y: 0.3115, w: 0.6632, h: 0.2217 },
      { x: 0.1671, y: 0.5688, w: 0.6632, h: 0.2226 },
    ],
  }),
  makeOverlayFrame({
    id: 'woozi-2x2',
    name: 'Woozi 2×2',
    category: 'korea',
    layout: 'grid4',
    blurb: 'Grid 2×2 hitam neon dengan coretan pastel dan aksen pita kartu.',
    aspect: 0.6701414743112435,
    slots: [
      { x: 0.0387, y: 0.1023, w: 0.4172, h: 0.4193 },
      { x: 0.5419, y: 0.1023, w: 0.4151, h: 0.4193 },
      { x: 0.0409, y: 0.4798, w: 0.4172, h: 0.4193 },
      { x: 0.5419, y: 0.4798, w: 0.4151, h: 0.4193 },
    ],
  }),
  makeOverlayFrame({
    id: 'mothinity-cloud-2x2',
    name: 'Mothinity Cloud 2×2',
    category: 'cute',
    layout: 'grid4',
    blurb: 'Grid 2×2 hitam putih dengan awan lembut, balon chat, dan karakter menggemaskan.',
    aspect: 0.7234726688102894,
    slots: [
      { x: 0.0553, y: 0.1467, w: 0.4101, h: 0.3 },
      { x: 0.5161, y: 0.1467, w: 0.4332, h: 0.3 },
      { x: 0.0553, y: 0.5167, w: 0.4101, h: 0.36 },
      { x: 0.5161, y: 0.5167, w: 0.4332, h: 0.36 },
    ],
  }),
  makeOverlayFrame({
    id: 'mothinity-mono-4',
    name: 'Mothinity Mono 4',
    category: 'cute',
    layout: 'strip4',
    blurb: 'Strip 4 pose monokrom dengan motif awan dan stiker kelinci chibi.',
    aspect: 0.36809815950920244,
    slots: [
      { x: 0.1062, y: 0.0684, w: 0.7965, h: 0.2085 },
      { x: 0.1062, y: 0.2769, w: 0.7965, h: 0.1759 },
      { x: 0.1062, y: 0.4984, w: 0.7965, h: 0.2085 },
      { x: 0.1062, y: 0.7166, w: 0.7965, h: 0.1987 },
    ],
  }),
  makeOverlayFrame({
    id: 'mothinity-twin-3',
    name: 'Mothinity Twin 3',
    category: 'cute',
    layout: 'strip3',
    blurb: 'Strip 3 pose ilustratif monokrom penuh detail kelinci dan mata komik.',
    aspect: 0.36809815950920244,
    slots: [
      { x: 0.1062, y: 0.1173, w: 0.7965, h: 0.1726 },
      { x: 0.115, y: 0.3779, w: 0.7876, h: 0.228 },
      { x: 0.115, y: 0.6515, w: 0.7876, h: 0.215 },
    ],
  }),
  makeOverlayFrame({
    id: 'mothinity-dark-2x2',
    name: 'Mothinity Dark 2×2',
    category: 'aesthetic',
    layout: 'grid4',
    blurb: 'Grid 2×2 bergaya dark-cute monokrom dengan maskot duo di bagian bawah.',
    aspect: 0.7358953393295176,
    slots: [
      { x: 0.0575, y: 0.1466, w: 0.4292, h: 0.3713 },
      { x: 0.5221, y: 0.1466, w: 0.4248, h: 0.3713 },
      { x: 0.0575, y: 0.5179, w: 0.4292, h: 0.3583 },
      { x: 0.5221, y: 0.5179, w: 0.4248, h: 0.3583 },
    ],
  }),
  makeOverlayFrame({
    id: 'mothinity-angel-3x2',
    name: 'Mothinity Angel 3×2',
    category: 'aesthetic',
    layout: 'grid6',
    blurb: 'Kolase horizontal 6 pose dengan karakter sayap malaikat monokrom.',
    aspect: 1.4201183431952662,
    slots: [
      { x: 0.0662, y: 0.1436, w: 0.2753, h: 0.3911 },
      { x: 0.3589, y: 0.1436, w: 0.2787, h: 0.3911 },
      { x: 0.6585, y: 0.1436, w: 0.2718, h: 0.3911 },
      { x: 0.0662, y: 0.5693, w: 0.2753, h: 0.396 },
      { x: 0.3589, y: 0.5693, w: 0.2753, h: 0.396 },
      { x: 0.6585, y: 0.5693, w: 0.2718, h: 0.396 },
    ],
  }),
  makeOverlayFrame({
    id: 'rockstar-kitty',
    name: 'Rockstar Kitty',
    category: 'y2k',
    layout: 'strip4',
    blurb: 'Strip punk pink-hitam dengan siluet kepala kucing, petir, dan gitar.',
    aspect: 0.3345724907063197,
    slots: [
      { x: 0.0909, y: 0.0456, w: 0.8523, h: 0.1711 },
      { x: 0.0625, y: 0.2357, w: 0.8807, h: 0.2053 },
      { x: 0.0625, y: 0.4354, w: 0.8807, h: 0.2186 },
      { x: 0.0625, y: 0.6692, w: 0.8807, h: 0.2072 },
    ],
  }),
  makeOverlayFrame({
    id: 'kaytran-red',
    name: 'Kaytran Red Film',
    category: 'korea',
    layout: 'strip4',
    blurb: 'Strip film noir merah-hitam dengan jendela bundar dan ikon headphone.',
    aspect: 0.31790886612504415,
    slots: [
      { x: 0.0854, y: 0.0335, w: 0.8291, h: 0.1853 },
      { x: 0.0854, y: 0.2444, w: 0.8342, h: 0.1997 },
      { x: 0.0854, y: 0.4633, w: 0.8342, h: 0.2029 },
      { x: 0.0854, y: 0.6837, w: 0.8342, h: 0.1933 },
    ],
  }),
  makeOverlayFrame({
    id: 'heart-strike',
    name: 'Heart Strike 2×2',
    category: 'korea',
    layout: 'grid4',
    blurb: 'Grid 2×2 putih sketsa dengan bentuk telinga kucing, hati, persegi, dan oval.',
    aspect: 0.6813020439061317,
    slots: [
      { x: 0.0641, y: 0.0983, w: 0.4199, h: 0.4148 },
      { x: 0.5128, y: 0.1092, w: 0.4167, h: 0.4039 },
      { x: 0.0641, y: 0.5284, w: 0.4199, h: 0.4148 },
      { x: 0.5128, y: 0.5284, w: 0.4135, h: 0.4105 },
    ],
  }),
  makeOverlayFrame({
    id: 'movie-ticket',
    name: 'Movie Ticket',
    category: 'aesthetic',
    layout: 'strip4',
    blurb: 'Tiket bioskop klasik cokelat-krem berpinggir perangko dengan 4 bingkai.',
    aspect: 0.35545023696682465,
    slots: [
      { x: 0.1517, y: 0.1875, w: 0.7138, h: 0.1728 },
      { x: 0.1517, y: 0.3701, w: 0.7138, h: 0.1765 },
      { x: 0.1517, y: 0.5515, w: 0.7138, h: 0.1765 },
      { x: 0.1517, y: 0.7341, w: 0.7138, h: 0.1765 },
    ],
  }),
  makeOverlayFrame({
    id: 'woodz-comic',
    name: 'Woodz Comic',
    category: 'korea',
    layout: 'strip3',
    blurb: 'Strip komik berwarna ceria dengan karakter topi oranye dan ilustrasi dinamis.',
    aspect: 0.3333333333333333,
    slots: [
      { x: 0.1141, y: 0.0951, w: 0.7908, h: 0.2047 },
      { x: 0.1141, y: 0.3424, w: 0.7908, h: 0.202 },
      { x: 0.1141, y: 0.5924, w: 0.7908, h: 0.202 },
    ],
  }),
  makeOverlayFrame({
    id: 'woodz-chalk',
    name: 'Woodz Chalk',
    category: 'aesthetic',
    layout: 'strip3',
    blurb: 'Strip papan tulis hitam minimalis dengan sketsa kapur putih dan bola.',
    aspect: 0.3333333333333333,
    slots: [
      { x: 0.125, y: 0.0951, w: 0.7853, h: 0.2047 },
      { x: 0.125, y: 0.3424, w: 0.7853, h: 0.202 },
      { x: 0.125, y: 0.5924, w: 0.7853, h: 0.202 },
    ],
  }),
  makeOverlayFrame({
    id: 'retro-1990s',
    name: 'Retro 1990s',
    category: 'aesthetic',
    layout: 'strip4',
    blurb: 'Strip retro marun-kuning kotak catur dengan kamera klasik, bola biliar, dan karcis.',
    aspect: 0.3301540719002201,
    slots: [
      { x: 0.1753, y: 0.1176, w: 0.6494, h: 0.1556 },
      { x: 0.1753, y: 0.296, w: 0.6494, h: 0.1546 },
      { x: 0.1753, y: 0.4696, w: 0.6494, h: 0.1556 },
      { x: 0.1753, y: 0.6423, w: 0.6494, h: 0.1575 },
    ],
  }),
  makeOverlayFrame({
    id: 'heroes-red-2x3',
    name: 'Heroes Red 2×3',
    category: 'korea',
    layout: 'grid6',
    blurb: 'Grid 2×3 merah band rock dengan bingkai hati di tengah dan ilustrasi chibi.',
    aspect: 0.6671608598962194,
    slots: [
      { x: 0.0665, y: 0.0536, w: 0.4072, h: 0.2477 },
      { x: 0.5208, y: 0.0536, w: 0.41, h: 0.2477 },
      { x: 0.0665, y: 0.3364, w: 0.4072, h: 0.2477 },
      { x: 0.5208, y: 0.3364, w: 0.41, h: 0.2477 },
      { x: 0.0665, y: 0.6192, w: 0.4072, h: 0.2495 },
      { x: 0.5208, y: 0.6192, w: 0.41, h: 0.2495 },
    ],
  }),
  makeOverlayFrame({
    id: 'genic-black-2x2',
    name: 'Genic Graffiti 2×2',
    category: 'y2k',
    layout: 'grid4',
    blurb: 'Grid 2×2 street graffiti hitam dengan tulang punggung krom cair yang edgy.',
    aspect: 0.6844106463878327,
    slots: [
      { x: 0.035, y: 0.0455, w: 0.4353, h: 0.4043 },
      { x: 0.5297, y: 0.0455, w: 0.4353, h: 0.4043 },
      { x: 0.035, y: 0.4749, w: 0.4353, h: 0.4055 },
      { x: 0.5297, y: 0.4749, w: 0.4353, h: 0.4055 },
    ],
  }),
  makeOverlayFrame({
    id: 'hirono-polaroid',
    name: 'Hirono Sketch',
    category: 'cute',
    layout: 'strip4',
    blurb: 'Strip garis biru pastel hangat dengan ilustrasi buku cerita dan kucing lucu.',
    aspect: 0.338855421686747,
    slots: [
      { x: 0.1643, y: 0.0486, w: 0.6748, h: 0.1611 },
      { x: 0.1643, y: 0.2583, w: 0.6748, h: 0.1611 },
      { x: 0.1643, y: 0.468, w: 0.6748, h: 0.1623 },
      { x: 0.1643, y: 0.6777, w: 0.6748, h: 0.1623 },
    ],
  }),
  makeOverlayFrame({
    id: 'one-fine-day',
    name: 'One Fine Day',
    category: 'cute',
    layout: 'strip3',
    blurb: 'Strip biru dongker dengan tipografi gelembung pink, bintang mungil, dan kucing mengintip.',
    aspect: 0.3290676416819013,
    slots: [
      { x: 0.0769, y: 0.1747, w: 0.8615, h: 0.2278 },
      { x: 0.0769, y: 0.4278, w: 0.8615, h: 0.243 },
      { x: 0.0769, y: 0.6962, w: 0.8615, h: 0.2051 },
    ],
  }),
];

export const DEFAULT_FRAME_ID = FRAMES[0].id;

export const FRAME_MAP: Record<string, FrameDef> = Object.fromEntries(FRAMES.map((f) => [f.id, f]));

export function framesForLayout(layoutId: string): FrameDef[] {
  return FRAMES.filter((f) => (f.layouts as string[]).includes(layoutId));
}

export function layoutForFrame(frame: FrameDef): LayoutDef {
  const base = LAYOUTS[frame.primaryLayout];
  if (!frame.overlayAspect || !frame.overlaySlots?.length) {
    return base;
  }
  const width = 600;
  const height = Math.round(width / frame.overlayAspect);
  return {
    id: frame.primaryLayout,
    name: LAYOUT_LABELS[frame.primaryLayout] ?? base.name,
    poses: frame.overlaySlots.length,
    width,
    height,
    aspect: frame.overlayAspect,
    slots: frame.overlaySlots.map((r) => ({
      x: r.x * width,
      y: r.y * height,
      w: r.w * width,
      h: r.h * height,
    })),
  };
}

export { MONO, SANS, SERIF };
