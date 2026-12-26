import { svg } from '../../ui/svg';

// A 100-unit square, including the shadow. Garnishes reuse the full-size drawings.
const ink = '#603b41', cream = '#fff3cd', gold = '#ffcb52', toast = '#d97c39', cocoa = '#713c32';
const red = '#f44250', pink = '#ff9bac', green = '#70b94e', mint = '#62caca', ice = '#b7edff';
const path = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
const line = (d: string, color = ink, width = 4) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
const oval = (x: number, y: number, r: number, color: string, h = r) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${h}" fill="${color}"/>`;
const spot = (x: number, y: number, r: number, color: string) => `<g stroke="none">${oval(x, y, r, color)}</g>`;
const shine = (x: number, y: number) => line(`M${x} ${y}q2 -7 10 -9`, '#fff9', 6);
const at = (drawing: string, x: number, y: number, scale: number, angle = 0) =>
    `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale}) translate(-50 -50)">${drawing}</g>`;
const row = (n: number, draw: (i: number) => string) => Array.from({ length: n }, (_, i) => draw(i)).join('');
const leaf = path('M46 23Q55 1 77 9Q71 28 46 23Z', green);
const cap = path('M49 22L39 7L53 14L64 6L60 21L78 25L56 30L47 40L42 28L22 28Z', green);
const berry = path('M50 94C35 91 -14 15 50 19C114 14 67 92 50 94Z', red)
    + line('M32 41l2 4M52 48v4M68 39l-2 5M46 66l2 4', cream, 5) + cap;
const apple = path('M50 29C8 5 0 64 30 88Q39 95 50 89C81 107 109 1 50 29Z', '#a7d853')
    + leaf + line('M50 32Q50 15 38 9', cocoa, 6) + shine(26, 46);
const cheese = path('M9 49L71 13Q90 25 92 43V83L9 88Z', gold)
    + path('M9 49L71 13Q90 25 92 43Z', '#ffec85') + spot(40, 65, 9, toast) + spot(76, 62, 6, toast) + spot(64, 34, 5, toast);
const carrot = line('M61 33L60 9M65 36L83 13M69 39L91 31', green, 10)
    + path('M11 92Q14 61 39 29Q54 13 74 40Q85 61 11 92Z', '#ff9331') + line('M34 38l11 8M23 56l10 7M51 71l-9 -7', '#b6512f');
const banana = path('M68 10L78 8L81 23C116 79 46 114 8 65L13 57Q63 73 70 28Z', '#ffdf46')
    + line('M26 73Q76 87 80 38', '#eda62d', 5) + line('M68 11l10 -3M9 65l4 -6', cocoa, 7);
const bar = path('M11 7H89V93H11Z', cocoa) + row(4, i => at(path('M8 8H92V92H8Z', '#99563e') + line('M20 63V21H74', '#da9571', 9), 32 + i % 2 * 36, 30 + Math.floor(i / 2) * 40, .4));
const dice = (top: string, side: string) => path('M11 24L62 8L90 28V78L37 93L11 73Z', top) + path('M37 43L90 28V78L37 93Z', side)
    + line('M11 24L37 43') + line('M21 45V62L27 67M49 53L64 49', '#fff', 6);
const tomato = oval(50, 56, 42, red, 35) + shine(20, 50) + cap;
const face = oval(35, 51, 10, 'white', 12) + oval(65, 48, 11, 'white', 14)
    + spot(39, 53, 5, ink) + spot(61, 52, 5, ink) + path('M39 66Q54 72 66 62Q56 90 39 66Z', pink);
const ingredients: Record<string, string> = {
    farine: path('M31 27L21 8Q50 14 79 8L69 27Q107 91 73 92H27Q-7 91 31 27Z', '#f4d395')
        + line('M29 27H71', red, 8) + line('M50 81V46M50 72L35 61M50 60L36 48M50 72L65 61M50 60L64 48', toast, 7)
        + oval(50, 43, 4, gold, 8),
    oeuf: path('M50 7C78 7 110 93 50 93C-10 93 22 7 50 7Z', '#ffd69b')
        + line('M26 53Q29 36 39 26', '#fff8dd', 7) + spot(62, 72, 4, toast) + spot(71, 62, 2, toast),
    lait: path('M33 14H67V30L77 46V87Q77 93 69 93H31Q23 93 23 87V46L33 30Z', '#fff')
        + path('M23 45H77V79H23Z', mint) + path('M50 50Q29 74 50 74Q71 74 50 50Z', 'white')
        + path('M29 7H71V20H29Z', '#52abc6'),
    tomate: tomato, fromage: cheese, pomme: apple, chocolat: at(bar, 50, 50, .92, 12),
    eau: path('M50 5C42 23 16 39 16 60A34 33 0 0 0 84 60C84 39 58 23 50 5Z', '#58c1fa')
        + line('M28 61Q29 52 38 43', 'white', 7) + spot(34, 73, 4, 'white'),
    glacon: dice(ice, '#78ccf6'), fraise: berry, carotte: carrot, banane: banana,
};

const plate = oval(50, 72, 46, '#e1faf6', 19) + oval(50, 71, 36, '#a7dcda', 11);
const steam = line('M37 32C24 24 48 19 36 9M60 28C48 22 68 15 60 7', '#aa91ab', 5);
const bowl = (soup: string, topping = '', pot = mint) =>
    path('M6 48Q9 91 50 91Q91 91 94 48Z', pot) + oval(50, 48, 44, cream, 18)
    + oval(50, 51, 39, soup, 13) + line('M21 70Q25 76 32 78', '#fff9', 5) + topping;
const glass = (fill: string) => path('M17 25H83L74 90H26Z', fill) + oval(50, 25, 33, cream, 9)
    + line('M29 41L32 66', '#fff9', 6);
const swirl = (color: string) => line('M23 49C43 29 99 54 63 58C20 63 36 41 56 50', color, 5);
const curls = (color: string) => row(4, i => line(`M${25 + 15 * i} 32c-20 13 18 15 0 33`, toast, 12)
    + line(`M${25 + 15 * i} 32c-20 13 18 15 0 33`, color, 8));
const sauce = (color: string) => path('M13 44Q14 20 48 21Q84 17 87 43Q71 34 73 53Q68 70 60 46Q56 35 46 50Q33 74 30 46Q28 37 13 44Z', color) + shine(27, 35);
const chips = spot(36, 38, 6, cocoa) + spot(63, 31, 5, cocoa) + spot(54, 53, 6, cocoa)
    + spot(29, 65, 5, cocoa) + spot(67, 71, 6, cocoa) + spot(78, 46, 4, cocoa);
const scoop = (color: string) => oval(50, 50, 36, color) + shine(29, 38);
const cone = (color: string, top = '') => path('M24 45H76L51 95Z', '#efaa54')
    + line('M36 58L54 79M64 58L46 79M44 54L59 69', '#bf6234', 3)
    + at(scoop(color), 50, 34, .82) + top;
const crepe = plate + path('M8 58Q31 3 92 36L67 78Z', gold) + path('M8 58L48 25Q68 10 92 36L67 78Z', '#ffdc87')
    + line('M19 54L64 69M77 36L69 48', toast, 4);
const tart = plate + path('M9 47Q47 15 91 47L79 77Q46 89 18 75Z', toast)
    + oval(50, 46, 41, cream, 18) + line('M29 68l2 8M46 70v9M65 69l-2 8', gold, 5);
const berries = at(berry, 49, 29, .5) + at(berry, 29, 49, .47, -22) + at(berry, 69, 47, .5, 24);
const puff = path('M12 60Q1 41 24 34Q31 12 50 23Q74 11 78 35Q104 50 83 70Q54 92 21 73Z', '#ffb346')
    + line('M30 50Q38 32 56 42L68 55', cream, 8);
const bread = path('M5 60C5 37 27 27 52 26C78 25 96 39 95 59Q94 80 50 80Q6 80 5 60Z', '#eea34e')
    + line('M27 40Q35 46 34 57M47 35Q55 42 54 54M67 36Q75 43 74 55', '#fff0ca', 7);
const slice = path('M18 45Q-5 20 31 14Q65 6 83 21Q95 34 82 45V83H18Z', '#ffdb91')
    + line('M27 44Q15 20 51 23Q84 23 73 44V74H27Z', toast, 6);
const fondue = line('M8 48Q3 69 23 62M92 48Q97 69 77 62', ink, 7)
    + bowl(gold, line('M58 48L85 7', cocoa, 5) + at(dice(cream, gold), 65, 36, .34), red);
const redSlice = oval(50, 50, 39, red) + oval(50, 50, 28, '#ff9970')
    + line('M50 31V66M32 45L66 54', cream, 7);
const coins = oval(50, 50, 35, '#fff0a5') + spot(50, 50, 12, '#e09841');

const meals: Record<string, string> = {
    pate: plate + path('M10 58C15 36 23 25 43 29C66 12 95 39 89 63C84 85 1 85 10 58Z', '#ffe2ad')
        + shine(23, 50) + line('M42 31Q56 28 62 45M37 53Q49 50 51 58', '#d99964', 4),
    nouilles: plate + line('M17 25L81 14M19 30L86 25', cocoa, 5) + curls(gold),
    crepe,
    cookie: scoop('#efa158') + chips,
    'petits-choux-au-fromage': plate + at(puff, 50, 37, .63) + at(puff, 29, 61, .57) + at(puff, 72, 60, .54),
    'oeuf-a-la-coque': oval(50, 41, 28, '#fff', 32) + oval(50, 26, 22, gold, 12) + shine(39, 27)
        + path('M16 45Q50 58 84 45Q82 68 56 74L72 88H28L44 74Q16 68 16 45Z', mint),
    omelette: plate + path('M8 65Q5 9 63 26Q84 30 92 59L77 73Q62 64 43 76Z', gold)
        + line('M12 61Q47 67 83 55', toast, 6) + line('M30 46l6 -6M48 51l7 -1M61 35l4 4', green, 5),
    flan: plate + oval(50, 71, 39, toast, 11) + path('M28 22H72L83 67Q52 86 17 67Z', '#ffdf85')
        + at(sauce('#c5672a'), 50, 30, .65) + line('M32 43l-4 17', '#fffa', 6),
    'mousse-au-chocolat': path('M47 61V79L29 90H71L53 79V61Z', ice) + at(bowl(cocoa, '', '#d7eaff'), 50, 31, .87)
        + path('M18 37Q8 23 34 22Q29 8 55 6Q52 17 73 18Q93 30 81 39Q50 50 18 37Z', '#98503e')
        + line('M32 25Q43 30 65 25', '#ffc49e', 5),
    'chocolat-chaud': steam + oval(76, 59, 18, cream) + oval(76, 59, 9, 'white')
        + path('M10 43H76V71Q76 90 44 90Q10 90 10 71Z', '#ef6974') + oval(43, 43, 33, cocoa, 10)
        + path('M43 80Q16 60 43 63Q70 59 43 80Z', cream),
    fondue,
    'sauce-tomate': path('M26 16H74V31L81 40V86H19V40L26 31Z', '#fb503d')
        + path('M19 45H81V80H19Z', cream) + at(tomato, 50, 62, .45) + path('M21 11H79V28H21Z', green),
    soupe: steam + bowl('#ef6642', swirl(cream)),
    'salade-de-tomates': bowl(green, at(redSlice, 31, 40, .5) + at(redSlice, 69, 37, .54)
        + path('M41 43L63 47L59 63L37 59Z', cream) + at(leaf, 57, 38, .64, -25)),
    'tomate-en-chocolat': tomato + sauce(cocoa) + cap + face,
    compote: bowl('#ffd57e', swirl(cream) + at(apple, 68, 28, .52), pink),
    'pomme-au-chocolat': apple + line('M49 32L42 6', toast, 7) + at(sauce(cocoa), 50, 57, .9)
        + line('M34 37l4 3M56 39l4 -4M69 36l3 2', cream, 4),
    pain: at(bread, 50, 53, 1, -8),
    pizza: path('M9 29Q44 0 91 23L52 93Z', gold) + line('M10 27Q44 5 90 23', toast, 12)
        + oval(37, 39, 10, red) + oval(66, 32, 8, red) + oval(51, 64, 8, red) + spot(58, 47, 5, green),
    'tarte-aux-pommes': tart + row(5, i => at(path('M33 8Q104 55 32 91Q55 50 33 8Z', '#ffe28f')
        + line('M33 8Q104 55 32 91', red, 7), 21 + i * 14, 43, .48, -22)),
    'pain-au-chocolat': path('M8 45Q8 20 32 20H80Q94 29 90 59L72 80H16Z', '#f7af48')
        + oval(40, 62, 33, '#ffda86', 19) + line('M21 64Q23 50 35 64M46 64Q52 51 61 63', cocoa, 10)
        + line('M42 27Q64 25 79 42M32 36Q53 32 69 44', toast, 5),
    spaghettis: plate + curls(gold) + sauce('#e5402f') + leaf,
    gratin: path('M6 38H94L82 81H18Z', '#e9654d') + oval(50, 38, 44, gold, 19)
        + line('M15 38l4 18q6 5 10 -11l7 19q6 7 11 -9l4 -17', gold, 8)
        + line('M22 34l9 3M45 30l9 2M42 45l8 -3M65 41l10 -5', toast, 7),
    'soupe-aux-nouilles': bowl('#f9ad55', at(curls(cream), 45, 37, .76) + line('M32 17L85 8M35 21L91 15', ink, 4)),
    'nouilles-au-chocolat': plate + curls(cocoa) + at(bar, 54, 27, .45, 20) + face,
    'croque-monsieur': at(slice, 56, 58, .86) + path('M12 58H88V68Q83 80 78 69Q73 64 68 72Q62 92 55 73Q50 66 44 72Q38 82 32 71L12 68Z', gold)
        + at(slice, 45, 43, .86) + line('M32 34L56 52M45 29L62 42', toast, 5),
    'pain-perdu': plate + at(slice, 46, 49, .85, -18) + at(sauce('#cb6925'), 44, 49, .76)
        + path('M27 33L50 24L61 41L37 51Z', cream),
    'crepe-au-chocolat': crepe + line('M28 47L44 55L47 33L64 58L70 36', cocoa, 7) + at(bar, 64, 26, .4, 25),
    glace: cone(cream),
    sorbet: bowl(cream, at(scoop('#c2e75a'), 37, 34, .6) + at(scoop('#eaf781'), 68, 39, .5)
        + at(leaf, 50, 40, .88), '#b5cafa'),
    'glace-au-fromage': cone(gold, at(cheese, 50, 27, .67) + at(face, 50, 42, .83)),
    'glace-au-chocolat': cone('#986055', at(bar, 67, 25, .46, 30) + at(sauce(cocoa), 49, 45, .78)),
    'tarte-aux-fraises': tart + berries,
    'lait-a-la-fraise': glass(pink) + line('M57 44L66 8H83', red, 6) + at(berry, 33, 30, .61, -20),
    'glace-a-la-fraise': cone(pink, at(berry, 62, 27, .57, 20)),
    'crepe-aux-fraises': crepe + at(sauce(red), 51, 56, .9) + at(berries, 52, 41, .83),
    'carottes-rapees': bowl('#ff9a34', row(4, i => line(`M${18 + 13 * i} 53l17 -29m-16 9l21 21`, i % 2 ? toast : '#ffae40', 6)) + leaf),
    'gateau-aux-carottes': path('M11 45L83 21L90 81H11Z', '#db7934') + line('M15 63H86', cream, 9)
        + path('M11 45L62 17Q90 21 90 45H11Z', cream) + at(carrot, 53, 26, .55, 24),
    'bonhomme-de-neige': line('M13 44L34 68M69 66L89 40', cocoa, 5)
        + oval(50, 69, 29, '#edfcff', 24) + oval(50, 33, 25, '#fff') + at(face, 50, 28, .81)
        + path('M48 33L92 43L46 45Z', '#ff9331') + line('M29 52Q49 61 70 53L80 70', red, 8)
        + spot(50, 70, 4, ink) + spot(50, 82, 4, ink),
    'soupe-de-legumes': bowl('#ebbc45', at(carrot, 54, 31, .69) + oval(30, 45, 9, green)
        + oval(64, 51, 7, green) + oval(79, 45, 7, '#ff7625')),
    'banane-split': plate + at(banana, 52, 45, .92, 33) + at(scoop(cream), 31, 44, .54)
        + at(scoop(pink), 69, 44, .5) + at(scoop('#a75b46'), 49, 48, .53) + oval(48, 23, 9, red),
    'salade-de-fruits': bowl('#f7cb59', at(berry, 34, 34, .61) + at(coins, 59, 44, .5)
        + at(coins, 75, 29, .45) + at(leaf, 59, 39, .68), pink),
    'banane-au-chocolat': banana + at(sauce(cocoa), 68, 51, .6, 48)
        + at(bar, 34, 37, .55, -16),
    'banane-au-ketchup': banana + line('M24 70L40 82L47 63L65 72L66 52L84 52L77 37', red, 8)
        + at(face, 50, 49, .94, -15),
};

export function food(id: string): string {
    return svg(`<g stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
        <ellipse cx="50" cy="90" rx="33" ry="5" stroke="none" fill="#61353820"/>${ingredients[id] ?? meals[id]}</g>`, '0 0 100 100');
}

export const book = svg('<path fill="#f69753" stroke="#743e39" stroke-width="4" d="M4 13H60V56H4Z"/><path fill="#fff5c7" stroke="#743e39" stroke-width="3" d="M32 17Q19 5 6 9V48Q18 44 32 53Q45 44 58 48V9Q45 5 32 17V53Z"/><path fill="#ee5155" d="M18 37Q3 21 18 24Q33 21 18 37Z"/><path stroke="#b87742" stroke-width="3" d="M39 22L52 19M39 30L52 27M39 38L52 35"/>');
export const cauldron = svg(`<g stroke="#463650" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
    <g stroke="none">${oval(50, 69, 37, '#79482c22', 4)}</g>
    ${line('M29 60L24 68M71 60L76 68', '#463650', 8)}
    ${oval(14, 25, 11, '#f4b24e', 10) + oval(86, 25, 11, '#f4b24e', 10)}
    ${oval(13, 25, 5, '#fff3dc') + oval(87, 25, 5, '#fff3dc')}
    ${path('M19 14C-24 86 124 86 81 14Z', '#635489')}
    ${line('M20 30Q15 44 28 51', '#978dd0', 5)}
    ${oval(50, 14, 38, '#ffc76d', 11) + oval(50, 14, 32, '#463650', 6)}
    ${oval(50, 15, 29, '#80e7ce', 4)}
    ${path('M50 61Q34 48 50 51Q66 48 50 61Z', '#ffbd70')}
</g>`, '0 0 100 74');
